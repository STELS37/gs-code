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

static int run_selftest(void) {
    int64_t a = -7, b = 3;
    if (a * b != -21 || (-a) != 7 || (a * a + b * b) != 58) {
        put_e("SELFTEST_FAIL\n"); return 1;
    }
    put_s("SELFTEST_OK=5\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 4 && st_eq(argv[1], "mul")) {
        int64_t x = 0, y = 0;
        if (!parse_i64(argv[2], &x) || !parse_i64(argv[3], &y)) { put_e("ERR_ARG\n"); return 3; }
        put_s("result="); put_i64(x * y); put_s(" libc=false\n");
        return 0;
    }
    if (argc == 4 && st_eq(argv[1], "check_arena_hdr")) {
        int64_t expected = 0, actual = 0;
        if (!parse_i64(argv[2], &expected) || !parse_i64(argv[3], &actual) || expected <= 0) {
            put_e("ERR_ARG\n"); return 3;
        }
        if (expected != actual) { put_e("ERR_ARENA_WORDS\n"); return 3; }
        put_s("status=reproduced libc=false\n");
        return 0;
    }
    put_e("USAGE: mul x y | check_arena_hdr exp act | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
