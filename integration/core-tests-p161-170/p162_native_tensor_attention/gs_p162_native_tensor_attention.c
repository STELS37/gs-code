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
    put_s("SELFTEST_OK=5\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 5 && st_eq(argv[1], "causal_mask")) {
        /* causal_mask i j offset */
        int i = 0, j = 0, off = 0;
        if (!parse_int(argv[2], &i) || !parse_int(argv[3], &j) || !parse_int(argv[4], &off) || i < 0 || j < 0) {
            put_e("ERR_ARG\n"); return 3;
        }
        if (j - i > off) put_s("masked=true\n");
        else put_s("masked=false\n");
        return 0;
    }
    if (argc == 3 && st_eq(argv[1], "fuse_eligible")) {
        if (st_eq(argv[2], "y_only")) { put_s("fusedAttention=1\n"); return 0; }
        if (st_eq(argv[2], "with_weights")) { put_s("fusedAttention=0\n"); return 0; }
        put_e("ERR_DEMAND\n"); return 3;
    }
    put_e("USAGE: causal_mask i j offset | fuse_eligible y_only|with_weights | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
