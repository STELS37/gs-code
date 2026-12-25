/*
 * Standalone zero-libc ELF64 kernel for GreenChat yield_reward_shadow.ts
 * (batch46 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/yield-reward-shadow.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out_str(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static void out_i64(i64 v) {
    if (v < 0) { out_str("-"); v = -v; }
    u64 u = (u64)v;
    char buf[32]; int i = 0;
    if (u == 0) buf[i++] = '0';
    else while (u > 0) { buf[i++] = (char)('0' + (u % 10)); u /= 10; }
    char rev[32];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    gs_sys_write_all(1, rev, (u64)i);
}
static int streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}
static int parse_i64(const char *s, i64 *out) {
    if (!s || !s[0]) return 0;
    int neg = 0;
    u64 i = 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return 0; }
    u64 acc = 0;
    for (; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        if (acc > (9223372036854775807ULL - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
    }
    *out = neg ? -(i64)acc : (i64)acc;
    return 1;
}

static int valid_req(const i64 p[9]) {
    if (p[0] < 0 || p[0] > 31536000LL) return 0;
    if (p[1] < 0 || p[1] > 20000LL) return 0;
    if (p[2] < 0 || p[2] > 20000LL) return 0;
    if (p[3] < 0 || p[3] > 5000000LL) return 0;
    if (p[4] < 0 || p[4] > 31536000LL) return 0;
    if (p[5] < 0 || p[5] > 20000LL) return 0;
    if (p[6] < 0 || p[6] > 20000LL) return 0;
    if (p[7] < 0 || p[7] > 5000000LL) return 0;
    if (p[8] < 0 || p[8] > 100000000LL) return 0;
    return 1;
}

static void shadow_eval(const i64 p[9], i64 *accrued_out, i64 *rem_out) {
    if (!valid_req(p)) { *accrued_out = -1; *rem_out = -1; return; }
    const i64 denom = 315360000000LL;
    i64 num1 = p[3] * (p[0] * (p[1] + p[2]));
    i64 rew1 = num1 / denom;
    i64 rem1 = num1 % denom;
    i64 num2 = rem1 + p[7] * (p[4] * (p[5] + p[6]));
    i64 rew2 = num2 / denom;
    i64 rem2 = num2 % denom;
    *accrued_out = p[8] + rew1 + rew2;
    *rem_out = rem2;
}

static int run_selftest(void) {
    i64 p[9] = {31536000, 1000, 0, 100000, 0, 0, 0, 0, 50};
    i64 acc = 0, rem = 0;
    shadow_eval(p, &acc, &rem);
    if (acc != 10050 || rem != 0) return 1;
    i64 bad[9] = {-1, 0, 0, 0, 0, 0, 0, 0, 0};
    shadow_eval(bad, &acc, &rem);
    if (acc != -1 || rem != -1) return 1;
    out_str("SELFTEST_OK=2/2\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 11 && streq(argv[1], "eval")) {
        i64 p[9];
        for (int i = 0; i < 9; i++) {
            if (!parse_i64(argv[2 + i], &p[i])) { out_str("ERR_INT\n"); return 2; }
        }
        i64 acc = 0, rem = 0;
        shadow_eval(p, &acc, &rem);
        out_i64(acc); out_str(","); out_i64(rem); out_str("\n");
        return acc >= 0 ? 0 : 1;
    }
    out_str("ERR_USAGE\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "call gs_sys_exit_group\n"
    );
}
