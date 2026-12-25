/* Standalone zero-libc GreenChat GUSD Risk Engine verifier.
 * Exact parity with server/src/core/gusd_risk.ts & integration/greenchat/verify-gusd-risk.mjs.
 * No libc, no __udivti3, deterministic output, fail-closed input validation.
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

static void write_i64(int fd, i64 v) {
    char buf[32], rev[24];
    int i = 0, r = 0;
    u64 uv = (v < 0) ? (buf[i++] = '-', (u64)(-(v + 1)) + 1ULL) : (u64)v;
    if (uv == 0) rev[r++] = '0';
    while (uv > 0) { rev[r++] = (char)('0' + (uv % 10)); uv /= 10; }
    while (r > 0) buf[i++] = rev[--r];
    (void)sys_write(fd, buf, (u64)i);
}

static void fail(const char *msg) {
    write_str(2, "ERROR:"); write_str(2, msg); write_str(2, "\n");
    sys_exit(2);
}

#define MONEY_BASE 1000000000ULL
#define BP         10000ULL
#define I64_MAX_U  9223372036854775807ULL

enum {
    R_OK                          = 0,
    R_LEDGER_INVARIANT            = 1,
    R_RESERVE_SHORTFALL           = 2,
    R_RESERVE_LIQUIDITY_SHORTFALL = 3,
    R_ORACLE_STALE                = 4,
    R_ORACLE_DIVERGENCE           = 5,
    R_STABLE_DEPEG                = 6,
    R_TREASURY_LIMIT              = 7
};

static const char *reason_name(int r) {
    switch (r) {
        case R_OK: return "ok";
        case R_LEDGER_INVARIANT: return "ledger_invariant";
        case R_RESERVE_SHORTFALL: return "reserve_shortfall";
        case R_RESERVE_LIQUIDITY_SHORTFALL: return "reserve_liquidity_shortfall";
        case R_ORACLE_STALE: return "oracle_stale";
        case R_ORACLE_DIVERGENCE: return "oracle_divergence";
        case R_STABLE_DEPEG: return "stable_depeg";
        case R_TREASURY_LIMIT: return "treasury_limit";
        default: return "unknown";
    }
}

static u64 abs_diff_i64(i64 a, i64 b) {
    return (a >= b) ? (u64)(a - b) : (u64)(b - a);
}

/* Exact floor((num_u128) / den_u64) without __udivti3 using x86-64 shift-sub */
static u64 div_bp_floor(u64 val, u64 den) {
    /* returns floor(val * 10000 / den); handles full 64-bit val & den */
    u128 target = (u128)val * (u128)BP;
    u128 d = (u128)den;
    /* Fast binary search for quotient q when result fits in u64 */
    u64 q = 0;
    u128 cur = 0;
    /* Find highest bit needed: since val <= 2^63-1, val*10000 < 2^77 */
    for (int bit = 63; bit >= 0; bit--) {
        u128 cand = cur + (d << bit);
        if (cand <= target) {
            cur = cand;
            q |= (1ULL << bit);
        }
    }
    return q;
}

typedef struct {
    i64 circulation_gusd;
    i64 stable_reserve;
    i64 stable_available;
    i64 p_price;      /* <= 0 means invalid/absent */
    i64 p_fetched_at;
    i64 b_price;      /* <= 0 means invalid/absent */
    i64 b_fetched_at;
    i64 now;
    i64 stale_sec;
    i64 max_depeg_bp;
    i64 max_divergence_bp;
    i64 outflow_amount;
} RiskInput;

typedef struct {
    int healthy;
    int reason;
    i64 headroom;
    i64 avail_headroom;
    int has_coverage;
    u64 coverage_bp;
    int p_fresh;
    int has_p_depeg;
    u64 p_depeg_bp;
    int b_fresh;
    int has_b_depeg;
    u64 b_depeg_bp;
    int has_div;
    u64 div_bp;
} RiskOutput;

static void eval_risk(const RiskInput *in, RiskOutput *out) {
    i64 avail = (in->stable_available > 0) ? in->stable_available : 0;
    out->headroom = (in->stable_reserve > in->circulation_gusd && in->circulation_gusd >= 0 && in->stable_reserve >= 0)
        ? (in->stable_reserve - in->circulation_gusd) : 0;
    out->avail_headroom = (avail > in->circulation_gusd && in->circulation_gusd >= 0)
        ? (avail - in->circulation_gusd) : 0;

    if (in->circulation_gusd <= 0 || in->stable_reserve < 0) {
        out->has_coverage = 0;
        out->coverage_bp = 0;
    } else {
        out->has_coverage = 1;
        out->coverage_bp = div_bp_floor((u64)in->stable_reserve, (u64)in->circulation_gusd);
    }

    int p_valid = (in->p_price > 0);
    int b_valid = (in->b_price > 0);
    i64 p_age = p_valid ? ((in->now > in->p_fetched_at) ? (in->now - in->p_fetched_at) : 0) : 0;
    i64 b_age = b_valid ? ((in->now > in->b_fetched_at) ? (in->now - in->b_fetched_at) : 0) : 0;
    out->p_fresh = (p_valid && in->p_fetched_at <= in->now + 60 && p_age <= in->stale_sec) ? 1 : 0;
    out->b_fresh = (b_valid && in->b_fetched_at <= in->now + 60 && b_age <= in->stale_sec) ? 1 : 0;

    if (p_valid) {
        out->has_p_depeg = 1;
        out->p_depeg_bp = div_bp_floor(abs_diff_i64(in->p_price, (i64)MONEY_BASE), MONEY_BASE);
    } else {
        out->has_p_depeg = 0;
        out->p_depeg_bp = 0;
    }
    if (b_valid) {
        out->has_b_depeg = 1;
        out->b_depeg_bp = div_bp_floor(abs_diff_i64(in->b_price, (i64)MONEY_BASE), MONEY_BASE);
    } else {
        out->has_b_depeg = 0;
        out->b_depeg_bp = 0;
    }
    if (p_valid && b_valid) {
        out->has_div = 1;
        out->div_bp = div_bp_floor(abs_diff_i64(in->p_price, in->b_price), MONEY_BASE);
    } else {
        out->has_div = 0;
        out->div_bp = 0;
    }

    int backed = (in->circulation_gusd >= 0 && in->stable_reserve >= 0 && in->stable_reserve >= in->circulation_gusd);
    int r = R_OK;
    if (in->circulation_gusd < 0 || in->stable_reserve < 0) r = R_LEDGER_INVARIANT;
    else if (!backed) r = R_RESERVE_SHORTFALL;
    else if (avail < in->circulation_gusd) r = R_RESERVE_LIQUIDITY_SHORTFALL;
    else if (!out->p_fresh || !out->b_fresh) r = R_ORACLE_STALE;
    else if (!out->has_div || out->div_bp > (u64)in->max_divergence_bp) r = R_ORACLE_DIVERGENCE;
    else if (!out->has_p_depeg || out->p_depeg_bp > (u64)in->max_depeg_bp ||
             !out->has_b_depeg || out->b_depeg_bp > (u64)in->max_depeg_bp) r = R_STABLE_DEPEG;
    else if (in->outflow_amount > 0 && out->avail_headroom < in->outflow_amount) r = R_TREASURY_LIMIT;

    out->reason = r;
    out->healthy = (r == R_OK) ? 1 : 0;
}

static int parse_i64(const char *s, i64 *out) {
    if (!*s) return -1;
    u64 v = 0;
    int neg = 0;
    if (*s == '-') { neg = 1; s++; if (!*s) return -1; }
    while (*s) {
        if (*s < '0' || *s > '9') return -1;
        u64 d = (u64)(*s - '0');
        if (v > (I64_MAX_U - d) / 10ULL) return -1;
        v = v * 10ULL + d;
        s++;
    }
    *out = neg ? -(i64)v : (i64)v;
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

static void write_opt_u64(int fd, int has, u64 v) {
    if (!has) write_str(fd, "-");
    else {
        char rev[24]; int r = 0;
        if (v == 0) rev[r++] = '0';
        while (v > 0) { rev[r++] = (char)('0' + (v % 10)); v /= 10; }
        while (r > 0) { char c = rev[--r]; (void)sys_write(fd, &c, 1); }
    }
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
        char line[512];
        u64 llen = end - start;
        if (llen >= sizeof(line)) fail("line_too_long");
        for (u64 i = 0; i < llen; i++) line[i] = data[start + i];
        line[llen] = '\0';
        if (line[0] == '#') continue;
        char *tok[16];
        int nt = tokenize(line, tok, 16);
        if (nt <= 0) continue;
        if (!seq(tok[0], "R") || nt != 13) fail("bad_R");
        i64 v[12];
        for (int i = 0; i < 12; i++) if (parse_i64(tok[i + 1], &v[i]) != 0) fail("bad_R_int");
        if (v[9] < 0 || v[10] < 0 || v[8] < 0) fail("bad_R_range");
        RiskInput in = { v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8], v[9], v[10], v[11] };
        RiskOutput out;
        eval_risk(&in, &out);
        write_str(1, out.healthy ? "1 " : "0 ");
        write_str(1, reason_name(out.reason));
        write_str(1, " "); write_i64(1, out.headroom);
        write_str(1, " "); write_i64(1, out.avail_headroom);
        write_str(1, " "); write_opt_u64(1, out.has_coverage, out.coverage_bp);
        write_str(1, " "); write_str(1, out.p_fresh ? "1" : "0");
        write_str(1, " "); write_opt_u64(1, out.has_p_depeg, out.p_depeg_bp);
        write_str(1, " "); write_str(1, out.b_fresh ? "1" : "0");
        write_str(1, " "); write_opt_u64(1, out.has_b_depeg, out.b_depeg_bp);
        write_str(1, " "); write_opt_u64(1, out.has_div, out.div_bp);
        write_str(1, "\n");
    }
}

static RiskInput base_in(void) {
    return (RiskInput){
        .circulation_gusd = 1000000000000LL,
        .stable_reserve   = 1050000000000LL,
        .stable_available = 1040000000000LL,
        .p_price = 1000500000LL, .p_fetched_at = 1759999990LL,
        .b_price = 999800000LL,  .b_fetched_at = 1759999980LL,
        .now = 1760000000LL, .stale_sec = 300,
        .max_depeg_bp = 100, .max_divergence_bp = 75, .outflow_amount = 0
    };
}

static int run_selftest(void) {
    int p = 0; RiskInput in; RiskOutput out;
    in = base_in(); eval_risk(&in, &out);
    if (out.healthy && out.reason == R_OK && out.coverage_bp == 10500 && out.div_bp == 7) p++;
    in = base_in(); in.circulation_gusd = 0; in.b_fetched_at = in.now + 60; eval_risk(&in, &out);
    if (out.healthy && !out.has_coverage && out.b_fresh) p++;
    in = base_in(); in.circulation_gusd = -1; eval_risk(&in, &out);
    if (!out.healthy && out.reason == R_LEDGER_INVARIANT) p++;
    in = base_in(); in.stable_reserve = -1; eval_risk(&in, &out);
    if (!out.healthy && out.reason == R_LEDGER_INVARIANT) p++;
    in = base_in(); in.stable_reserve = 999999999999LL; eval_risk(&in, &out);
    if (!out.healthy && out.reason == R_RESERVE_SHORTFALL) p++;
    in = base_in(); in.stable_available = 999999999999LL; eval_risk(&in, &out);
    if (!out.healthy && out.reason == R_RESERVE_LIQUIDITY_SHORTFALL) p++;
    in = base_in(); in.p_fetched_at = in.now - 301; eval_risk(&in, &out);
    if (!out.healthy && out.reason == R_ORACLE_STALE && !out.p_fresh) p++;
    in = base_in(); in.b_fetched_at = in.now + 61; eval_risk(&in, &out);
    if (!out.healthy && out.reason == R_ORACLE_STALE && !out.b_fresh) p++;
    in = base_in(); in.b_price = 992000000LL; eval_risk(&in, &out);
    if (!out.healthy && out.reason == R_ORACLE_DIVERGENCE) p++;
    in = base_in(); in.p_price = 989000000LL; in.b_price = 989000000LL; eval_risk(&in, &out);
    if (!out.healthy && out.reason == R_STABLE_DEPEG) p++;
    in = base_in(); in.outflow_amount = 40000000001LL; eval_risk(&in, &out);
    if (!out.healthy && out.reason == R_TREASURY_LIMIT) p++;
    in = base_in(); in.outflow_amount = 40000000000LL; eval_risk(&in, &out);
    if (out.healthy && out.reason == R_OK) p++;

    if (p != 12) {
        write_str(2, "{\"ok\":false,\"selftest\":"); write_i64(2, p); write_str(2, "}\n");
        return 1;
    }
    write_str(1, "{\"ok\":true,\"selftest\":12}\n");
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
    write_str(2, "usage: gs_greenchat_gusd_risk.elf --selftest | --eval\n");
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
