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
    char buf[32];
    int i = 0;
    uint64_t u;
    if (v < 0) { put_s("-"); u = (uint64_t)(-(v + 1)) + 1ULL; } else { u = (uint64_t)v; }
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

static int64_t clamp_fee_bps(int64_t bps) {
    if (bps < 0) return 0;
    if (bps > 500) return 500;
    return bps;
}

static int64_t escrow_fee_scaled(int64_t amount, int64_t fee_bps) {
    return amount * clamp_fee_bps(fee_bps);
}

static int64_t escrow_net_scaled(int64_t amount, int64_t fee_bps) {
    return amount * 10000LL - escrow_fee_scaled(amount, fee_bps);
}

static int can_lock_escrow(int64_t available, int64_t amount, int frozen) {
    return (!frozen && amount > 0 && amount <= available) ? 1 : 0;
}

static int fill_within_slippage(int64_t quoted, int64_t exec_p, int64_t max_bps) {
    if (quoted <= 0 || exec_p < 0 || max_bps < 0) return 0;
    int64_t diff = exec_p >= quoted ? (exec_p - quoted) : (quoted - exec_p);
    return (diff * 10000LL <= quoted * max_bps) ? 1 : 0;
}

static int64_t bounded_fill_amount(int64_t requested, int64_t liquidity) {
    if (requested <= 0 || liquidity <= 0) return 0;
    return requested < liquidity ? requested : liquidity;
}

static int valid_message_len(const char *body, int64_t max_len) {
    int64_t n = (int64_t)st_len(body);
    return (n > 0 && n <= max_len) ? 1 : 0;
}

static int run_selftest(void) {
    int p = 0;
    if (valid_message_len("hello greenchat", 100) == 1) p++;
    if (valid_message_len("", 100) == 0) p++;
    if (clamp_fee_bps(900) == 500) p++;
    int64_t fee = escrow_fee_scaled(100000, 150);
    int64_t net = escrow_net_scaled(100000, 150);
    if (fee == 15000000LL && net == 985000000LL && fee + net == 100000LL * 10000LL) p++;
    if (can_lock_escrow(50000, 25000, 0) == 1) p++;
    if (can_lock_escrow(50000, 25000, 1) == 0) p++;
    if (fill_within_slippage(10000, 10050, 50) == 1) p++;
    if (fill_within_slippage(10000, 10051, 50) == 0) p++;
    if (bounded_fill_amount(500, 300) == 300) p++;
    if (p != 9) { put_e("SELFTEST_FAIL\n"); return 1; }
    put_s("SELFTEST_OK=9\n");
    return 0;
}

int main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc < 2) { put_e("USAGE: <cmd> ...\n"); return 2; }
    const char *cmd = argv[1];
    int64_t a, b, c;
    if (st_eq(cmd, "valid_message_len") && argc == 4) {
        if (!parse_i64(argv[3], &b) || b < 0) { put_e("ERR_DOMAIN\n"); return 3; }
        put_s(valid_message_len(argv[2], b) ? "true\n" : "false\n"); return 0;
    }
    if (st_eq(cmd, "clamp_fee_bps") && argc == 3) {
        if (!parse_i64(argv[2], &a)) { put_e("ERR_DOMAIN\n"); return 3; }
        put_i64(clamp_fee_bps(a)); put_s("\n"); return 0;
    }
    if (st_eq(cmd, "escrow_fee_scaled") && argc == 4) {
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b) || a < 0) { put_e("ERR_DOMAIN\n"); return 3; }
        put_i64(escrow_fee_scaled(a, b)); put_s("\n"); return 0;
    }
    if (st_eq(cmd, "escrow_net_scaled") && argc == 4) {
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b) || a < 0) { put_e("ERR_DOMAIN\n"); return 3; }
        put_i64(escrow_net_scaled(a, b)); put_s("\n"); return 0;
    }
    if (st_eq(cmd, "can_lock_escrow") && argc == 5) {
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b) || a < 0) { put_e("ERR_DOMAIN\n"); return 3; }
        int fr = st_eq(argv[4], "true") ? 1 : (st_eq(argv[4], "false") ? 0 : -1);
        if (fr < 0) { put_e("ERR_BOOL\n"); return 3; }
        put_s(can_lock_escrow(a, b, fr) ? "true\n" : "false\n"); return 0;
    }
    if (st_eq(cmd, "fill_within_slippage") && argc == 5) {
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b) || !parse_i64(argv[4], &c) || a <= 0) { put_e("ERR_DOMAIN\n"); return 3; }
        put_s(fill_within_slippage(a, b, c) ? "true\n" : "false\n"); return 0;
    }
    if (st_eq(cmd, "bounded_fill_amount") && argc == 4) {
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b)) { put_e("ERR_DOMAIN\n"); return 3; }
        put_i64(bounded_fill_amount(a, b)); put_s("\n"); return 0;
    }
    put_e("ERR_CMD\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
