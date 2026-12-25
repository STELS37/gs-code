/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-wallet-settlement.mjs
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_exit_g 231

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t my_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int my_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }
static void write_i64(int fd, int64_t v) {
    char buf[32]; size_t n = 0; uint64_t u;
    if (v < 0) { buf[n++] = '-'; u = (uint64_t)(-(v + 1)) + 1u; } else u = (uint64_t)v;
    if (u == 0) buf[n++] = '0';
    else { char t[32]; size_t k = 0; while (u > 0) { t[k++] = (char)('0' + (u % 10u)); u /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    sc3(SYS_write, fd, (long)buf, (long)n);
}
static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0; if (*s == '-') { neg = 1; s++; } if (!*s) return 0;
    uint64_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (9223372036854775807ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d; s++;
    }
    *out = neg ? ((v == 9223372036854775808ULL) ? (-9223372036854775807LL - 1LL) : -(int64_t)v) : (int64_t)v;
    return 1;
}

static int calc_payout(int64_t amount, int64_t min_fee, int64_t max_res,
                       int64_t *net_o, int64_t *fee_o, int64_t *res_o) {
    if (amount < 0 || min_fee < 0 || max_res < 0) return 0;
    if (amount < min_fee) return 0;
    int64_t rem = amount - min_fee;
    if (rem > max_res + 1000000LL) return 0;
    int64_t net = rem < 1000000LL ? rem : 1000000LL;
    int64_t reserve = rem - net;
    if (reserve > max_res) return 0;
    *net_o = net; *fee_o = min_fee; *res_o = reserve;
    return 1;
}

static int calc_escrow(int64_t total, int64_t min_seller, int64_t max_fee,
                       int64_t *seller_o, int64_t *refund_o, int64_t *fee_o) {
    if (total < 0 || min_seller < 0 || max_fee < 0) return 0;
    if (total < min_seller) return 0;
    int64_t rem = total - min_seller;
    if (rem > max_fee + 5000000LL) return 0;
    int64_t refund = rem < 5000000LL ? rem : 5000000LL;
    int64_t fee = rem - refund;
    if (fee > max_fee) return 0;
    *seller_o = min_seller; *refund_o = refund; *fee_o = fee;
    return 1;
}

static int calc_tier(int64_t vip, int64_t requested, int64_t *instant_o, int64_t *queued_o) {
    if ((vip != 0 && vip != 1) || requested < 0) return 0;
    int64_t cap_i = vip ? 5000000LL : 500000LL;
    int64_t cap_q = vip ? 1000000LL : 4500000LL;
    if (requested > cap_i + cap_q) return 0;
    int64_t inst = requested < cap_i ? requested : cap_i;
    int64_t queued = requested - inst;
    *instant_o = inst; *queued_o = queued;
    return 1;
}

static int run_selftest(void) {
    int ok = 0;
    int64_t a, b, c;
    if (calc_payout(1500000, 200000, 500000, &a, &b, &c) && a == 1000000 && b == 200000 && c == 300000) ok++;
    if (!calc_payout(2000001, 500000, 500000, &a, &b, &c)) ok++;
    if (!calc_payout(100, 200, 500, &a, &b, &c)) ok++;
    if (calc_escrow(10000000, 4000000, 2000000, &a, &b, &c) && a == 4000000 && b == 5000000 && c == 1000000) ok++;
    if (!calc_escrow(20000000, 10000000, 1000000, &a, &b, &c)) ok++;
    if (calc_tier(0, 1200000, &a, &b) && a == 500000 && b == 700000) ok++;
    if (calc_tier(1, 5000000, &a, &b) && a == 5000000 && b == 0) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--payout")) {
        if (argc != 5) return 2;
        int64_t am, mf, mr, n, f, r;
        if (!parse_i64(argv[2], &am) || !parse_i64(argv[3], &mf) || !parse_i64(argv[4], &mr)) return 2;
        if (!calc_payout(am, mf, mr, &n, &f, &r)) return 3;
        write_i64(1, n); write_str(1, " "); write_i64(1, f); write_str(1, " "); write_i64(1, r); write_str(1, "\n");
        return 0;
    }
    if (my_streq(argv[1], "--escrow")) {
        if (argc != 5) return 2;
        int64_t tot, ms, mf, s, b, f;
        if (!parse_i64(argv[2], &tot) || !parse_i64(argv[3], &ms) || !parse_i64(argv[4], &mf)) return 2;
        if (!calc_escrow(tot, ms, mf, &s, &b, &f)) return 3;
        write_i64(1, s); write_str(1, " "); write_i64(1, b); write_str(1, " "); write_i64(1, f); write_str(1, "\n");
        return 0;
    }
    if (my_streq(argv[1], "--tier")) {
        if (argc != 4) return 2;
        int64_t vip, req, i, q;
        if (!parse_i64(argv[2], &vip) || !parse_i64(argv[3], &req)) return 2;
        if (!calc_tier(vip, req, &i, &q)) return 3;
        write_i64(1, i); write_str(1, " "); write_i64(1, q); write_str(1, "\n");
        return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
