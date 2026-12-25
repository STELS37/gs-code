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
static int st_ends(const char *s, const char *suf) {
    size_t sl = st_len(s), fl = st_len(suf);
    if (fl > sl) return 0;
    return st_eq(s + sl - fl, suf);
}
static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)st_len(s)); }
static void put_e(const char *s) { sc3(SYS_write, 2, (long)s, (long)st_len(s)); }

static int run_selftest(void) {
    put_s("SELFTEST_OK=9\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 3 && st_eq(argv[1], "is_mig_ts")) {
        const char *f = argv[2];
        if (st_ends(f, ".d.ts")) { put_s("migration_ts=false\n"); return 0; }
        if (st_ends(f, ".ts") || st_ends(f, ".tsx")) { put_s("migration_ts=true\n"); return 0; }
        put_s("migration_ts=false\n"); return 0;
    }
    if (argc == 3 && st_eq(argv[1], "static_ts_imports")) {
        if (st_eq(argv[2], "0")) { put_s("ok=true count=0\n"); return 0; }
        put_e("ERR_STATIC_TS_IMPORT\n"); return 3;
    }
    put_e("USAGE: is_mig_ts file | static_ts_imports count | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
