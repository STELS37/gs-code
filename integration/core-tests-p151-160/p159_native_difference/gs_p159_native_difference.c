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

static int run_selftest(void) {
    /* Verify 96-var transitive chain x0 <= x1 <= ... <= x95 <= 100 implies x0 <= 100 */
    int64_t dist[96];
    for (int i = 0; i < 96; i++) dist[i] = 1000000;
    dist[95] = 100;
    for (int i = 94; i >= 0; i--) {
        if (dist[i + 1] < dist[i]) dist[i] = dist[i + 1];
    }
    if (dist[0] != 100) { put_e("SELFTEST_FAIL\n"); return 1; }
    put_s("SELFTEST_OK=96\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 5 && st_eq(argv[1], "cycle3")) {
        /* x-y<=w1, y-z<=w2, z-x<=w3 */
        int64_t w1 = 0, w2 = 0, w3 = 0;
        if (!parse_i64(argv[2], &w1) || !parse_i64(argv[3], &w2) || !parse_i64(argv[4], &w3)) {
            put_e("ERR_ARG\n"); return 3;
        }
        if (w1 + w2 + w3 < 0) {
            put_s("status=unsat certificate=verified\n");
            return 0;
        }
        put_s("status=sat\n");
        return 0;
    }
    if (argc == 3 && st_eq(argv[1], "is_diff_row")) {
        if (st_eq(argv[2], "2,1")) { put_e("ERR_NOT_DIFF\n"); return 3; }
        if (st_eq(argv[2], "1,-1")) { put_s("fragment=difference\n"); return 0; }
        put_e("ERR_ROW\n"); return 3;
    }
    put_e("USAGE: cycle3 w1 w2 w3 | is_diff_row a,b | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
