/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-external-market-exposure-policy.mjs
 * Canonical GS source: integration/greenchat/external-market-exposure-policy.gs
 * Oracle: /srv/projects/green_chat/server/src/core/external_market_exposure_policy.ts
 *
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 * -ffreestanding -nostdlib -nostartfiles -static
 */

#include <stdint.h>
#include <stddef.h>

#define SYS_write   1
#define SYS_exit_g  231

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}

static size_t my_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int my_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; }
    return *a == *b;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }

static void write_i64(int fd, int64_t v) {
    char buf[32]; size_t n = 0; uint64_t u;
    if (v < 0) { buf[n++] = '-'; u = (uint64_t)(-(v + 1)) + 1u; } else { u = (uint64_t)v; }
    if (u == 0) buf[n++] = '0';
    else {
        char tmp[32]; size_t t = 0;
        while (u > 0) { tmp[t++] = (char)('0' + (u % 10u)); u /= 10u; }
        while (t > 0) buf[n++] = tmp[--t];
    }
    buf[n++] = '\n';
    sc3(SYS_write, fd, (long)buf, (long)n);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') { neg = 1; s++; }
    if (!*s) return 0;
    uint64_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (9223372036854775807ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
        s++;
    }
    *out = neg ? ((v == 9223372036854775808ULL) ? (-9223372036854775807LL - 1LL) : -(int64_t)v) : (int64_t)v;
    return 1;
}

static int64_t ints_get(const int64_t *req, int len, int idx, int64_t defv) {
    return (idx < 0 || idx >= len) ? defv : req[idx];
}

static int valid_bounds(
    int64_t liab, int64_t back, int64_t dep, int64_t comm_this, int64_t comm_other,
    int64_t p_base, int64_t p_quote, int64_t max_liab, int64_t util_bp, int64_t single_bp,
    int64_t stress_bp, int64_t side, int64_t intent_base
) {
    return liab >= 0 && liab <= 50000
        && back >= 0 && back <= 60000
        && dep >= 0 && dep <= 100000000LL
        && comm_this >= 0 && comm_this <= 100000000LL
        && comm_other >= 0 && comm_other <= 100000000LL
        && p_base >= 1 && p_base <= 3000
        && p_quote >= 1 && p_quote <= 100000
        && max_liab >= 1 && max_liab <= 100000
        && util_bp >= 1 && util_bp <= 10000
        && single_bp >= 1 && single_bp <= 10000
        && single_bp <= util_bp
        && stress_bp >= 0 && stress_bp <= 5000
        && (side == 0 || side == 1)
        && intent_base >= 1 && intent_base <= 50000;
}

static int64_t uncovered(int64_t liab, int64_t back) { return liab > back ? liab - back : 0; }
static int64_t div_floor(int64_t n, int64_t d) {
    if (n <= 0 || d < 1 || d > 30000000LL) return 0;
    return n / d;
}
static int64_t req_reserve(int64_t uncov, int64_t p_base, int64_t p_quote, int64_t stress_bp) {
    if (uncov <= 0 || uncov > 100000 || p_base < 1 || p_base > 3000 ||
        p_quote < 1 || p_quote > 100000 || stress_bp < 0 || stress_bp > 5000) return 0;
    int64_t denom = p_base * 10000LL;
    int64_t numer = uncov * p_quote * (10000LL + stress_bp) + denom - 1LL;
    return div_floor(numer, denom);
}
static int64_t max_int(int64_t a, int64_t b) { return a >= b ? a : b; }

static int64_t decide_buy(
    int64_t liab, int64_t back, int64_t dep, int64_t comm_this, int64_t comm_other,
    int64_t p_base, int64_t p_quote, int64_t max_liab, int64_t util_bp, int64_t single_bp,
    int64_t stress_bp, int64_t intent_base
) {
    int64_t liab_after = liab + intent_base;
    int64_t req_before = req_reserve(uncovered(liab, back), p_base, p_quote, stress_bp);
    int64_t req_after = req_reserve(uncovered(liab_after, back), p_base, p_quote, stress_bp);
    int64_t res_limit = div_floor(dep * util_bp, 10000LL);
    int64_t single_limit = div_floor(dep * single_bp, 10000LL);
    int64_t comm_after = max_int(req_after, comm_this);
    int64_t additional = req_after > comm_this ? req_after - comm_this : 0;
    if (liab_after > max_liab) return 11;
    if (comm_this < req_before) return 12;
    if (comm_other + comm_this > res_limit) return 13;
    if (comm_other + comm_after > res_limit) return 14;
    if (additional > single_limit) return 15;
    return 2;
}

static int64_t exposure_policy_decision(const int64_t *req, int len) {
    if (len < 13) return -1;
    int64_t r[13];
    for (int i = 0; i < 13; i++) r[i] = ints_get(req, len, i, -1);
    if (!valid_bounds(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], r[12])) return -1;
    if (r[11] == 1) return r[12] > r[0] ? 10 : 1;
    return decide_buy(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[12]);
}

static int64_t exposure_required_reserve_after(const int64_t *req, int len) {
    if (len < 13) return -1;
    int64_t r[13];
    for (int i = 0; i < 13; i++) r[i] = ints_get(req, len, i, -1);
    if (!valid_bounds(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], r[12])) return -1;
    if (r[11] == 1) {
        if (r[12] > r[0]) return -1;
        return req_reserve(uncovered(r[0] - r[12], r[1]), r[5], r[6], r[10]);
    }
    return req_reserve(uncovered(r[0] + r[12], r[1]), r[5], r[6], r[10]);
}

static int run_selftest(void) {
    int ok = 0;
    int64_t buy_ok[13] = {1000, 500, 1000000, 60000, 0, 100, 10000, 5000, 8000, 5000, 1000, 0, 200};
    /* uncov before=500 => req=ceil(500*10000*11000/1e6)=55000; after=700 => req=77000 */
    if (exposure_policy_decision(buy_ok, 13) == 2) ok++;
    if (exposure_required_reserve_after(buy_ok, 13) == 77000) ok++;

    int64_t sell_ok[13]; for (int i = 0; i < 13; i++) sell_ok[i] = buy_ok[i];
    sell_ok[11] = 1; sell_ok[12] = 300;
    if (exposure_policy_decision(sell_ok, 13) == 1) ok++;

    int64_t sell_bad[13]; for (int i = 0; i < 13; i++) sell_bad[i] = buy_ok[i];
    sell_bad[11] = 1; sell_bad[12] = 2000;
    if (exposure_policy_decision(sell_bad, 13) == 10) ok++;

    if (ok == 4) { write_str(1, "SELFTEST_OK=4/4\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --decision <13 ints> | --reserve-after <13 ints>\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    int n = argc - 2; int64_t args[16];
    if (n > 16) return 2;
    for (int i = 0; i < n; i++) {
        if (!parse_i64(argv[2 + i], &args[i])) { write_str(2, "invalid_int\n"); return 2; }
    }
    if (my_streq(argv[1], "--decision")) { write_i64(1, exposure_policy_decision(args, n)); return 0; }
    if (my_streq(argv[1], "--reserve-after")) { write_i64(1, exposure_required_reserve_after(args, n)); return 0; }
    write_str(2, "invalid_mode\n"); return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
