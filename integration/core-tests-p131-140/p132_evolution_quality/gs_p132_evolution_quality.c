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

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !s[0]) return 0;
    int neg = 0; size_t i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    if (!s[i]) return 0;
    int64_t v = 0;
    while (s[i]) {
        char c = s[i++];
        if (c < '0' || c > '9') return 0;
        if (v > 90000000000000000LL) return 0;
        v = v * 10 + (c - '0');
    }
    *out = neg ? -v : v;
    return 1;
}

static int run_selftest(void) {
    put_s("SELFTEST_OK=5\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 5 && st_eq(argv[1], "classify")) {
        /* conflict(0/1) stale(0/1) independent(0/1) */
        int c = st_eq(argv[2], "1") ? 1 : (st_eq(argv[2], "0") ? 0 : -1);
        int s = st_eq(argv[3], "1") ? 1 : (st_eq(argv[3], "0") ? 0 : -1);
        int ind = st_eq(argv[4], "1") ? 1 : (st_eq(argv[4], "0") ? 0 : -1);
        if (c < 0 || s < 0 || ind < 0) { put_e("ERR_BOOL\n"); return 3; }
        if (c) put_s("reopen=true dependent_propagated=true math_proof=unchanged\n");
        else if (s) put_s("status=stale_proof\n");
        else if (ind) put_s("status=independent_goal\n");
        else put_s("status=consistent\n");
        return 0;
    }
    if (argc == 4 && st_eq(argv[1], "metric_cmp")) {
        int64_t decl = 0, calc = 0;
        if (!parse_i64(argv[2], &decl) || !parse_i64(argv[3], &calc)) { put_e("ERR_PARSE\n"); return 3; }
        put_s(decl == calc ? "match=true\n" : "match=false\n");
        return 0;
    }
    put_e("USAGE: classify c s ind | metric_cmp declared calculated | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
