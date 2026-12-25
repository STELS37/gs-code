/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-yield-reward-shadow.mjs
 * Canonical GS source: integration/greenchat/yield-reward-shadow.gs
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write   1
#define SYS_exit_g  231
#define DENOM       315360000000LL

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
    buf[n++] = '\n'; sc3(SYS_write, fd, (long)buf, (long)n);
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

static int valid_req(const int64_t *r, int len) {
    if (len < 9) return 0;
    if (r[0]<0||r[0]>31536000||r[1]<0||r[1]>20000||r[2]<0||r[2]>20000||r[3]<0||r[3]>5000000) return 0;
    if (r[4]<0||r[4]>31536000||r[5]<0||r[5]>20000||r[6]<0||r[6]>20000||r[7]<0||r[7]>5000000) return 0;
    if (r[8]<0||r[8]>100000000LL) return 0;
    return 1;
}

static int64_t yield_shadow_accrued_reward(const int64_t *r, int len) {
    if (!valid_req(r, len)) return -1;
    int64_t num1 = r[3] * (r[0] * (r[1] + r[2]));
    int64_t rew1 = num1 / DENOM;
    int64_t rem1 = num1 % DENOM;
    int64_t num2 = rem1 + r[7] * (r[4] * (r[5] + r[6]));
    int64_t rew2 = num2 / DENOM;
    return r[8] + rew1 + rew2;
}

static int64_t yield_shadow_remainder_num(const int64_t *r, int len) {
    if (!valid_req(r, len)) return -1;
    int64_t num1 = r[3] * (r[0] * (r[1] + r[2]));
    int64_t rem1 = num1 % DENOM;
    int64_t num2 = rem1 + r[7] * (r[4] * (r[5] + r[6]));
    return num2 % DENOM;
}

static int run_selftest(void) {
    int ok = 0;
    int64_t full[9] = {31536000, 1000, 0, 100000, 0, 0, 0, 0, 0}; /* 1yr at 10% on 100k = 10000 */
    if (yield_shadow_accrued_reward(full, 9) == 10000) ok++;
    if (yield_shadow_remainder_num(full, 9) == 0) ok++;
    int64_t carry[9] = {15768000, 1000, 0, 100000, 15768000, 1000, 0, 100000, 50};
    if (yield_shadow_accrued_reward(carry, 9) == 10050) ok++;
    int64_t bad[9] = {-1, 0, 0, 0, 0, 0, 0, 0, 0};
    if (yield_shadow_accrued_reward(bad, 9) == -1) ok++;
    if (ok == 4) { write_str(1, "SELFTEST_OK=4/4\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --accrued <9 ints> | --remainder <9 ints>\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    int n = argc - 2; int64_t args[16];
    if (n > 16) return 2;
    for (int i = 0; i < n; i++) if (!parse_i64(argv[2 + i], &args[i])) { write_str(2, "invalid_int\n"); return 2; }
    if (my_streq(argv[1], "--accrued")) { write_i64(1, yield_shadow_accrued_reward(args, n)); return 0; }
    if (my_streq(argv[1], "--remainder")) { write_i64(1, yield_shadow_remainder_num(args, n)); return 0; }
    write_str(2, "invalid_mode\n"); return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
