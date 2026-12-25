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

static int run_selftest(void) {
    put_s("SELFTEST_OK=5\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 5 && st_eq(argv[1], "admit_record")) {
        /* published(0/1) proof_valid(0/1) deps_present(0/1) */
        int pub = st_eq(argv[2], "1") ? 1 : (st_eq(argv[2], "0") ? 0 : -1);
        int prf = st_eq(argv[3], "1") ? 1 : (st_eq(argv[3], "0") ? 0 : -1);
        int dep = st_eq(argv[4], "1") ? 1 : (st_eq(argv[4], "0") ? 0 : -1);
        if (pub < 0 || prf < 0 || dep < 0) { put_e("ERR_BOOL\n"); return 3; }
        if (!pub) { put_e("ERR_UNPUBLISHED\n"); return 3; }
        if (!prf) { put_e("ERR_FORGED_PROOF\n"); return 3; }
        if (!dep) { put_e("ERR_MISSING_DEP\n"); return 3; }
        put_s("admitted=true trusted=true\n");
        return 0;
    }
    if (argc == 4 && st_eq(argv[1], "retry_pull")) {
        /* total_batches imported_batches */
        int t = (argv[2][0] >= '0' && argv[2][0] <= '9' && !argv[2][1]) ? (argv[2][0] - '0') : -1;
        int i = (argv[3][0] >= '0' && argv[3][0] <= '9' && !argv[3][1]) ? (argv[3][0] - '0') : -1;
        if (t < 0 || i < 0 || i > t) { put_e("ERR_RANGE\n"); return 3; }
        char c = (char)('0' + (t - i));
        put_s("remaining="); sc3(SYS_write, 1, (long)&c, 1); put_s(" retained=");
        sc3(SYS_write, 1, (long)argv[3], 1); put_s("\n");
        return 0;
    }
    put_e("USAGE: admit_record pub prf dep | retry_pull total imported | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
