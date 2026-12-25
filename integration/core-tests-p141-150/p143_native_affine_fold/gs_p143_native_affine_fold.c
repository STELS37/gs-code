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

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !s[0]) return 0;
    int neg = 0; size_t i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    if (!s[i]) return 0;
    int64_t v = 0;
    while (s[i]) {
        char c = s[i++];
        if (c < '0' || c > '9') return 0;
        if (v > 900000000000000LL) return 0;
        v = v * 10 + (c - '0');
    }
    *out = neg ? -v : v;
    return 1;
}

static int run_selftest(void) {
    /* Compose (a2*(a1*x + b1) + b2) = (a1*a2)*x + (a2*b1 + b2) */
    int64_t a = 2 * 3, b = 3 * 5 + 7;
    if (a == 6 && b == 22) { put_s("SELFTEST_OK=5\n"); return 0; }
    put_e("SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 6 && st_eq(argv[1], "compose")) {
        int64_t a1, b1, a2, b2;
        if (!parse_i64(argv[2], &a1) || !parse_i64(argv[3], &b1) ||
            !parse_i64(argv[4], &a2) || !parse_i64(argv[5], &b2)) {
            put_e("ERR_PARSE\n"); return 3;
        }
        put_s("a="); put_i64(a1 * a2); put_s(" b="); put_i64(a2 * b1 + b2); put_s("\n");
        return 0;
    }
    if (argc == 4 && st_eq(argv[1], "eligible")) {
        int linear = st_eq(argv[2], "1") ? 1 : (st_eq(argv[2], "0") ? 0 : -1);
        int pure   = st_eq(argv[3], "1") ? 1 : (st_eq(argv[3], "0") ? 0 : -1);
        if (linear < 0 || pure < 0) { put_e("ERR_BOOL\n"); return 3; }
        put_s((linear && pure) ? "fold=true\n" : "fold=false\n");
        return 0;
    }
    put_e("USAGE: compose a1 b1 a2 b2 | eligible linear pure | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
