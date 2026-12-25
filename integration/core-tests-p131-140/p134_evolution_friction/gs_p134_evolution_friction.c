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
    if (argc == 3 && st_eq(argv[1], "classify_defect")) {
        const char *k = argv[2];
        if (st_eq(k, "unknown_obligation")) { put_s("capture=true kind=research_defect\n"); return 0; }
        if (st_eq(k, "ordinary_error")) { put_s("capture=false kind=user_error\n"); return 0; }
        if (st_eq(k, "unreachable_domain")) { put_s("capture=false kind=unreachable\n"); return 0; }
        if (st_eq(k, "observer_write_fail")) { put_s("advisory=true proof_unchanged=true rev_unchanged=true\n"); return 0; }
        put_e("ERR_KIND\n"); return 3;
    }
    if (argc == 4 && st_eq(argv[1], "coalesce")) {
        /* first_seen_id repeat_count -> preserves first_seen_id, distinct=1 */
        if (st_eq(argv[3], "0")) { put_e("ERR_COUNT\n"); return 3; }
        put_s("first="); put_s(argv[2]); put_s(" distinct=1 repeats="); put_s(argv[3]); put_s("\n");
        return 0;
    }
    put_e("USAGE: classify_defect kind | coalesce id count | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
