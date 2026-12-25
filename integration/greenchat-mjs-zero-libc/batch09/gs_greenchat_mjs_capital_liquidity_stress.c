/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-capital-liquidity-stress.mjs
 * Canonical GS source: integration/greenchat/capital-liquidity-stress.gs
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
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
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }
static void write_i64(int fd, int64_t v) {
    char buf[32]; size_t n = 0; uint64_t u;
    if (v < 0) { buf[n++] = '-'; u = (uint64_t)(-(v + 1)) + 1u; } else u = (uint64_t)v;
    if (u == 0) buf[n++] = '0';
    else { char t[32]; size_t k = 0; while (u > 0) { t[k++] = (char)('0' + (u % 10u)); u /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    buf[n++] = '\n'; sc3(SYS_write, fd, (long)buf, (long)n);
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
static int64_t int_min(int64_t a, int64_t b) { return a < b ? a : b; }

static int valid_inputs(const int64_t *req, int len) {
    if (len < 23) return 0;
    if (req[0] < 0 || req[0] > 100000000LL) return 0;
    if (req[1] < 0 || req[1] > 100000000LL || req[1] > req[0]) return 0;
    if (req[2] < 1 || req[2] > 100000000LL) return 0;
    if (req[3] < 0 || req[3] > 100000000LL) return 0;
    if (req[4] < 0 || req[4] > 100000000LL) return 0;
    for (int i = 5; i <= 10; i++) if (req[i] < -100000000LL || req[i] > 100000000LL) return 0;
    for (int i = 11; i <= 16; i++) {
        if (req[i] < 0 || req[i] > 100000000LL) return 0;
        if (i > 11 && req[i] < req[i - 1]) return 0;
    }
    for (int i = 17; i <= 22; i++) {
        if (req[i] < 0 || req[i] > 10000) return 0;
        if (i > 17 && req[i] < req[i - 1]) return 0;
    }
    return 1;
}

static int64_t horizon_cap(int64_t dep, int64_t base_h, int64_t out_h, int64_t red_bp) {
    int64_t avail = base_h - out_h;
    if (avail < 0) return 0;
    int64_t locked_bp = 10000 - red_bp;
    if (locked_bp == 0) return dep;
    return int_min(dep, (avail * 10000LL) / locked_bp);
}

static int64_t horizon_residual(int64_t cand, int64_t base_h, int64_t out_h, int64_t red_bp) {
    int64_t redeemable = (cand * red_bp) / 10000LL;
    int64_t locked = cand - redeemable;
    return base_h - out_h - locked;
}

static int64_t global_blockers(const int64_t *req) {
    int64_t m = (req[0] - req[1] > req[2]) ? 1 : 0;
    for (int i = 0; i < 6; i++) if (req[5 + i] < 0) m += (1LL << (i + 1));
    return m;
}

static int64_t raw_max_safe(const int64_t *req) {
    int64_t c = req[3];
    for (int i = 0; i < 6; i++) {
        int64_t h = horizon_cap(req[3], req[5 + i], req[11 + i], req[17 + i]);
        if (h < c) c = h;
    }
    return c;
}

static int64_t capital_stress_max_safe(const int64_t *req, int len) {
    if (!valid_inputs(req, len)) return -1;
    if (global_blockers(req) != 0) return 0;
    return raw_max_safe(req);
}

static int64_t capital_stress_verdict_mask(const int64_t *req, int len) {
    if (!valid_inputs(req, len)) return -1;
    int64_t gb = global_blockers(req);
    int64_t dep = req[3], cand = req[4], sb = 0;
    for (int i = 0; i < 6; i++) {
        if (horizon_residual(cand, req[5 + i], req[11 + i], req[17 + i]) < 0) sb += (128LL << i);
    }
    if (cand > dep) sb += 8192;
    int64_t max_safe = (gb != 0) ? 0 : raw_max_safe(req);
    int64_t cap_fail = (gb == 0 && sb == 0 && cand > max_safe) ? 16384 : 0;
    return gb + sb + cap_fail;
}

static int run_selftest(void) {
    int ok = 0;
    int64_t base[23] = {
        1000, 950, 100, 500000, 200000,
        300000, 300000, 300000, 300000, 300000, 300000,
        50000, 50000, 50000, 50000, 50000, 50000,
        5000, 5000, 5000, 5000, 5000, 5000
    };
    /* avail=250000, locked_bp=5000 => horizon_cap=500000, max_safe=500000, verdict=0 */
    if (capital_stress_max_safe(base, 23) == 500000) ok++;
    if (capital_stress_verdict_mask(base, 23) == 0) ok++;
    int64_t stale[23]; for (int i = 0; i < 23; i++) stale[i] = base[i];
    stale[1] = 800; /* age=200 > 100 */
    if (capital_stress_max_safe(stale, 23) == 0) ok++;
    if (capital_stress_verdict_mask(stale, 23) == 1) ok++;
    if (ok == 4) { write_str(1, "SELFTEST_OK=4/4\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --max-safe <23 ints> | --verdict-mask <23 ints>\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    int n = argc - 2; int64_t args[32];
    if (n > 32) return 2;
    for (int i = 0; i < n; i++) if (!parse_i64(argv[2 + i], &args[i])) { write_str(2, "invalid_int\n"); return 2; }
    if (my_streq(argv[1], "--max-safe")) { write_i64(1, capital_stress_max_safe(args, n)); return 0; }
    if (my_streq(argv[1], "--verdict-mask")) { write_i64(1, capital_stress_verdict_mask(args, n)); return 0; }
    write_str(2, "invalid_mode\n"); return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
