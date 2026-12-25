/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-yield-eligibility.mjs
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

/*
 * Args for --eval (12 ints):
 *   0: policy_present (0/1)
 *   1: policy_valid (0/1)
 *   2: enabled (0/1)
 *   3: effective_at (>=0)
 *   4: expires_at (<0 means null)
 *   5: now
 *   6: asset_match (0/1)
 *   7: jurisdiction_state (0=unknown, 1=not_allowed, 2=allowed)
 *   8: strategy_allowed (0/1)
 *   9: product_allowed (0/1)
 *  10: terms_accepted (0/1)
 *  11: compliance_mask (bits: 0=kyc_req, 1=kyc_clear, 2=sanc_req, 3=sanc_clear, 4=risk_req, 5=risk_clear, 6=ctx_valid)
 *
 * Returns blocker bitmask (0 => eligible=1):
 *   bit 0: policy_missing
 *   bit 1: policy_invalid
 *   bit 2: context_invalid
 *   bit 3: policy_disabled
 *   bit 4: policy_not_effective
 *   bit 5: policy_expired
 *   bit 6: asset_mismatch
 *   bit 7: jurisdiction_unknown
 *   bit 8: jurisdiction_not_allowed
 *   bit 9: strategy_class_not_allowed
 *   bit 10: account_product_not_allowed
 *   bit 11: terms_not_accepted
 *   bit 12: kyc_not_clear
 *   bit 13: sanctions_not_clear
 *   bit 14: risk_not_clear
 */
static int64_t yield_elig_mask(const int64_t *a) {
    if (!a[0]) return 1LL << 0;
    if (!a[1]) return 1LL << 1;
    if (a[4] >= 0 && a[4] <= a[3]) return 1LL << 1;
    int64_t ctx_valid = (a[11] >> 6) & 1;
    if (a[5] < 0 || !ctx_valid) return 1LL << 2;
    int64_t mask = 0;
    if (!a[2]) mask |= (1LL << 3);
    if (a[5] < a[3]) mask |= (1LL << 4);
    if (a[4] >= 0 && a[5] >= a[4]) mask |= (1LL << 5);
    if (!a[6]) mask |= (1LL << 6);
    if (a[7] == 0) mask |= (1LL << 7);
    else if (a[7] == 1) mask |= (1LL << 8);
    if (!a[8]) mask |= (1LL << 9);
    if (!a[9]) mask |= (1LL << 10);
    if (!a[10]) mask |= (1LL << 11);
    if (((a[11] >> 0) & 1) && !((a[11] >> 1) & 1)) mask |= (1LL << 12);
    if (((a[11] >> 2) & 1) && !((a[11] >> 3) & 1)) mask |= (1LL << 13);
    if (((a[11] >> 4) & 1) && !((a[11] >> 5) & 1)) mask |= (1LL << 14);
    return mask;
}

static int run_selftest(void) {
    int ok = 0;
    int64_t pass_case[12] = {1, 1, 1, 1000, 2000, 1500, 1, 2, 1, 1, 1, 0x7f};
    if (yield_elig_mask(pass_case) == 0) ok++;
    int64_t missing[12] = {0, 1, 1, 1000, 2000, 1500, 1, 2, 1, 1, 1, 0x7f};
    if (yield_elig_mask(missing) == (1LL << 0)) ok++;
    int64_t badwin[12] = {1, 1, 1, 1000, 500, 1500, 1, 2, 1, 1, 1, 0x7f};
    if (yield_elig_mask(badwin) == (1LL << 1)) ok++;
    int64_t exp[12] = {1, 1, 1, 1000, 2000, 2000, 1, 2, 1, 1, 1, 0x7f};
    if (yield_elig_mask(exp) == (1LL << 5)) ok++;
    int64_t nocomp[12] = {1, 1, 1, 1000, 2000, 1500, 1, 2, 1, 1, 1, 0x40};
    if (yield_elig_mask(nocomp) == 0) ok++;
    if (ok == 5) { write_str(1, "SELFTEST_OK=5/5\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --eval <12 ints>\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--eval")) {
        if (argc != 14) { write_str(2, "invalid_args\n"); return 2; }
        int64_t a[12];
        for (int i = 0; i < 12; i++) if (!parse_i64(argv[2 + i], &a[i])) { write_str(2, "invalid_int\n"); return 2; }
        int64_t m = yield_elig_mask(a);
        write_i64(1, m == 0 ? 1 : 0); write_str(1, " "); write_i64(1, m); write_str(1, "\n");
        return 0;
    }
    write_str(2, "invalid_mode\n"); return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
