/* Standalone zero-libc GreenChat Capital Risk Gates (C2 shadow evaluator).
 * Exact parity with server/src/core/capital_risk_gates.ts & verify-capital-risk-gates.mjs.
 * 22-bit blocker mask, exact u128 bp/ceiling math (zero __udivti3), deterministic, fail-closed.
 */

typedef unsigned long       u64;
typedef long                i64;
typedef unsigned __int128   u128;

static inline i64 sys_read(int fd, void *buf, u64 len) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "0"(0), "D"(fd), "S"(buf), "d"(len) : "rcx", "r11", "memory");
    return ret;
}

static inline i64 sys_write(int fd, const void *buf, u64 len) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "0"(1), "D"(fd), "S"(buf), "d"(len) : "rcx", "r11", "memory");
    return ret;
}

__attribute__((noreturn))
static inline void sys_exit(int code) {
    __asm__ volatile("syscall" : : "a"(60), "D"(code) : "rcx", "r11", "memory");
    __builtin_unreachable();
}

static u64 slen(const char *s) { u64 n = 0; while (s[n]) n++; return n; }
static int seq(const char *a, const char *b) { while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b; }
static void write_str(int fd, const char *s) { (void)sys_write(fd, s, slen(s)); }

static void write_u64(int fd, u64 v) {
    char rev[24]; int r = 0;
    if (v == 0) rev[r++] = '0';
    while (v > 0) { rev[r++] = (char)('0' + (v % 10)); v /= 10; }
    while (r > 0) { char c = rev[--r]; (void)sys_write(fd, &c, 1); }
}

static void fail(const char *msg) {
    write_str(2, "ERROR:"); write_str(2, msg); write_str(2, "\n");
    sys_exit(2);
}

#define BPS 10000ULL
#define I64_MAX_U 9223372036854775807ULL

/* Risk class indices matching CAPITAL_STRATEGY_RISK_CLASSES */
/* 0=pos, 1=stable-lending, 2=stable-liquidity, 3=rwa, 4=directional, 5=unsecured-credit, 6=unknown */

static u64 mul_bp_div_10000(u64 base, u64 bp) {
    /* floor(base * bp / 10000) without __udivti3 */
    u128 target = (u128)base * (u128)bp;
    u128 d = (u128)BPS;
    u64 q = 0; u128 cur = 0;
    for (int bit = 63; bit >= 0; bit--) {
        u128 cand = cur + (d << bit);
        if (cand <= target) { cur = cand; q |= (1ULL << bit); }
    }
    return q;
}

static u64 conc_bp(u64 exposure, u64 liabilities) {
    u128 target = (u128)exposure * (u128)BPS;
    u128 d = (u128)liabilities;
    u64 q = 0; u128 cur = 0;
    for (int bit = 63; bit >= 0; bit--) {
        u128 cand = cur + (d << bit);
        if (cand <= target) { cur = cand; q |= (1ULL << bit); }
    }
    return q;
}

static int exceeds_bp(u128 exposure, u64 liabilities, u64 cap_bp) {
    if (liabilities == 0) return exposure > 0;
    return exposure * (u128)BPS > (u128)liabilities * (u128)cap_bp;
}

static u64 rem_u64(u64 cap, u64 exp) { return (cap > exp) ? (cap - exp) : 0; }
static u64 min2(u64 a, u64 b) { return (a < b) ? a : b; }

typedef struct {
    u64 max_total_bp, max_prov_bp, max_net_bp, max_strat_bp;
    u64 max_single_nano, max_strat_principal_nano;
    u64 max_risk_score, allowed_mask;
    u64 protected_liability, conservative_deployable, currently_deployed;
    u64 prov_exp, net_exp, strat_exp;
    u64 risk_class, risk_score;
    u64 prov_elig, strat_elig, prov_ready, strat_ready, evidence_fresh, reconcile_ok;
    u64 allocation_nano;
    u64 asset_match;
} CapReq;

typedef struct {
    int shadow_eligible;
    u64 blocker_mask;
    u64 shadow_limit_nano;
    int has_conc;
    u64 total_bp, prov_bp, net_bp, strat_bp;
} CapDec;

static int eval_capital(const CapReq *r, CapDec *out) {
    /* Fail-closed validation matching validatePolicy/validateSnapshot */
    if (r->max_total_bp > BPS || r->max_prov_bp > BPS || r->max_net_bp > BPS || r->max_strat_bp > BPS) return -1;
    if (r->max_single_nano == 0 || r->max_strat_principal_nano == 0 || r->allocation_nano == 0) return -1;
    if (r->max_risk_score > 100 || r->risk_score > 100) return -1;
    if (r->allowed_mask == 0 || (r->allowed_mask & ~127ULL) != 0) return -1;
    if (r->risk_class > 6) return -1;
    if (r->asset_match != 1) return -1;

    u64 mask = 0;
    if (r->protected_liability == 0) mask |= (1ULL << 0);
    if (r->prov_elig != 1)           mask |= (1ULL << 1);
    if (r->strat_elig != 1)          mask |= (1ULL << 2);
    if (r->prov_ready != 1)          mask |= (1ULL << 3);
    if (r->strat_ready != 1)         mask |= (1ULL << 4);
    if (r->evidence_fresh != 1)      mask |= (1ULL << 5);
    if (r->reconcile_ok != 1)        mask |= (1ULL << 6);

    if (r->prov_exp > r->currently_deployed)  mask |= (1ULL << 7);
    if (r->net_exp > r->currently_deployed)   mask |= (1ULL << 8);
    if (r->strat_exp > r->currently_deployed) mask |= (1ULL << 9);
    if (r->strat_exp > r->prov_exp)           mask |= (1ULL << 10);
    if (r->strat_exp > r->net_exp)            mask |= (1ULL << 11);

    if (r->risk_class >= 4) mask |= (1ULL << 12); /* forbidden: directional/unsecured-credit/unknown */
    else if ((r->allowed_mask & (1ULL << r->risk_class)) == 0) mask |= (1ULL << 13); /* not_allowed */
    if (r->risk_score > r->max_risk_score) mask |= (1ULL << 14);

    u64 liab = r->protected_liability;
    u64 total_cap = mul_bp_div_10000(liab, r->max_total_bp);
    u64 prov_cap  = mul_bp_div_10000(liab, r->max_prov_bp);
    u64 net_cap   = mul_bp_div_10000(liab, r->max_net_bp);
    u64 strat_pct = mul_bp_div_10000(liab, r->max_strat_bp);
    u64 strat_cap = min2(strat_pct, r->max_strat_principal_nano);

    u64 lim = r->conservative_deployable;
    lim = min2(lim, rem_u64(total_cap, r->currently_deployed));
    lim = min2(lim, rem_u64(prov_cap, r->prov_exp));
    lim = min2(lim, rem_u64(net_cap, r->net_exp));
    lim = min2(lim, rem_u64(strat_cap, r->strat_exp));
    lim = min2(lim, r->max_single_nano);

    u128 post_total = (u128)r->currently_deployed + (u128)r->allocation_nano;
    u128 post_prov  = (u128)r->prov_exp + (u128)r->allocation_nano;
    u128 post_net   = (u128)r->net_exp + (u128)r->allocation_nano;
    u128 post_strat = (u128)r->strat_exp + (u128)r->allocation_nano;

    if (r->allocation_nano > r->conservative_deployable)  mask |= (1ULL << 15);
    if (r->allocation_nano > r->max_single_nano)          mask |= (1ULL << 16);
    if (post_strat > (u128)r->max_strat_principal_nano)   mask |= (1ULL << 17);
    if (exceeds_bp(post_total, liab, r->max_total_bp))    mask |= (1ULL << 18);
    if (exceeds_bp(post_prov, liab, r->max_prov_bp))      mask |= (1ULL << 19);
    if (exceeds_bp(post_net, liab, r->max_net_bp))        mask |= (1ULL << 20);
    if (exceeds_bp(post_strat, liab, r->max_strat_bp))    mask |= (1ULL << 21);

    out->blocker_mask = mask;
    out->shadow_limit_nano = (mask == 0) ? lim : 0;
    out->shadow_eligible = (mask == 0 && r->allocation_nano <= lim) ? 1 : 0;
    if (liab == 0) {
        out->has_conc = 0;
        out->total_bp = out->prov_bp = out->net_bp = out->strat_bp = 0;
    } else {
        out->has_conc = 1;
        out->total_bp = conc_bp((u64)post_total, liab);
        out->prov_bp  = conc_bp((u64)post_prov, liab);
        out->net_bp   = conc_bp((u64)post_net, liab);
        out->strat_bp = conc_bp((u64)post_strat, liab);
    }
    return 0;
}

static int parse_u64(const char *s, u64 *out) {
    if (!*s) return -1;
    u64 v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return -1;
        u64 d = (u64)(*s - '0');
        if (v > (I64_MAX_U - d) / 10ULL) return -1;
        v = v * 10ULL + d;
        s++;
    }
    *out = v;
    return 0;
}

static int is_space(char c) { return c == ' ' || c == '\t' || c == '\r'; }

static int tokenize(char *line, char *toks[], int max_toks) {
    int n = 0; char *p = line;
    while (*p) {
        while (*p && is_space(*p)) p++;
        if (!*p) break;
        if (n >= max_toks) return -1;
        toks[n++] = p;
        while (*p && !is_space(*p)) p++;
        if (*p) *p++ = '\0';
    }
    return n;
}

static char g_inbuf[131072 + 1];

static void eval_stream(const char *data, u64 len) {
    u64 pos = 0;
    while (pos < len) {
        u64 start = pos;
        while (pos < len && data[pos] != '\n') pos++;
        u64 end = pos;
        if (pos < len && data[pos] == '\n') pos++;
        if (end > start && data[end - 1] == '\r') end--;
        if (end == start) continue;
        char line[1024];
        u64 llen = end - start;
        if (llen >= sizeof(line)) fail("line_too_long");
        for (u64 i = 0; i < llen; i++) line[i] = data[start + i];
        line[llen] = '\0';
        if (line[0] == '#') continue;
        char *tok[32];
        int nt = tokenize(line, tok, 32);
        if (nt <= 0) continue;
        if (!seq(tok[0], "C") || nt != 25) fail("bad_C");
        u64 v[24];
        for (int i = 0; i < 24; i++) if (parse_u64(tok[i + 1], &v[i]) != 0) fail("bad_C_int");
        CapReq req = {
            v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7],
            v[8], v[9], v[10], v[11], v[12], v[13], v[14], v[15],
            v[16], v[17], v[18], v[19], v[20], v[21], v[22], v[23]
        };
        CapDec dec;
        if (eval_capital(&req, &dec) != 0) fail("invalid_capital_request");
        write_str(1, dec.shadow_eligible ? "1 " : "0 ");
        write_u64(1, dec.blocker_mask);
        write_str(1, " "); write_u64(1, dec.shadow_limit_nano);
        if (!dec.has_conc) {
            write_str(1, " - - - -\n");
        } else {
            write_str(1, " "); write_u64(1, dec.total_bp);
            write_str(1, " "); write_u64(1, dec.prov_bp);
            write_str(1, " "); write_u64(1, dec.net_bp);
            write_str(1, " "); write_u64(1, dec.strat_bp);
            write_str(1, "\n");
        }
    }
}

static CapReq base_req(void) {
    return (CapReq){
        .max_total_bp = 5000, .max_prov_bp = 3000, .max_net_bp = 3500, .max_strat_bp = 2000,
        .max_single_nano = 100000, .max_strat_principal_nano = 150000,
        .max_risk_score = 40, .allowed_mask = 0x07,
        .protected_liability = 1000000, .conservative_deployable = 200000, .currently_deployed = 100000,
        .prov_exp = 50000, .net_exp = 60000, .strat_exp = 20000,
        .risk_class = 1, .risk_score = 25,
        .prov_elig = 1, .strat_elig = 1, .prov_ready = 1, .strat_ready = 1, .evidence_fresh = 1, .reconcile_ok = 1,
        .allocation_nano = 50000, .asset_match = 1
    };
}

static int run_selftest(void) {
    int p = 0; CapReq r; CapDec d;
    r = base_req(); if (eval_capital(&r, &d) == 0 && d.shadow_eligible == 1 && d.blocker_mask == 0 && d.shadow_limit_nano == 100000) p++;
    r = base_req(); r.protected_liability = 0; if (eval_capital(&r, &d) == 0 && (d.blocker_mask & 1)) p++;
    r = base_req(); r.prov_elig = 0; if (eval_capital(&r, &d) == 0 && d.blocker_mask == 2) p++;
    r = base_req(); r.strat_elig = 0; if (eval_capital(&r, &d) == 0 && d.blocker_mask == 4) p++;
    r = base_req(); r.prov_ready = 0; if (eval_capital(&r, &d) == 0 && d.blocker_mask == 8) p++;
    r = base_req(); r.strat_ready = 0; if (eval_capital(&r, &d) == 0 && d.blocker_mask == 16) p++;
    r = base_req(); r.evidence_fresh = 0; if (eval_capital(&r, &d) == 0 && d.blocker_mask == 32) p++;
    r = base_req(); r.reconcile_ok = 0; if (eval_capital(&r, &d) == 0 && d.blocker_mask == 64) p++;
    r = base_req(); r.prov_exp = 110000; if (eval_capital(&r, &d) == 0 && (d.blocker_mask & 128)) p++;
    r = base_req(); r.risk_class = 4; if (eval_capital(&r, &d) == 0 && d.blocker_mask == 4096) p++;
    r = base_req(); r.risk_class = 3; if (eval_capital(&r, &d) == 0 && d.blocker_mask == 8192) p++;
    r = base_req(); r.risk_score = 41; if (eval_capital(&r, &d) == 0 && d.blocker_mask == 16384) p++;
    r = base_req(); r.allocation_nano = 100001; if (eval_capital(&r, &d) == 0 && (d.blocker_mask & 65536)) p++;
    r = base_req(); r.asset_match = 0; if (eval_capital(&r, &d) == -1) p++;

    if (p != 14) {
        write_str(2, "{\"ok\":false,\"selftest\":"); write_u64(2, (u64)p); write_str(2, "}\n");
        return 1;
    }
    write_str(1, "{\"ok\":true,\"selftest\":14}\n");
    return 0;
}

__attribute__((used))
void gs_main(int argc, char **argv) {
    if (argc == 2 && seq(argv[1], "--selftest")) sys_exit(run_selftest());
    if (argc == 2 && seq(argv[1], "--eval")) {
        u64 total = 0;
        for (;;) {
            if (total >= sizeof(g_inbuf) - 1) fail("input_too_large");
            i64 r = sys_read(0, g_inbuf + total, (sizeof(g_inbuf) - 1) - total);
            if (r < 0) fail("read_failed");
            if (r == 0) break;
            total += (u64)r;
        }
        g_inbuf[total] = '\0';
        eval_stream(g_inbuf, total);
        sys_exit(0);
    }
    write_str(2, "usage: gs_greenchat_capital_risk_gates.elf --selftest | --eval\n");
    sys_exit(2);
}

__attribute__((naked))
void _start(void) {
    __asm__ volatile(
        "xor %%rbp, %%rbp\n"
        "mov (%%rsp), %%rdi\n"
        "lea 8(%%rsp), %%rsi\n"
        "and $-16, %%rsp\n"
        "call gs_main\n"
        "ud2\n"
        ::: "memory"
    );
}
