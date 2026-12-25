/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-fee-policy.mjs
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
static void write_u64(int fd, uint64_t v) {
    char buf[24]; size_t n = 0;
    if (v == 0) buf[n++] = '0';
    else { char t[24]; size_t k = 0; while (v > 0) { t[k++] = (char)('0' + (v % 10u)); v /= 10u; } while (k > 0) buf[n++] = t[--k]; }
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

static uint64_t mul_bp_div_10000_u64(uint64_t a, uint64_t b) {
    uint64_t lo, hi;
    __asm__("mulq %3" : "=a"(lo), "=d"(hi) : "a"(a), "r"(b));
    uint64_t d = 10000ULL, q, rem;
    __asm__("divq %4" : "=a"(q), "=d"(rem) : "a"(lo), "d"(hi), "r"(d));
    return q;
}

static const char *fee_asset_class(const char *kind) {
    if (my_streq(kind, "gcoin")) return "gcoin";
    if (my_streq(kind, "stable")) return "stable";
    if (my_streq(kind, "demo")) return "demo";
    return "other";
}

static void split_fee(const char *cls, int64_t fee, uint64_t *to_fees, uint64_t *to_rev) {
    if (fee <= 0) { *to_fees = 0; *to_rev = 0; return; }
    uint64_t uf = (uint64_t)fee;
    if (my_streq(cls, "demo")) { *to_fees = uf; *to_rev = 0; return; }
    uint64_t denom = my_streq(cls, "gcoin") ? 6ULL : 5ULL;
    uint64_t rev = uf / denom;
    *to_rev = rev;
    *to_fees = uf - rev;
}

static uint64_t wd_fee_total(uint64_t cost, uint64_t bp, uint64_t floor_fee) {
    uint64_t markup = mul_bp_div_10000_u64(cost, bp);
    uint64_t tot = cost + markup;
    return tot < floor_fee ? floor_fee : tot;
}

static int run_selftest(void) {
    int ok = 0;
    uint64_t f = 0, r = 0;
    if (my_streq(fee_asset_class("gcoin"), "gcoin")) ok++;
    if (my_streq(fee_asset_class("crypto"), "other")) ok++;
    split_fee("gcoin", 150, &f, &r);
    if (f == 125 && r == 25) ok++;
    split_fee("stable", 150, &f, &r);
    if (f == 120 && r == 30) ok++;
    split_fee("demo", 150, &f, &r);
    if (f == 150 && r == 0) ok++;
    split_fee("gcoin", -5, &f, &r);
    if (f == 0 && r == 0) ok++;
    if (wd_fee_total(5000000000000000ULL, 2500ULL, 500ULL) == 6250000000000000ULL) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--class")) {
        if (argc != 3) return 2;
        write_str(1, fee_asset_class(argv[2])); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--split-fee")) {
        if (argc != 4) return 2;
        int64_t fee = 0; uint64_t tf = 0, tr = 0;
        if (!parse_i64(argv[3], &fee)) return 2;
        split_fee(argv[2], fee, &tf, &tr);
        write_u64(1, tf); write_str(1, " "); write_u64(1, tr); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--wd-total")) {
        if (argc != 5) return 2;
        int64_t c = 0, bp = 0, fl = 0;
        if (!parse_i64(argv[2], &c) || !parse_i64(argv[3], &bp) || !parse_i64(argv[4], &fl) || c < 0 || bp < 0 || fl < 0) return 2;
        write_u64(1, wd_fee_total((uint64_t)c, (uint64_t)bp, (uint64_t)fl)); write_str(1, "\n"); return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
