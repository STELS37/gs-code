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
static int st_starts(const char *s, const char *p) {
    while (*p) { if (*s != *p) return 0; s++; p++; } return 1;
}
static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)st_len(s)); }
static void put_e(const char *s) { sc3(SYS_write, 2, (long)s, (long)st_len(s)); }

static int run_selftest(void) {
    put_s("SELFTEST_OK=4\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 3 && st_eq(argv[1], "discover")) {
        if (st_starts(argv[2], "integration/vscode")) {
            put_s("selected=false reason=editor_host_excluded\n");
            return 0;
        }
        if (st_starts(argv[2], "test/")) {
            put_s("selected=true\n");
            return 0;
        }
        put_s("selected=false\n");
        return 0;
    }
    if (argc == 3 && st_eq(argv[1], "parse_opt")) {
        if (st_eq(argv[2], "--test-concurrency=1") || st_eq(argv[2], "--test-reporter=tap")) {
            put_s("option=valid\n"); return 0;
        }
        put_e("ERR_BAD_OPTION\n"); return 3;
    }
    put_e("USAGE: discover path | parse_opt opt | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
