/* Standalone zero-libc GreenChat Smart Purchase Router admission gate & economic window.
 * Exact parity with server/src/core/purchase_router.ts (codes 0..17).
 * Uses __uint128_t for exact BigInt-equivalent impliedSlippageBp & withinEconomicWindow math.
 * No libc, no dynamic linking, deterministic output, fail-closed input validation.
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

#define BP 10000ULL
#define I64_MAX_U 9223372036854775807ULL

/* Rejection codes matching integration/greenchat/verify-purchase-router.mjs */
enum {
    RC_ELIGIBLE            = 0,
    RC_ROUTE_UNAVAILABLE   = 1,
    RC_CAPABILITY_OFF      = 2,
    RC_UNSUPPORTED_RAIL    = 3,
    RC_INTENT_MISMATCH     = 4,
    RC_AMOUNT_MISMATCH     = 5,
    RC_INVALID_METRICS     = 6,
    RC_QUOTE_STALE         = 7,
    RC_QUOTE_TOO_SHORT     = 8,
    RC_INVALID_STEPS       = 9,
    RC_SLIPPAGE_EXCEEDED   = 10,
    RC_RISK_EXCEEDED       = 11,
    RC_CONFIDENCE_TOO_LOW  = 12,
    RC_LIQUIDITY_TOO_LOW   = 13,
    RC_STEP_UNAVAILABLE    = 14,
    RC_STEP_CAPABILITY_OFF = 15,
    RC_STEP_STALE          = 16,
    RC_STEP_NOT_REPLAY_SAFE = 17
};

typedef struct {
    i64 available, capability, rail;
    i64 intent_pay_asset, intent_recv_asset, route_pay_asset, route_recv_asset;
    i64 intent_pay_amount, route_pay_amount, route_recv_amount;
    i64 quoted_at, expires_at, eta_sec;
    i64 conf_bp, liq_bp, risk_bp, slip_bp;
    i64 now_sec, min_val_sec;
    i64 intent_min_recv, intent_max_slip, intent_max_risk, intent_min_conf, intent_min_liq;
    i64 step_rail, step_pay_amount, step_recv_amount, step_min_recv;
    i64 step_avail, step_cap, step_expires_at, step_replay_safe;
} AdmissionCase;

static int bp_ok(i64 v) { return v >= 0 && v <= 10000; }
static int pos_i64(i64 v) { return v > 0; }
static int exec_rail_ok(i64 r) { return r == 1 || r == 2 || r == 3; } /* balance_swap, card, p2p */

static i64 implied_slippage_bp(i64 recv_amt, i64 min_recv_amt) {
    if (min_recv_amt >= recv_amt) return 0;
    u128 target = (u128)(recv_amt - min_recv_amt) * (u128)BP;
    u128 r = (u128)recv_amt;
    u64 lo = 0, hi = (u64)BP;
    while (lo < hi) {
        u64 mid = lo + (hi - lo) / 2;
        if ((u128)mid * r >= target) hi = mid;
        else lo = mid + 1;
    }
    return (i64)lo;
}

static int within_economic_window(i64 best_recv, i64 recv, i64 window_bp) {
    if (recv >= best_recv) return 1;
    if (best_recv <= 0 || recv < 0 || !bp_ok(window_bp)) return 0;
    u128 lhs = (u128)(best_recv - recv) * (u128)BP;
    u128 rhs = (u128)best_recv * (u128)window_bp;
    return lhs <= rhs;
}

static int evaluate_single_hop(const AdmissionCase *c) {
    if (c->available != 1) return RC_ROUTE_UNAVAILABLE;
    if (c->capability != 1) return RC_CAPABILITY_OFF;
    if (!exec_rail_ok(c->rail)) return RC_UNSUPPORTED_RAIL;
    if (c->route_pay_asset != c->intent_pay_asset || c->route_recv_asset != c->intent_recv_asset)
        return RC_INTENT_MISMATCH;
    if (c->route_pay_amount != c->intent_pay_amount || c->route_pay_amount <= 0)
        return RC_AMOUNT_MISMATCH;

    /* quoteMetricsValid */
    if (!pos_i64(c->route_pay_amount) || !pos_i64(c->route_recv_amount) ||
        c->quoted_at < 0 || c->expires_at < c->quoted_at || c->eta_sec < 0 ||
        !bp_ok(c->conf_bp) || !bp_ok(c->liq_bp) || !bp_ok(c->risk_bp) || !bp_ok(c->slip_bp))
        return RC_INVALID_METRICS;

    if (c->quoted_at > c->now_sec || c->expires_at <= c->now_sec) return RC_QUOTE_STALE;
    if (c->expires_at - c->now_sec < c->min_val_sec) return RC_QUOTE_TOO_SHORT;
    if (c->route_recv_amount < c->intent_min_recv) return RC_AMOUNT_MISMATCH;

    /* stepsValid (single-hop) */
    if (!exec_rail_ok(c->step_rail) || c->step_rail != c->rail ||
        !pos_i64(c->step_pay_amount) || !pos_i64(c->step_recv_amount) || !pos_i64(c->step_min_recv) ||
        c->step_min_recv > c->step_recv_amount ||
        c->step_pay_amount != c->route_pay_amount ||
        c->step_recv_amount != c->route_recv_amount)
        return RC_INVALID_STEPS;

    if (c->step_min_recv < c->intent_min_recv) return RC_AMOUNT_MISMATCH;
    if (c->slip_bp < implied_slippage_bp(c->step_recv_amount, c->step_min_recv)) return RC_INVALID_METRICS;
    if (c->slip_bp > c->intent_max_slip) return RC_SLIPPAGE_EXCEEDED;
    if (c->risk_bp > c->intent_max_risk) return RC_RISK_EXCEEDED;
    if (c->conf_bp < c->intent_min_conf) return RC_CONFIDENCE_TOO_LOW;
    if (c->liq_bp < c->intent_min_liq) return RC_LIQUIDITY_TOO_LOW;

    if (c->step_avail != 1) return RC_STEP_UNAVAILABLE;
    if (c->step_cap != 1) return RC_STEP_CAPABILITY_OFF;
    if (c->step_expires_at < 0) return RC_INVALID_STEPS;
    if (c->step_expires_at <= c->now_sec || c->step_expires_at - c->now_sec < c->min_val_sec)
        return RC_STEP_STALE;
    if (c->step_expires_at < c->expires_at) return RC_INVALID_STEPS;
    if (c->step_replay_safe != 1) return RC_STEP_NOT_REPLAY_SAFE;

    return RC_ELIGIBLE;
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
    int n = 0;
    char *p = line;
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

        char *tok[40];
        int nt = tokenize(line, tok, 40);
        if (nt <= 0) continue;

        if (seq(tok[0], "A")) {
            if (nt != 33) fail("bad_A_arity");
            i64 vals[32];
            for (int i = 0; i < 32; i++) {
                if (parse_i64(tok[i + 1], &vals[i]) != 0) fail("bad_A_int");
            }
            AdmissionCase c = {
                vals[0], vals[1], vals[2], vals[3], vals[4], vals[5], vals[6], vals[7],
                vals[8], vals[9], vals[10], vals[11], vals[12], vals[13], vals[14], vals[15],
                vals[16], vals[17], vals[18], vals[19], vals[20], vals[21], vals[22], vals[23],
                vals[24], vals[25], vals[26], vals[27], vals[28], vals[29], vals[30], vals[31]
            };
            write_str(1, "RC ");
            write_i64(1, evaluate_single_hop(&c));
            write_str(1, "\n");
        } else if (seq(tok[0], "W")) {
            if (nt != 4) fail("bad_W_arity");
            i64 best, recv, win;
            if (parse_i64(tok[1], &best) || parse_i64(tok[2], &recv) || parse_i64(tok[3], &win))
                fail("bad_W_int");
            write_str(1, "WIN ");
            write_i64(1, within_economic_window(best, recv, win));
            write_str(1, "\n");
        } else {
            fail("unknown_op");
        }
    }
}

static AdmissionCase base_case(void) {
    return (AdmissionCase){
        .available = 1, .capability = 1, .rail = 1,
        .intent_pay_asset = 1, .intent_recv_asset = 2,
        .route_pay_asset = 1, .route_recv_asset = 2,
        .intent_pay_amount = 100000, .route_pay_amount = 100000, .route_recv_amount = 50000,
        .quoted_at = 1000, .expires_at = 1100, .eta_sec = 12,
        .conf_bp = 9500, .liq_bp = 8500, .risk_bp = 500, .slip_bp = 150,
        .now_sec = 1020, .min_val_sec = 15,
        .intent_min_recv = 49000, .intent_max_slip = 200, .intent_max_risk = 1000,
        .intent_min_conf = 8000, .intent_min_liq = 7000,
        .step_rail = 1, .step_pay_amount = 100000, .step_recv_amount = 50000,
        .step_min_recv = 49500, .step_avail = 1, .step_cap = 1,
        .step_expires_at = 1100, .step_replay_safe = 1
    };
}

static int run_selftest(void) {
    int p = 0;
    AdmissionCase c;
    c = base_case(); if (evaluate_single_hop(&c) == RC_ELIGIBLE) p++;
    c = base_case(); c.available = 0; if (evaluate_single_hop(&c) == RC_ROUTE_UNAVAILABLE) p++;
    c = base_case(); c.capability = 0; if (evaluate_single_hop(&c) == RC_CAPABILITY_OFF) p++;
    c = base_case(); c.rail = 4; if (evaluate_single_hop(&c) == RC_UNSUPPORTED_RAIL) p++;
    c = base_case(); c.route_pay_asset = 3; if (evaluate_single_hop(&c) == RC_INTENT_MISMATCH) p++;
    c = base_case(); c.route_pay_amount = 99999; if (evaluate_single_hop(&c) == RC_AMOUNT_MISMATCH) p++;
    c = base_case(); c.conf_bp = 10001; if (evaluate_single_hop(&c) == RC_INVALID_METRICS) p++;
    c = base_case(); c.quoted_at = 1021; if (evaluate_single_hop(&c) == RC_QUOTE_STALE) p++;
    c = base_case(); c.expires_at = 1034; if (evaluate_single_hop(&c) == RC_QUOTE_TOO_SHORT) p++;
    c = base_case(); c.step_rail = 2; if (evaluate_single_hop(&c) == RC_INVALID_STEPS) p++;
    c = base_case(); c.slip_bp = 99; if (evaluate_single_hop(&c) == RC_INVALID_METRICS) p++;
    c = base_case(); c.slip_bp = 201; c.intent_max_slip = 200; if (evaluate_single_hop(&c) == RC_SLIPPAGE_EXCEEDED) p++;
    c = base_case(); c.risk_bp = 1001; if (evaluate_single_hop(&c) == RC_RISK_EXCEEDED) p++;
    c = base_case(); c.conf_bp = 7999; if (evaluate_single_hop(&c) == RC_CONFIDENCE_TOO_LOW) p++;
    c = base_case(); c.liq_bp = 6999; if (evaluate_single_hop(&c) == RC_LIQUIDITY_TOO_LOW) p++;
    c = base_case(); c.step_avail = 0; if (evaluate_single_hop(&c) == RC_STEP_UNAVAILABLE) p++;
    c = base_case(); c.step_cap = 0; if (evaluate_single_hop(&c) == RC_STEP_CAPABILITY_OFF) p++;
    c = base_case(); c.step_expires_at = 1034; if (evaluate_single_hop(&c) == RC_STEP_STALE) p++;
    c = base_case(); c.step_replay_safe = 0; if (evaluate_single_hop(&c) == RC_STEP_NOT_REPLAY_SAFE) p++;
    if (within_economic_window(10000, 9950, 50) == 1 && within_economic_window(10000, 9949, 50) == 0) p++;

    if (p != 20) {
        write_str(2, "{\"ok\":false,\"selftest\":"); write_i64(2, p); write_str(2, "}\n");
        return 1;
    }
    write_str(1, "{\"ok\":true,\"selftest\":20}\n");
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
    write_str(2, "usage: gs_greenchat_purchase_router.elf --selftest | --eval\n");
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
