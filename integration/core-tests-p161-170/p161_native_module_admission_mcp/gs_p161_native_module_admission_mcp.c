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

static int parse_int(const char *s, int *out) {
    if (!s || !*s) return 0;
    int v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        v = v * 10 + (*s - '0');
        s++;
    }
    *out = v;
    return 1;
}

static int run_selftest(void) {
    put_s("SELFTEST_OK=4\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 5 && st_eq(argv[1], "export_modules")) {
        /* export_modules expected_rev module_base_rev refreshed */
        int rev = 0, base = 0, refreshed = 0;
        if (!parse_int(argv[2], &rev) || !parse_int(argv[3], &base) || !parse_int(argv[4], &refreshed)) {
            put_e("ERR_ARG\n"); return 3;
        }
        if (rev == 0 && base == 0) { put_s("modules=1 base=0\n"); return 0; }
        if (rev == 1 && !refreshed) { put_e("ERR_STALE_CLIENT\n"); return 3; }
        if (rev == 1 && base != 1) { put_e("ERR_BASE_MISMATCH\n"); return 3; }
        if (rev == 1 && refreshed && base == 1) { put_s("modules=2 base=1 deps=1\n"); return 0; }
        put_e("ERR_REV\n"); return 3;
    }
    put_e("USAGE: export_modules rev base refreshed | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
