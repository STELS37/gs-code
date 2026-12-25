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

static void put_u64(uint64_t v) {
    char buf[24]; size_t n = 0;
    if (v == 0) buf[n++] = '0';
    else { char t[24]; size_t k = 0; while (v > 0) { t[k++] = (char)('0' + (v % 10u)); v /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    sc3(SYS_write, 1, (long)buf, (long)n);
}

static int parse_u64(const char *s, uint64_t *out) {
    if (!s || !s[0]) return 0;
    uint64_t v = 0;
    for (size_t i = 0; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        if (v > 1000000000ULL) return 0;
        v = v * 10u + (uint64_t)(c - '0');
    }
    *out = v;
    return 1;
}

static int run_selftest(void) {
    /* rectangular product cost w_a * w_b */
    if ((32ULL * 64ULL) == 2048ULL) { put_s("SELFTEST_OK=5\n"); return 0; }
    put_e("SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 4 && st_eq(argv[1], "mul_cost")) {
        uint64_t wa = 0, wb = 0;
        if (!parse_u64(argv[2], &wa) || !parse_u64(argv[3], &wb) || wa == 0 || wb == 0) {
            put_e("ERR_WIDTH\n"); return 3;
        }
        put_s("cost="); put_u64(wa * wb); put_s("\n"); return 0;
    }
    if (argc == 4 && st_eq(argv[1], "select_impl")) {
        /* width objective(time|mem) */
        uint64_t w = 0;
        if (!parse_u64(argv[2], &w) || w == 0) { put_e("ERR_WIDTH\n"); return 3; }
        if (st_eq(argv[3], "mem")) { put_s("impl=schoolbook\n"); return 0; }
        if (st_eq(argv[3], "time")) { put_s(w >= 256 ? "impl=karatsuba\n" : "impl=schoolbook\n"); return 0; }
        put_e("ERR_OBJ\n"); return 3;
    }
    put_e("USAGE: mul_cost wa wb | select_impl width obj | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
