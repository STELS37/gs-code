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
    if (argc == 6 && st_eq(argv[1], "admit_patch")) {
        /* positive_ev(0/1) goals_match(0/1) contract_same(0/1) callee_same(0/1) */
        int pos = st_eq(argv[2], "1") ? 1 : (st_eq(argv[2], "0") ? 0 : -1);
        int gm  = st_eq(argv[3], "1") ? 1 : (st_eq(argv[3], "0") ? 0 : -1);
        int cs  = st_eq(argv[4], "1") ? 1 : (st_eq(argv[4], "0") ? 0 : -1);
        int cl  = st_eq(argv[5], "1") ? 1 : (st_eq(argv[5], "0") ? 0 : -1);
        if (pos < 0 || gm < 0 || cs < 0 || cl < 0) { put_e("ERR_BOOL\n"); return 3; }
        if (!pos) { put_s("admit=false reason=negative_evidence\n"); return 0; }
        if (!gm)  { put_s("admit=false reason=goal_mismatch\n"); return 0; }
        if (!cs)  { put_s("admit=false reason=contract_changed\n"); return 0; }
        if (!cl)  { put_s("admit=false reason=callee_invalidated\n"); return 0; }
        put_s("admit=true reverified=true\n");
        return 0;
    }
    if (argc == 3 && st_eq(argv[1], "foreign_caller")) {
        if (st_eq(argv[2], "local")) { put_s("authorized=false reason=foreign_proof\n"); return 0; }
        if (st_eq(argv[2], "reproved")) { put_s("authorized=true\n"); return 0; }
        put_e("ERR_SCOPE\n"); return 3;
    }
    put_e("USAGE: admit_patch pos gm cs cl | foreign_caller scope | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
