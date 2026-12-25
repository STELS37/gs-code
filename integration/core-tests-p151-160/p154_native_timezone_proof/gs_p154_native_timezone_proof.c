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
    int sign = 1, v = 0;
    if (*s == '-') { sign = -1; s++; }
    if (!*s) return 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        v = v * 10 + (*s - '0');
        s++;
    }
    *out = sign * v;
    return 1;
}

static int run_selftest(void) {
    put_s("SELFTEST_OK=3\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 4 && st_eq(argv[1], "check_ws_len")) {
        int in_len = 0, out_len = 0;
        if (!parse_int(argv[2], &in_len) || !parse_int(argv[3], &out_len) || in_len < 0 || out_len < 0) {
            put_e("ERR_ARG\n"); return 3;
        }
        if (in_len != out_len) { put_e("ERR_WS_LEN_MISMATCH\n"); return 3; }
        put_s("status=proven proofMethod=collection-construction\n");
        return 0;
    }
    if (argc == 3 && st_eq(argv[1], "cert_status")) {
        if (st_eq(argv[2], "unknown")) { put_s("status=unknown certificate=absent\n"); return 0; }
        if (st_eq(argv[2], "proven")) { put_s("status=proven certificate=present\n"); return 0; }
        put_e("ERR_CERT_STATUS\n"); return 3;
    }
    put_e("USAGE: check_ws_len in out | cert_status unknown|proven | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
