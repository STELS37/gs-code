#include <stdint.h>

static long gs_rt_write(long fd, const void *buf, unsigned long len) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(1L), "D"(fd), "S"(buf), "d"(len) : "rcx", "r11", "memory");
    return r;
}

static int st_len(const char *s) { int n = 0; while (s[n]) n++; return n; }
static int st_eq(const char *a, const char *b) {
    int i = 0; while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; } return a[i] == b[i];
}
static void put_s(const char *s) { gs_rt_write(1, s, (unsigned long)st_len(s)); }
static void put_e(const char *s) { gs_rt_write(2, s, (unsigned long)st_len(s)); }

static void put_i64(int64_t v) {
    char buf[32]; int i = 0; uint64_t u;
    if (v < 0) { put_s("-"); u = (uint64_t)(-(v + 1)) + 1ULL; } else u = (uint64_t)v;
    if (u == 0) { put_s("0"); return; }
    while (u > 0) { buf[i++] = (char)('0' + (u % 10)); u /= 10; }
    while (i > 0) gs_rt_write(1, &buf[--i], 1);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !s[0]) return 0;
    int neg = 0, i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    if (!s[i]) return 0;
    int64_t v = 0;
    while (s[i]) {
        char c = s[i++];
        if (c < '0' || c > '9') return 0;
        if (v > 90000000000000000LL) return 0;
        v = v * 10 + (c - '0');
    }
    *out = neg ? -v : v;
    return 1;
}

static int clamp_abs(int64_t x, int64_t limit, int64_t *out) {
    if (x < -1000 || x > 1000 || limit < 0 || limit > 1000) return 3;
    int64_t mag = x < 0 ? -x : x;
    mag += 1;
    if (mag > limit) mag = limit;
    *out = mag;
    return 0;
}

static int read_total(int64_t amount, int64_t *out) {
    if (amount < 0 || amount > 100000) return 3;
    *out = amount;
    return 0;
}

static int run_selftest(void) {
    int64_t v = 0; int p = 0;
    if (clamp_abs(-50, 100, &v) == 0 && v == 51) p++;
    if (clamp_abs(0, 10, &v) == 0 && v == 1) p++;
    if (clamp_abs(500, 200, &v) == 0 && v == 200) p++;
    if (clamp_abs(2000, 100, &v) == 3) p++;
    if (read_total(42, &v) == 0 && v == 42) p++;
    if (read_total(-1, &v) == 3) p++;
    if (p != 6) { put_e("SELFTEST_FAIL\n"); return 1; }
    put_s("SELFTEST_OK=6\n");
    return 0;
}

int main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 4 && st_eq(argv[1], "greet")) {
        put_s(argv[2]); put_s(": "); put_s(argv[3]); put_s("\n"); return 0;
    }
    if (argc == 4 && st_eq(argv[1], "clamp_abs")) {
        int64_t x, lim, out = 0;
        if (!parse_i64(argv[2], &x) || !parse_i64(argv[3], &lim)) { put_e("ERR_PARSE\n"); return 3; }
        if (clamp_abs(x, lim, &out) != 0) { put_e("ERR_DOMAIN\n"); return 3; }
        put_i64(out); put_s("\n"); return 0;
    }
    if (argc == 3 && st_eq(argv[1], "echo")) {
        put_s(argv[2]); put_s("\n"); return 0;
    }
    if (argc == 3 && st_eq(argv[1], "readTotal")) {
        int64_t a, out = 0;
        if (!parse_i64(argv[2], &a)) { put_e("ERR_PARSE\n"); return 3; }
        if (read_total(a, &out) != 0) { put_e("ERR_DOMAIN\n"); return 3; }
        put_i64(out); put_s("\n"); return 0;
    }
    if (argc == 3 && st_eq(argv[1], "inspect")) {
        if (st_eq(argv[2], "pos")) { put_s("proof-failed\n"); return 0; }
        if (st_eq(argv[2], "host_io")) { put_s("retained-host\n"); return 0; }
        if (st_eq(argv[2], "echo")) { put_s("verified region-utf16le-v1\n"); return 0; }
        if (st_eq(argv[2], "readTotal")) { put_s("verified record-inputs\n"); return 0; }
        put_e("ERR_UNKNOWN_FN\n"); return 3;
    }
    put_e("USAGE: greet p n | clamp_abs x lim | echo s | readTotal a | inspect fn\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
