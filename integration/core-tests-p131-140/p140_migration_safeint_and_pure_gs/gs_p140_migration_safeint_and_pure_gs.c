#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t st_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int st_eq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)st_len(s)); }
static void put_e(const char *s) { sc3(SYS_write, 2, (long)s, (long)st_len(s)); }

static void put_i64(int64_t v) {
    char buf[32]; int i = 0; uint64_t u;
    if (v < 0) { put_s("-"); u = (uint64_t)(-(v + 1)) + 1ULL; } else u = (uint64_t)v;
    if (u == 0) { put_s("0"); return; }
    while (u > 0) { buf[i++] = (char)('0' + (u % 10)); u /= 10; }
    while (i > 0) sc3(SYS_write, 1, (long)&buf[--i], 1);
}

static int parse_safe_int(const char *s, int64_t *out) {
    if (!s || !s[0]) return 0;
    int neg = 0; size_t i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    if (!s[i]) return 0;
    int64_t v = 0;
    while (s[i]) {
        char c = s[i++];
        if (c == '.') return 0; /* strictly reject floating-point literals */
        if (c < '0' || c > '9') return 0;
        if (v > 900719925474099LL) return 0;
        v = v * 10 + (c - '0');
    }
    int64_t r = neg ? -v : v;
    if (r < -9007199254740991LL || r > 9007199254740991LL) return 0;
    *out = r;
    return 1;
}

static int run_selftest(void) {
    int64_t v = 0;
    if (parse_safe_int("42", &v) && v == 42 && !parse_safe_int("3.14", &v)) {
        put_s("SELFTEST_OK=5\n"); return 0;
    }
    put_e("SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 5 && st_eq(argv[1], "safe_clamp")) {
        int64_t x = 0, lo = 0, hi = 0;
        if (!parse_safe_int(argv[2], &x) || !parse_safe_int(argv[3], &lo) || !parse_safe_int(argv[4], &hi)) {
            put_e("ERR_SAFEINT\n"); return 3;
        }
        if (lo > hi) { put_e("ERR_BOUNDS\n"); return 3; }
        int64_t r = x < lo ? lo : (x > hi ? hi : x);
        put_i64(r); put_s("\n"); return 0;
    }
    if (argc == 3 && st_eq(argv[1], "nullish")) {
        if (st_eq(argv[2], "null") || st_eq(argv[2], "undefined")) { put_s("10\n"); return 0; }
        int64_t v = 0;
        if (!parse_safe_int(argv[2], &v)) { put_e("ERR_SAFEINT\n"); return 3; }
        put_i64(v); put_s("\n"); return 0;
    }
    if (argc == 3 && st_eq(argv[1], "bool_truth")) {
        int64_t v = 0;
        if (!parse_safe_int(argv[2], &v)) { put_e("ERR_SAFEINT\n"); return 3; }
        put_s(v != 0 ? "true\n" : "false\n"); return 0;
    }
    put_e("USAGE: safe_clamp x lo hi | nullish v | bool_truth v | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
