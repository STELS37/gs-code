/*
 * Standalone zero-libc ELF64 kernel for GreenChat wallet-settlement.gs
 * (batch24 under integration/greenchat-zero-libc/).
 * Verifies conservation laws and bounds for wallet_payout, escrow_settle, tiered_withdrawal.
 * Links gs_rt_fs.s, gs_rt_proc.s, gs_rt_arena.s.
 */
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static void ok(const char *s) { out(s); out("\n"); gs_sys_exit_group(0); }
static void fail(const char *s) { out(s); out("\n"); gs_sys_exit_group(1); }

static int streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}

static int parse_i64(const char *s, i64 *out_v) {
    u64 n = gs_cstr_len(s);
    if (n == 0 || n > 12) return 0;
    i64 v = 0;
    for (u64 i = 0; i < n; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10 + (s[i] - '0');
    }
    *out_v = v;
    return 1;
}

static int check_wallet_payout(i64 amount, i64 min_fee, i64 max_res, i64 net, i64 fee, i64 reserve) {
    if (amount < 0 || amount > 100000000LL) return 0;
    if (min_fee < 0 || min_fee > 10000000LL) return 0;
    if (max_res < 0 || max_res > 10000000LL) return 0;
    if (amount < min_fee || amount > min_fee + max_res + 1000000LL) return 0;
    if (net + fee + reserve != amount) return 0;
    if (net < 0 || net > 1000000LL) return 0;
    if (fee < min_fee) return 0;
    if (reserve < 0 || reserve > max_res) return 0;
    return 1;
}

static int check_escrow_settle(i64 total, i64 min_seller, i64 max_fee, i64 seller, i64 buyer_refund, i64 fee) {
    if (total < 0 || total > 100000000LL) return 0;
    if (min_seller < 0 || min_seller > 100000000LL) return 0;
    if (max_fee < 0 || max_fee > 10000000LL) return 0;
    if (total < min_seller || total > min_seller + max_fee + 5000000LL) return 0;
    if (seller + buyer_refund + fee != total) return 0;
    if (seller < min_seller) return 0;
    if (buyer_refund < 0 || buyer_refund > 5000000LL) return 0;
    if (fee < 0 || fee > max_fee) return 0;
    return 1;
}

static int check_tiered_withdrawal(i64 vip, i64 req, i64 instant, i64 queued) {
    if ((vip != 0 && vip != 1) || req < 0 || req > 5000000LL) return 0;
    if (instant + queued != req) return 0;
    if (vip) {
        return instant >= 0 && instant <= 5000000LL && queued >= 0 && queued <= 1000000LL;
    }
    return instant >= 0 && instant <= 500000LL && queued >= 0 && queued <= 4500000LL;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) {
        if (!check_wallet_payout(150000, 5000, 50000, 100000, 5000, 45000)) fail("SELFTEST_FAIL");
        if (check_wallet_payout(150000, 5000, 50000, 100000, 4999, 45001)) fail("SELFTEST_FAIL");
        if (!check_escrow_settle(1000000, 800000, 50000, 800000, 150000, 50000)) fail("SELFTEST_FAIL");
        if (!check_tiered_withdrawal(0, 1000000, 500000, 500000)) fail("SELFTEST_FAIL");
        ok("SELFTEST_OK");
    }
    if (argc == 8 && streq(argv[1], "wallet-payout")) {
        i64 a, mf, mr, n, f, r;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &mf) || !parse_i64(argv[4], &mr) ||
            !parse_i64(argv[5], &n) || !parse_i64(argv[6], &f) || !parse_i64(argv[7], &r)) fail("INVALID_ARG");
        if (check_wallet_payout(a, mf, mr, n, f, r)) ok("OK");
        fail("CONSERVATION_OR_BOUND_VIOLATION");
    }
    if (argc == 8 && streq(argv[1], "escrow-settle")) {
        i64 t, ms, mf, s, br, f;
        if (!parse_i64(argv[2], &t) || !parse_i64(argv[3], &ms) || !parse_i64(argv[4], &mf) ||
            !parse_i64(argv[5], &s) || !parse_i64(argv[6], &br) || !parse_i64(argv[7], &f)) fail("INVALID_ARG");
        if (check_escrow_settle(t, ms, mf, s, br, f)) ok("OK");
        fail("CONSERVATION_OR_BOUND_VIOLATION");
    }
    if (argc == 6 && streq(argv[1], "tiered-withdrawal")) {
        i64 vip, req, inst, q;
        if (!parse_i64(argv[2], &vip) || !parse_i64(argv[3], &req) ||
            !parse_i64(argv[4], &inst) || !parse_i64(argv[5], &q)) fail("INVALID_ARG");
        if (check_tiered_withdrawal(vip, req, inst, q)) ok("OK");
        fail("CONSERVATION_OR_BOUND_VIOLATION");
    }
    fail("USAGE");
    return 1;
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %eax, %edi\n"
    "  call gs_sys_exit_group\n"
);
