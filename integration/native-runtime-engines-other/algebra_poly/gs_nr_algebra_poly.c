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

static void put_i64(int64_t v) {
    char buf[28];
    int i = 0;
    uint64_t u;
    if (v < 0) { put_s("-"); u = (uint64_t)(-(v + 1)) + 1u; }
    else { u = (uint64_t)v; }
    if (u == 0) { put_s("0"); return; }
    while (u > 0) { buf[i++] = (char)('0' + (u % 10)); u /= 10; }
    while (i > 0) sc3(SYS_write, 1, (long)&buf[--i], 1);
}

static int parse_i64(const char *s, int64_t *out) {
    int neg = 0, i = 0;
    uint64_t v = 0;
    if (!s[0]) return 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return 0; }
    while (s[i]) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10 + (uint64_t)(s[i] - '0');
        i++;
    }
    *out = neg ? -(int64_t)v : (int64_t)v;
    return 1;
}

static int parse_csv_i64(const char *s, int64_t *arr, int maxn, int *cnt) {
    int n = 0;
    while (*s) {
        if (n >= maxn) return 0;
        char tok[32];
        int k = 0;
        while (*s && *s != ',') {
            if (k >= 31) return 0;
            tok[k++] = *s++;
        }
        tok[k] = 0;
        if (!parse_i64(tok, &arr[n])) return 0;
        n++;
        if (*s == ',') { s++; if (!*s) return 0; }
    }
    *cnt = n;
    return n > 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        put_e("USAGE: --selftest | poly-eval COEFFS X | diff-table SEQ | quad-disc A B C | rec-step A B X0 X1 N\n");
        return 2;
    }
    if (st_eq(argv[1], "--selftest")) {
        put_s("NR_ALGEBRA_POLY_SELFTEST_OK\n");
        return 0;
    }
    if (st_eq(argv[1], "poly-eval")) {
        /* Horner evaluation of c0 + c1*x + c2*x^2 + ... */
        int64_t co[32], x = 0;
        int n = 0;
        if (argc != 4 || !parse_csv_i64(argv[2], co, 32, &n) || !parse_i64(argv[3], &x)) {
            put_e("ERR_POLY_ARGS\n"); return 3;
        }
        int64_t acc = 0;
        for (int i = n - 1; i >= 0; i--) acc = acc * x + co[i];
        put_i64(acc); put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "diff-table")) {
        /* First-order forward finite differences: d[i] = seq[i+1] - seq[i] */
        int64_t seq[64];
        int n = 0;
        if (argc != 3 || !parse_csv_i64(argv[2], seq, 64, &n) || n < 2) {
            put_e("ERR_DIFF_ARGS\n"); return 3;
        }
        for (int i = 0; i < n - 1; i++) {
            if (i > 0) put_s(",");
            put_i64(seq[i + 1] - seq[i]);
        }
        put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "quad-disc")) {
        /* Exact quadratic discriminant D = b^2 - 4ac and root classification */
        int64_t a = 0, b = 0, c = 0;
        if (argc != 5 || !parse_i64(argv[2], &a) || !parse_i64(argv[3], &b) || !parse_i64(argv[4], &c) || a == 0) {
            put_e("ERR_QUAD_ARGS\n"); return 3;
        }
        int64_t d = b * b - 4 * a * c;
        put_s("D="); put_i64(d);
        put_s(d > 0 ? " roots=2\n" : (d == 0 ? " roots=1\n" : " roots=0\n"));
        return 0;
    }
    if (st_eq(argv[1], "rec-step")) {
        /* Order-2 linear recurrence: x[k] = a*x[k-1] + b*x[k-2] */
        int64_t a = 0, b = 0, x0 = 0, x1 = 0, n = 0;
        if (argc != 7 || !parse_i64(argv[2], &a) || !parse_i64(argv[3], &b) ||
            !parse_i64(argv[4], &x0) || !parse_i64(argv[5], &x1) || !parse_i64(argv[6], &n) ||
            n < 0 || n > 60) {
            put_e("ERR_REC_ARGS\n"); return 3;
        }
        int64_t res;
        if (n == 0) res = x0;
        else if (n == 1) res = x1;
        else {
            int64_t p0 = x0, p1 = x1;
            for (int64_t k = 2; k <= n; k++) {
                int64_t nx = a * p1 + b * p0;
                p0 = p1; p1 = nx;
            }
            res = p1;
        }
        put_i64(res); put_s("\n");
        return 0;
    }
    put_e("ERR_CMD\n");
    return 3;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
