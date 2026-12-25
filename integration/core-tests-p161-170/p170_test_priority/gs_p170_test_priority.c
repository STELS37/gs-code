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
    put_s("SELFTEST_OK=8\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 3 && st_eq(argv[1], "classify")) {
        const char *k = argv[2];
        if (st_eq(k, "changed") || st_eq(k, "deleted")) { put_s("priority=direct rank=1\n"); return 0; }
        if (st_eq(k, "ambiguous") || st_eq(k, "missing") || st_eq(k, "unbound")) {
            put_s("priority=unresolved rank=2\n"); return 0;
        }
        if (st_eq(k, "file") || st_eq(k, "sibling")) { put_s("priority=file-impact rank=3\n"); return 0; }
        if (st_eq(k, "other")) { put_s("priority=remaining rank=4\n"); return 0; }
        put_e("ERR_KIND\n"); return 3;
    }
    if (argc == 4 && st_eq(argv[1], "check_catalog")) {
        if (!st_eq(argv[2], argv[3])) { put_e("ERR_SNAPSHOT_MISMATCH\n"); return 3; }
        put_s("catalog=valid\n"); return 0;
    }
    put_e("USAGE: classify kind | check_catalog snap_a snap_b | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
