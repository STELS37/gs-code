/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-gusd-risk.mjs
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_exit_g 231
#define MONEY_BASE 1000000000LL

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t my_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int my_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }
static void write_i64(int fd, int64_t v) {
    char buf[32]; size_t n = 0; uint64_t u;
    if (v < 0) { buf[n++] = '-'; u = (uint64_t)(-(v + 1)) + 1u; } else u = (uint64_t)v;
    if (u == 0) buf[n++] = '0';
    else { char t[32]; size_t k = 0; while (u > 0) { t[k++] = (char)('0' + (u % 10u)); u /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    sc3(SYS_write, fd, (long)buf, (long)n);
}
static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0; if (*s == '-') { neg = 1; s++; } if (!*s) return 0;
    uint64_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (9223372036854775807ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d; s++;
    }
    *out = neg ? ((v == 9223372036854775808ULL) ? (-9223372036854775807LL - 1LL) : -(int64_t)v) : (int64_t)v;
    return 1;
}

static int64_t abs_i64(int64_t v) { return v < 0 ? -v : v; }

static uint64_t mul_10000_div_u64(uint64_t a, uint64_t denom) {
    uint64_t lo, hi, q, rem;
    __asm__("mulq %3" : "=a"(lo), "=d"(hi) : "a"(a), "r"((uint64_t)10000ULL));
    if (hi >= denom) {
        /* split high/low to avoid #DE if quotient > UINT64_MAX */
        return (hi / denom) * 0ULL + 0xFFFFFFFFFFFFFFFFULL;
    }
    __asm__("divq %4" : "=a"(q), "=d"(rem) : "a"(lo), "d"(hi), "r"(denom));
    (void)rem;
    return q;
}

struct GusdRiskResult {
    int healthy;
    const char *reason;
    int64_t headroom;
    int64_t avail_headroom;
    int has_cov;
    int64_t cov_bp;
    int p_fresh;
    int has_p_depeg;
    int64_t p_depeg_bp;
    int b_fresh;
    int has_b_depeg;
    int64_t b_depeg_bp;
    int has_div;
    int64_t div_bp;
};

static void gusd_risk_eval(int64_t circ, int64_t res, int64_t avail_in,
                           int64_t p_price, int64_t p_fetched,
                           int64_t b_price, int64_t b_fetched,
                           int64_t now, int64_t stale_sec,
                           int64_t max_depeg_bp, int64_t max_div_bp, int64_t outflow,
                           struct GusdRiskResult *out) {
    int64_t avail = avail_in > 0 ? avail_in : 0;
    out->headroom = (res > circ && circ >= 0 && res >= 0) ? (res - circ) : 0;
    out->avail_headroom = (avail > circ && circ >= 0) ? (avail - circ) : 0;
    if (circ <= 0 || res < 0) {
        out->has_cov = 0; out->cov_bp = 0;
    } else {
        out->has_cov = 1;
        out->cov_bp = (int64_t)mul_10000_div_u64((uint64_t)res, (uint64_t)circ);
    }
    int p_valid = p_price > 0;
    int b_valid = b_price > 0;
    int64_t p_age = p_valid ? (now > p_fetched ? now - p_fetched : 0) : 0;
    int64_t b_age = b_valid ? (now > b_fetched ? now - b_fetched : 0) : 0;
    out->p_fresh = (p_valid && p_fetched <= now + 60 && p_age <= stale_sec) ? 1 : 0;
    out->b_fresh = (b_valid && b_fetched <= now + 60 && b_age <= stale_sec) ? 1 : 0;
    out->has_p_depeg = p_valid;
    out->p_depeg_bp = p_valid ? (int64_t)mul_10000_div_u64((uint64_t)abs_i64(p_price - MONEY_BASE), (uint64_t)MONEY_BASE) : 0;
    out->has_b_depeg = b_valid;
    out->b_depeg_bp = b_valid ? (int64_t)mul_10000_div_u64((uint64_t)abs_i64(b_price - MONEY_BASE), (uint64_t)MONEY_BASE) : 0;
    if (p_valid && b_valid) {
        out->has_div = 1;
        out->div_bp = (int64_t)mul_10000_div_u64((uint64_t)abs_i64(p_price - b_price), (uint64_t)MONEY_BASE);
    } else {
        out->has_div = 0; out->div_bp = 0;
    }
    int backed = (circ >= 0 && res >= 0 && res >= circ);
    const char *reason = "ok";
    if (circ < 0 || res < 0) reason = "ledger_invariant";
    else if (!backed) reason = "reserve_shortfall";
    else if (avail < circ) reason = "reserve_liquidity_shortfall";
    else if (!out->p_fresh || !out->b_fresh) reason = "oracle_stale";
    else if (!out->has_div || out->div_bp > max_div_bp) reason = "oracle_divergence";
    else if (!out->has_p_depeg || out->p_depeg_bp > max_depeg_bp || !out->has_b_depeg || out->b_depeg_bp > max_depeg_bp) reason = "stable_depeg";
    else if (outflow > 0 && out->avail_headroom < outflow) reason = "treasury_limit";
    out->reason = reason;
    out->healthy = my_streq(reason, "ok") ? 1 : 0;
}

static int run_selftest(void) {
    int ok = 0;
    struct GusdRiskResult r;
    const int64_t NOW = 1760000000LL;
    gusd_risk_eval(1000000000000LL, 1050000000000LL, 1040000000000LL,
                   1000500000LL, NOW - 10, 999800000LL, NOW - 20, NOW, 300, 100, 75, 0, &r);
    if (r.healthy == 1 && my_streq(r.reason, "ok") && r.cov_bp == 10500 && r.div_bp == 7) ok++;

    gusd_risk_eval(-1, 100, 100, MONEY_BASE, NOW, MONEY_BASE, NOW, NOW, 300, 100, 75, 0, &r);
    if (r.healthy == 0 && my_streq(r.reason, "ledger_invariant")) ok++;

    gusd_risk_eval(1000000000000LL, 1000000000000LL, 1000000000000LL,
                   1004000000LL, NOW, 996000000LL, NOW, NOW, 300, 100, 75, 0, &r);
    if (r.healthy == 0 && my_streq(r.reason, "oracle_divergence") && r.div_bp == 80) ok++;

    gusd_risk_eval(1000000000000LL, 1000000000000LL, 1000000000000LL,
                   989000000LL, NOW, 990000000LL, NOW, NOW, 300, 100, 75, 0, &r);
    if (r.healthy == 0 && my_streq(r.reason, "stable_depeg")) ok++;

    gusd_risk_eval(1000000000000LL, 1200000000000LL, 1050000000000LL,
                   MONEY_BASE, NOW, MONEY_BASE, NOW, NOW, 300, 100, 75, 50000000001LL, &r);
    if (r.healthy == 0 && my_streq(r.reason, "treasury_limit")) ok++;

    if (ok == 5) { write_str(1, "SELFTEST_OK=5/5\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --eval <12 ints>\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--eval")) {
        if (argc != 14) { write_str(2, "invalid_args\n"); return 2; }
        int64_t a[12];
        for (int i = 0; i < 12; i++) if (!parse_i64(argv[2 + i], &a[i])) { write_str(2, "invalid_int\n"); return 2; }
        struct GusdRiskResult r;
        gusd_risk_eval(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8], a[9], a[10], a[11], &r);
        write_i64(1, r.healthy); write_str(1, " ");
        write_str(1, r.reason); write_str(1, " ");
        write_i64(1, r.headroom); write_str(1, " ");
        write_i64(1, r.avail_headroom); write_str(1, " ");
        if (r.has_cov) write_i64(1, r.cov_bp); else write_str(1, "null");
        write_str(1, " "); write_i64(1, r.p_fresh); write_str(1, " ");
        if (r.has_p_depeg) write_i64(1, r.p_depeg_bp); else write_str(1, "null");
        write_str(1, " "); write_i64(1, r.b_fresh); write_str(1, " ");
        if (r.has_b_depeg) write_i64(1, r.b_depeg_bp); else write_str(1, "null");
        write_str(1, " ");
        if (r.has_div) write_i64(1, r.div_bp); else write_str(1, "null");
        write_str(1, "\n");
        return 0;
    }
    write_str(2, "invalid_mode\n"); return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
