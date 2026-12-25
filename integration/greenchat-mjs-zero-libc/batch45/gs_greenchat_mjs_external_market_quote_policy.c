/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-external-market-quote-policy.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/external_market_quote_policy.ts
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define BASIS_POINTS 10000ULL
#define MAX_COMPONENT_BP 5000LL
#define MAX_QUOTE_AGE_SEC 3600LL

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
    char buf[24]; size_t n = 0;
    uint64_t u;
    if (v < 0) { buf[n++] = '-'; u = (uint64_t)(-(v + 1)) + 1ULL; } else u = (uint64_t)v;
    if (u == 0) buf[n++] = '0';
    else { char t[24]; size_t k = 0; while (u > 0) { t[k++] = (char)('0' + (u % 10u)); u /= 10u; } while (k > 0) buf[n++] = t[--k]; }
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
    *out = neg ? -(int64_t)v : (int64_t)v;
    return 1;
}

static uint64_t ceil_div_u64(uint64_t value, uint64_t divisor) {
    if (value == 0ULL) return 0ULL;
    return ((value - 1ULL) / divisor) + 1ULL;
}

static int quote_validate_status(int64_t risk, int64_t venue, int64_t slip,
                                 int64_t max_spread, int64_t max_age,
                                 int64_t now, int64_t obs,
                                 int64_t bid, int64_t ask) {
    if (risk < 0 || risk > MAX_COMPONENT_BP) return 1;
    if (venue < 0 || venue > MAX_COMPONENT_BP) return 1;
    if (slip < 0 || slip > MAX_COMPONENT_BP) return 1;
    if (max_spread < 1 || max_spread > MAX_COMPONENT_BP) return 2;
    if (max_age < 1 || max_age > MAX_QUOTE_AGE_SEC) return 3;
    int64_t prot = risk + venue + slip;
    if (prot <= 0 || prot >= (int64_t)BASIS_POINTS) return 4;
    if (now < 0 || obs < 0) return 5;
    if (obs > now) return 6;
    if (now - obs > max_age) return 7;
    if (bid <= 0 || ask <= 0) return 8;
    if (bid > ask) return 9;
    uint64_t width = (uint64_t)(ask - bid);
    uint64_t midpoint = ((uint64_t)ask + (uint64_t)bid) / 2ULL;
    if (midpoint == 0ULL) return 10;
    uint64_t spread = ceil_div_u64(width * BASIS_POINTS, midpoint);
    if (spread > (uint64_t)max_spread) return 10;
    return 0;
}

static int run_selftest(void) {
    int ok = 0;
    if (quote_validate_status(300, 10, 20, 200, 60, 1700000000, 1700000000, 1000000, 1005000) == 0) ok++;
    if (quote_validate_status(-1, 10, 20, 200, 60, 1000, 1000, 1000, 1001) == 1) ok++;
    if (quote_validate_status(10, 10, 10, 0, 60, 1000, 1000, 1000, 1001) == 2) ok++;
    if (quote_validate_status(10, 10, 10, 200, 3601, 1000, 1000, 1000, 1001) == 3) ok++;
    if (quote_validate_status(5000, 5000, 0, 200, 60, 1000, 1000, 1000, 1001) == 4) ok++;
    if (quote_validate_status(100, 10, 10, 100, 60, 100, 100, 1000, 1010) == 0) ok++;
    if (quote_validate_status(100, 10, 10, 99, 60, 100, 100, 1000, 1010) == 10) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--status")) {
        if (argc != 11) return 2;
        int64_t a[9];
        for (int i = 0; i < 9; i++) {
            if (!parse_i64(argv[2 + i], &a[i])) return 2;
        }
        int st = quote_validate_status(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8]);
        write_i64(1, st);
        write_str(1, "\n");
        return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
