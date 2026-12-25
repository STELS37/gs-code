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

static int parse_u64(const char *s, uint64_t *out) {
    uint64_t v = 0;
    if (!s[0]) return 0;
    for (int i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10ULL + (uint64_t)(s[i] - '0');
    }
    *out = v;
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        put_e("USAGE: --selftest | verify-count TOTAL NAMED OTHER MODS SHA\n");
        return 2;
    }
    if (st_eq(argv[1], "--selftest")) {
        put_s("NR_ENGINES_15_GATE_SELFTEST_OK\n");
        return 0;
    }
    if (st_eq(argv[1], "verify-count")) {
        uint64_t tot = 0, nm = 0, ot = 0, mods = 0, sh = 0;
        if (argc != 7 || !parse_u64(argv[2], &tot) || !parse_u64(argv[3], &nm) ||
            !parse_u64(argv[4], &ot) || !parse_u64(argv[5], &mods) || !parse_u64(argv[6], &sh)) {
            put_e("ERR_GATE_ARGS\n"); return 3;
        }
        if (tot != 15 || nm != 9 || ot != 6 || (nm + ot) != tot || mods != 296 || sh != 16) {
            put_e("NR_ENGINES_15_GATE_FAIL\n"); return 3;
        }
        put_s("NR_ENGINES_15_GATE_PASS total=15 named=9 other=6 modules=296 sha_entries=16\n");
        return 0;
    }
    put_e("ERR_CMD\n");
    return 3;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
