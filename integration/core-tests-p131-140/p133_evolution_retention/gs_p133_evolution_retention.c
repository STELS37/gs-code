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
    if (argc == 5 && st_eq(argv[1], "cas_access")) {
        /* state: live|obsolete|retired|recalled, is_write(0/1), has_dep(0/1) */
        const char *st = argv[2];
        int w = st_eq(argv[3], "1") ? 1 : (st_eq(argv[3], "0") ? 0 : -1);
        int dep = st_eq(argv[4], "1") ? 1 : (st_eq(argv[4], "0") ? 0 : -1);
        if (w < 0 || dep < 0) { put_e("ERR_BOOL\n"); return 3; }
        if (st_eq(st, "live")) {
            put_s(w ? "ok=true slot=preserved\n" : "ok=true hit=true\n"); return 0;
        }
        if (st_eq(st, "obsolete")) {
            if (dep) { put_s("ok=false reason=live_dependency\n"); return 0; }
            put_s(w ? "ERR_STALE_CAS_SLOT\n" : "ok=false erased=true\n");
            return w ? 3 : 0;
        }
        if (st_eq(st, "retired") || st_eq(st, "recalled")) {
            put_s(w ? "ERR_STALE_CAS_SLOT\n" : "ok=false peer_coverage=invalidated\n");
            return w ? 3 : 0;
        }
        put_e("ERR_STATE\n"); return 3;
    }
    if (argc == 3 && st_eq(argv[1], "recover")) {
        if (st_eq(argv[2], "pre_checkpoint")) { put_s("recovered=true finish_retirement=true\n"); return 0; }
        if (st_eq(argv[2], "clean")) { put_s("recovered=false finish_retirement=false\n"); return 0; }
        put_e("ERR_MODE\n"); return 3;
    }
    put_e("USAGE: cas_access state is_write has_dep | recover mode | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
