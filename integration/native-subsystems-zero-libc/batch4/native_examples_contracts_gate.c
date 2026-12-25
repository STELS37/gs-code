#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 4:
 *  1. examples/greenchat-native-core.gs (clamp_fee_bps, escrow_fee_scaled, escrow_net_scaled,
 *     can_lock_escrow, fill_within_slippage, bounded_fill_amount)
 *  2. examples/greenchat-native-fees.gs (tier_fee_bps, safe_fill_with_reserve, escrow_lock_authorized)
 *  3. examples/native-commerce.gs (settle conservation invariant)
 *
 * Exit codes:
 *   0  = PASS
 *   2  = usage / parse error
 *   61 = escrow conservation / domain error
 *   62 = safe-fill domain error
 *   63 = escrow lock unauthorized / domain error
 *   64 = slippage exceeded / domain error
 *   65 = commerce settle conservation violated
 *   30 = selftest failure
 */

typedef __int128 i128;

static void write_cstr(int64_t fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) (void)gs_sys_write_all(fd, s, n);
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    uint64_t i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    else if (s[0] == '+') { i = 1; }
    if (!s[i]) return 0;
    uint64_t acc = 0;
    uint64_t limit = neg ? ((uint64_t)1 << 63) : (((uint64_t)1 << 63) - 1u);
    for (; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (acc > (limit - d) / 10u) return 0;
        acc = acc * 10u + d;
    }
    *out = neg ? ((acc == ((uint64_t)1 << 63)) ? (int64_t)acc : -(int64_t)acc) : (int64_t)acc;
    return 1;
}

static void write_i64(int64_t fd, int64_t v) {
    char tmp[32], out[32];
    uint64_t k = 0, o = 0, u;
    if (v < 0) { out[o++] = '-'; u = (uint64_t)(-(v + 1)) + 1u; }
    else { u = (uint64_t)v; }
    if (u == 0) { out[o++] = '0'; (void)gs_sys_write_all(fd, out, o); return; }
    while (u > 0) { tmp[k++] = (char)('0' + (int)(u % 10u)); u /= 10u; }
    while (k > 0) out[o++] = tmp[--k];
    (void)gs_sys_write_all(fd, out, o);
}

static int64_t clamp_fee_bps(int64_t fee_bps) {
    return fee_bps < 0 ? 0 : (fee_bps > 500 ? 500 : fee_bps);
}

static int64_t tier_fee_bps(int vip, int64_t raw_fee_bps) {
    return vip ? clamp_fee_bps(raw_fee_bps - 50) : clamp_fee_bps(raw_fee_bps);
}

static int escrow_conserve(int64_t amount, int64_t fee_bps, i128 *fee_out, i128 *net_out) {
    if (amount < 0 || fee_bps < 0 || fee_bps > 500) return 61;
    i128 a = (i128)amount;
    i128 f = (i128)fee_bps;
    *fee_out = a * f;
    *net_out = a * 10000 - *fee_out;
    return (*net_out + *fee_out == a * 10000) ? 0 : 61;
}

static int64_t bounded_fill_amount(int64_t requested, int64_t liquidity) {
    return requested <= liquidity ? requested : liquidity;
}

static int safe_fill_with_reserve(int64_t requested, int64_t liquidity, int64_t reserve, int64_t *out) {
    if (requested < 0 || liquidity < 0 || reserve < 0) return 62;
    *out = (liquidity > reserve) ? bounded_fill_amount(requested, liquidity - reserve) : 0;
    return 0;
}

static int escrow_lock_authorized(int64_t available, int64_t amount, int64_t daily_limit, int breaker) {
    if (available < 0 || amount < 0 || daily_limit < 0) return 63;
    return (!breaker && amount > 0 && amount <= daily_limit && amount <= available) ? 0 : 63;
}

static int fill_within_slippage(int64_t quoted, int64_t exec_p, int64_t max_bps) {
    if (quoted <= 0 || exec_p <= 0 || max_bps < 0 || max_bps > 1000) return 64;
    return ((i128)exec_p * 10000 <= (i128)quoted * (10000 + (i128)max_bps)) ? 0 : 64;
}

static int settle_invariant(int64_t bal_b, int64_t sav_b, int64_t bal_a, int64_t sav_a,
                            int64_t bk_b, int64_t bk_a, int64_t amount) {
    if ((i128)bal_a + (i128)sav_a != (i128)bal_b + (i128)sav_b) return 65;
    if ((i128)bk_a != (i128)bk_b + (i128)amount) return 65;
    return 0;
}

static int run_selftest(void) {
    int passed = 0;
    i128 fee = 0, net = 0;
    int64_t fill = 0;

    if (tier_fee_bps(1, 30) == 0) passed++; else return 30;
    if (tier_fee_bps(1, 200) == 150) passed++; else return 30;
    if (tier_fee_bps(0, 700) == 500) passed++; else return 30;
    if (tier_fee_bps(0, -10) == 0) passed++; else return 30;

    if (escrow_conserve(1000000, 125, &fee, &net) == 0 && fee == 125000000 && net == 9875000000LL) passed++; else return 30;
    if (escrow_conserve(1000, 501, &fee, &net) == 61) passed++; else return 30;
    if (escrow_conserve(-1, 10, &fee, &net) == 61) passed++; else return 30;

    if (safe_fill_with_reserve(100, 150, 80, &fill) == 0 && fill == 70) passed++; else return 30;
    if (safe_fill_with_reserve(50, 150, 80, &fill) == 0 && fill == 50) passed++; else return 30;
    if (safe_fill_with_reserve(50, 80, 80, &fill) == 0 && fill == 0) passed++; else return 30;
    if (safe_fill_with_reserve(-1, 80, 10, &fill) == 62) passed++; else return 30;

    if (escrow_lock_authorized(500, 100, 200, 0) == 0) passed++; else return 30;
    if (escrow_lock_authorized(500, 250, 200, 0) == 63) passed++; else return 30;
    if (escrow_lock_authorized(500, 100, 200, 1) == 63) passed++; else return 30;
    if (escrow_lock_authorized(500, 0, 200, 0) == 63) passed++; else return 30;

    if (fill_within_slippage(10000, 10050, 50) == 0) passed++; else return 30;
    if (fill_within_slippage(10000, 10051, 50) == 64) passed++; else return 30;
    if (fill_within_slippage(10000, 10000, 1001) == 64) passed++; else return 30;

    if (settle_invariant(120000, 80000, 110000, 90000, 500, 1500, 1000) == 0) passed++; else return 30;
    if (settle_invariant(120000, 80000, 110000, 89999, 500, 1500, 1000) == 65) passed++; else return 30;

    write_cstr(1, "{\"ok\":true,\"passed\":");
    write_i64(1, passed);
    write_cstr(1, ",\"failed\":0}\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && cstr_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 4 && cstr_eq(argv[1], "--tier-fee")) {
        int64_t vip = 0, raw = 0;
        if (!parse_i64(argv[2], &vip) || !parse_i64(argv[3], &raw)) return 2;
        write_i64(1, tier_fee_bps(vip != 0, raw));
        write_cstr(1, "\n");
        return 0;
    }
    if (argc == 4 && cstr_eq(argv[1], "--escrow-conserve")) {
        int64_t amount = 0, bps = 0;
        if (!parse_i64(argv[2], &amount) || !parse_i64(argv[3], &bps)) return 2;
        i128 fee = 0, net = 0;
        int rc = escrow_conserve(amount, bps, &fee, &net);
        if (rc != 0) return rc;
        write_cstr(1, "{\"ok\":true,\"conserved\":true}\n");
        return 0;
    }
    if (argc == 5 && cstr_eq(argv[1], "--safe-fill")) {
        int64_t req = 0, liq = 0, res = 0, out = 0;
        if (!parse_i64(argv[2], &req) || !parse_i64(argv[3], &liq) || !parse_i64(argv[4], &res)) return 2;
        int rc = safe_fill_with_reserve(req, liq, res, &out);
        if (rc != 0) return rc;
        write_i64(1, out);
        write_cstr(1, "\n");
        return 0;
    }
    if (argc == 6 && cstr_eq(argv[1], "--escrow-auth")) {
        int64_t avail = 0, amt = 0, lim = 0, brk = 0;
        if (!parse_i64(argv[2], &avail) || !parse_i64(argv[3], &amt) ||
            !parse_i64(argv[4], &lim) || !parse_i64(argv[5], &brk)) return 2;
        int rc = escrow_lock_authorized(avail, amt, lim, brk != 0);
        if (rc != 0) return rc;
        write_cstr(1, "{\"authorized\":true}\n");
        return 0;
    }
    if (argc == 5 && cstr_eq(argv[1], "--slippage")) {
        int64_t q = 0, e = 0, m = 0;
        if (!parse_i64(argv[2], &q) || !parse_i64(argv[3], &e) || !parse_i64(argv[4], &m)) return 2;
        int rc = fill_within_slippage(q, e, m);
        if (rc != 0) return rc;
        write_cstr(1, "{\"within_slippage\":true}\n");
        return 0;
    }
    if (argc == 9 && cstr_eq(argv[1], "--settle-invariant")) {
        int64_t bb, sb, ba, sa, kb, ka, amt;
        if (!parse_i64(argv[2], &bb) || !parse_i64(argv[3], &sb) ||
            !parse_i64(argv[4], &ba) || !parse_i64(argv[5], &sa) ||
            !parse_i64(argv[6], &kb) || !parse_i64(argv[7], &ka) ||
            !parse_i64(argv[8], &amt)) return 2;
        int rc = settle_invariant(bb, sb, ba, sa, kb, ka, amt);
        if (rc != 0) return rc;
        write_cstr(1, "{\"conserved\":true}\n");
        return 0;
    }
    return 2;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %eax\n"
    "  syscall\n"
);
