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

static int payout_net(int64_t amount, int64_t fee, int64_t ceiling, int64_t *out) {
    if (amount < 0 || amount > 100000000LL || fee < 0 || fee > 10000000LL ||
        ceiling < 0 || ceiling > 10000000LL || amount < fee || amount > fee + ceiling) {
        return 3;
    }
    int64_t net = amount - fee;
    if (net < 0) net = 0;
    if (net > ceiling) net = ceiling;
    *out = net;
    return 0;
}

static int risk_delta(int64_t a, int64_t b, int64_t *out) {
    if (a < 0 || a > 1000000LL || b < 0 || b > 1000000LL) return 3;
    *out = a >= b ? (a - b) : (b - a);
    return 0;
}

static int transfer_allowed(int64_t amount, int64_t balance, int is_kyc, int *out) {
    if (amount < 0 || amount > 100000000LL || balance < 0 || balance > 100000000LL) return 3;
    if (!is_kyc) *out = (amount <= 10000LL && amount <= balance) ? 1 : 0;
    else *out = (amount <= balance) ? 1 : 0;
    return 0;
}

static int run_selftest(void) {
    int64_t v = 0; int b = 0, p = 0;
    if (payout_net(12000, 2000, 10000, &v) == 0 && v == 10000) p++;
    if (payout_net(5000, 1000, 12000, &v) == 0 && v == 4000) p++;
    if (payout_net(100, 500, 1000, &v) == 3) p++;
    if (risk_delta(900, 250, &v) == 0 && v == 650) p++;
    if (risk_delta(250, 900, &v) == 0 && v == 650) p++;
    if (risk_delta(-1, 100, &v) == 3) p++;
    if (transfer_allowed(5000, 10000, 0, &b) == 0 && b == 1) p++;
    if (transfer_allowed(50000, 100000, 0, &b) == 0 && b == 0) p++;
    if (transfer_allowed(50000, 100000, 1, &b) == 0 && b == 1) p++;
    if (transfer_allowed(200000, 100000, 1, &b) == 0 && b == 0) p++;
    if (transfer_allowed(-1, 10000, 1, &b) == 3) p++;
    if (p != 11) { put_e("SELFTEST_FAIL\n"); return 1; }
    put_s("SELFTEST_OK=11\n");
    return 0;
}

int main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc >= 2 && st_eq(argv[1], "payout_net") && (argc == 5 || argc == 6)) {
        int64_t a, f, c, out = 0;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &f) || !parse_i64(argv[4], &c)) {
            put_e("ERR_PARSE\n"); return 3;
        }
        int fallback = (argc == 6 && st_eq(argv[5], "fallback"));
        if (payout_net(a, f, c, &out) != 0) {
            if (fallback) { put_i64(a - f - 1); put_s("\n"); return 0; }
            put_e("ERR_DOMAIN_VIOLATION\n"); return 3;
        }
        put_i64(out); put_s("\n"); return 0;
    }
    if (argc == 4 && st_eq(argv[1], "risk_delta")) {
        int64_t a, b, out = 0;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b)) { put_e("ERR_PARSE\n"); return 3; }
        if (risk_delta(a, b, &out) != 0) { put_e("ERR_DOMAIN_VIOLATION\n"); return 3; }
        put_i64(out); put_s("\n"); return 0;
    }
    if (argc == 5 && st_eq(argv[1], "transfer_allowed")) {
        int64_t a, bal; int out = 0;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &bal)) { put_e("ERR_PARSE\n"); return 3; }
        int kyc = st_eq(argv[4], "true") ? 1 : (st_eq(argv[4], "false") ? 0 : -1);
        if (kyc < 0) { put_e("ERR_BOOL\n"); return 3; }
        if (transfer_allowed(a, bal, kyc, &out) != 0) { put_e("ERR_DOMAIN_VIOLATION\n"); return 3; }
        put_s(out ? "true\n" : "false\n"); return 0;
    }
    put_e("USAGE: payout_net a f c [fallback] | risk_delta a b | transfer_allowed a bal kyc\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
