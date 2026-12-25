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

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int64_t sign = 1, v = 0;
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

static void put_i64(int64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) { put_s("0"); return; }
    uint64_t u = v < 0 ? (uint64_t)(-v) : (uint64_t)v;
    if (v < 0) put_s("-");
    while (u > 0) { buf[i++] = (char)('0' + (u % 10)); u /= 10; }
    while (i > 0) sc3(SYS_write, 1, (long)&buf[--i], 1);
}

static int64_t fused_shared(int64_t base_c, int64_t sep, int64_t f_raw) {
    int64_t factor = (f_raw >= 0 && f_raw <= 32000) ? f_raw : 10000;
    int64_t eligible = base_c - sep;
    return base_c + (eligible * (factor - 10000) + 5000) / 10000;
}

static int64_t fused_direct_reuse(int64_t r0, int64_t sep, int64_t f_raw) {
    int64_t base_c = r0 + 1;
    int64_t factor = (f_raw >= 10000 && f_raw <= 32000) ? f_raw : 10000;
    int64_t eligible = base_c - sep;
    return (eligible * (factor - 10000) + 5000) / 10000 + eligible + base_c;
}

static int run_selftest(void) {
    if (fused_shared(100000, 20000, 14500) != 136000 ||
        fused_shared(2000000000LL, 0, 14500) != 2900000000LL ||
        fused_direct_reuse(100000, 20000, 14500) != 216002) {
        put_e("SELFTEST_FAIL\n"); return 1;
    }
    put_s("SELFTEST_OK=4\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 5 && st_eq(argv[1], "shared")) {
        int64_t a = 0, b = 0, c = 0;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b) || !parse_i64(argv[4], &c)) {
            put_e("ERR_ARG\n"); return 3;
        }
        put_i64(fused_shared(a, b, c)); put_s("\n"); return 0;
    }
    if (argc == 5 && st_eq(argv[1], "direct")) {
        int64_t a = 0, b = 0, c = 0;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b) || !parse_i64(argv[4], &c)) {
            put_e("ERR_ARG\n"); return 3;
        }
        put_i64(fused_direct_reuse(a, b, c)); put_s("\n"); return 0;
    }
    put_e("USAGE: shared a b c | direct a b c | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
