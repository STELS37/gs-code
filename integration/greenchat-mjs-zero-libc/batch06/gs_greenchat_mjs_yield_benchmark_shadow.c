/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-yield-benchmark-shadow.mjs
 * Canonical GS source: integration/greenchat/yield-benchmark-shadow.gs
 * Oracle: /srv/projects/green_chat/server/src/core/yield_benchmark_shadow.ts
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

static int64_t int_min(int64_t a, int64_t b) { return a < b ? a : b; }
static int64_t int_max(int64_t a, int64_t b) { return a > b ? a : b; }

static int64_t row_mask_core(
    int64_t as_of, int64_t obs, int64_t fetched,
    int64_t max_age, int64_t max_lag, int64_t max_skew,
    int64_t promo, int64_t cap, int64_t min_cap,
    int64_t row_liq, int64_t pol_liq
) {
    return (obs > as_of + max_skew ? 1 : 0)
         + (fetched > as_of + max_skew ? 2 : 0)
         + (as_of >= obs && as_of - obs > max_age ? 4 : 0)
         + (fetched - obs > max_lag ? 8 : 0)
         + (promo != 0 ? 16 : 0)
         + (cap <= 0 ? 32 : 0)
         + (cap < min_cap ? 64 : 0)
         + (pol_liq != 0 && row_liq != pol_liq ? 128 : 0);
}

static int64_t yield_benchmark_row_blocker_mask(const int64_t *req, int len) {
    int64_t as_of = ints_get(req, len, 0, -1);
    int64_t obs = ints_get(req, len, 1, -1);
    int64_t fetched = ints_get(req, len, 2, -1);
    int64_t max_age = ints_get(req, len, 3, -1);
    int64_t max_lag = ints_get(req, len, 4, -1);
    int64_t max_skew = ints_get(req, len, 5, -1);
    int64_t promo = ints_get(req, len, 6, 1);
    int64_t cap = ints_get(req, len, 7, -1);
    int64_t min_cap = ints_get(req, len, 8, -1);
    int64_t row_liq = ints_get(req, len, 9, 0);
    int64_t pol_liq = ints_get(req, len, 10, -1);
    if (as_of < 0 || obs < 0 || fetched < obs ||
        max_age < 0 || max_lag < 0 || max_skew < 0 ||
        cap < 0 || min_cap < 0 ||
        row_liq < 1 || row_liq > 3 || pol_liq < 0 || pol_liq > 3) return -1;
    return row_mask_core(as_of, obs, fetched, max_age, max_lag, max_skew, promo, cap, min_cap, row_liq, pol_liq);
}

static int64_t yield_benchmark_readiness_mask(const int64_t *req, int len) {
    int64_t sources = ints_get(req, len, 0, -1);
    int64_t min_sources = ints_get(req, len, 1, -1);
    int64_t domains = ints_get(req, len, 2, -1);
    int64_t min_domains = ints_get(req, len, 3, -1);
    int64_t max_spread = ints_get(req, len, 4, -1);
    int64_t cnt = ints_get(req, len, 5, -1);
    int64_t a0 = ints_get(req, len, 6, 0);
    int64_t a1 = ints_get(req, len, 7, 0);
    int64_t a2 = ints_get(req, len, 8, 0);
    if (sources < 0 || min_sources < 1 || domains < 0 || min_domains < 1 ||
        max_spread < 0 || max_spread > 100000 || cnt < 0 || cnt > 3 ||
        a0 < 0 || a0 > 100000 || a1 < 0 || a1 > 100000 || a2 < 0 || a2 > 100000) return -1;
    int64_t b_src = sources < min_sources ? 1 : 0;
    int64_t b_dom = domains < min_domains ? 2 : 0;
    int64_t spread = 0;
    if (cnt == 2) spread = int_max(a0, a1) - int_min(a0, a1);
    else if (cnt == 3) spread = int_max(int_max(a0, a1), a2) - int_min(int_min(a0, a1), a2);
    int64_t b_spr = (cnt >= 2 && spread > max_spread) ? 4 : 0;
    return b_src + b_dom + b_spr;
}

static int run_selftest(void) {
    int ok = 0;
    int64_t row_ok[11] = {1000, 950, 960, 100, 50, 10, 0, 500000, 100000, 1, 1};
    if (yield_benchmark_row_blocker_mask(row_ok, 11) == 0) ok++;
    int64_t row_promo[11]; for (int i = 0; i < 11; i++) row_promo[i] = row_ok[i];
    row_promo[6] = 1;
    if (yield_benchmark_row_blocker_mask(row_promo, 11) == 16) ok++;
    int64_t rdy_ok[9] = {3, 2, 2, 2, 100, 3, 400, 450, 480};
    if (yield_benchmark_readiness_mask(rdy_ok, 9) == 0) ok++;
    int64_t rdy_spr[9] = {3, 2, 2, 2, 100, 3, 400, 450, 600};
    if (yield_benchmark_readiness_mask(rdy_spr, 9) == 4) ok++;

    if (ok == 4) { write_str(1, "SELFTEST_OK=4/4\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --row-mask <11 ints> | --readiness-mask <9 ints>\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    int n = argc - 2; int64_t args[16];
    if (n > 16) return 2;
    for (int i = 0; i < n; i++) {
        if (!parse_i64(argv[2 + i], &args[i])) { write_str(2, "invalid_int\n"); return 2; }
    }
    if (my_streq(argv[1], "--row-mask")) { write_i64(1, yield_benchmark_row_blocker_mask(args, n)); return 0; }
    if (my_streq(argv[1], "--readiness-mask")) { write_i64(1, yield_benchmark_readiness_mask(args, n)); return 0; }
    write_str(2, "invalid_mode\n"); return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
