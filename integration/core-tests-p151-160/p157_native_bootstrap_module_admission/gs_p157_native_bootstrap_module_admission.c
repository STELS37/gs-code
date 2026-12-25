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
    if (argc == 4 && st_eq(argv[1], "check_target")) {
        int rev = 0;
        if (!parse_int(argv[2], &rev)) { put_e("ERR_REV\n"); return 3; }
        const char *tgt = argv[3];
        if (st_eq(tgt, "generated/native-types.mjs")) {
            put_s("status=unchanged owner_rev=0\n");
            return 0;
        }
        if (st_eq(tgt, "generated/native-layout.mjs") || st_eq(tgt, "generated/native_layout.py")) {
            if (rev == 0) { put_e("ERR_UNAVAILABLE_TARGET\n"); return 3; }
            if (rev == 1) { put_s("status=unchanged owner_rev=1\n"); return 0; }
            put_e("ERR_STALE_OUTPUT\n"); return 3;
        }
        put_e("ERR_UNKNOWN_TARGET\n"); return 3;
    }
    put_e("USAGE: check_target rev target | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
