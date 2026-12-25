/*
 * Standalone zero-libc ELF64 kernel for GreenChat economic_policy.ts
 * (batch39 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/economic-policy.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned char u8;
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out_str(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static void out_u64(u64 v) {
    char buf[32]; int i = 0;
    if (v == 0) buf[i++] = '0';
    else while (v > 0) { buf[i++] = (char)('0' + (v % 10)); v /= 10; }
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

static int ep_is_ws(u8 c) {
    return c == 32 || c == 9 || c == 10 || c == 13 || c == 11 || c == 12;
}
static int ep_is_digit(u8 c) { return c >= '0' && c <= '9'; }

static i64 ep_env_int(i64 present, i64 safe, i64 val, i64 fallback, i64 lo, i64 hi) {
    if (present != 1) return fallback;
    return (safe == 1 && val >= lo && val <= hi) ? val : fallback;
}

static i64 op_env(i64 which, i64 present, i64 safe, i64 val) {
    if (which == 0) return ep_env_int(present, safe, val, 80, 0, 9999);
    if (which == 1) return ep_env_int(present, safe, val, 0, 0, 0);
    if (which == 2) return ep_env_int(present, safe, val, 5000, 0, 10000);
    if (which == 3) return ep_env_int(present, safe, val, 100, 0, 10000);
    if (which == 4) return ep_env_int(present, safe, val, 100, 0, 10000);
    if (which == 5) return ep_env_int(present, safe, val, 100, 0, 10000);
    if (which == 6) return ep_env_int(present, safe, val, 0, 0, 10000);
    return ep_env_int(present, safe, val, 300, 0, 10000);
}

static i64 op_withdraw_markup(const char *raw) {
    u64 rlen = gs_cstr_len(raw);
    u64 s = 0;
    while (s < rlen && ep_is_ws((u8)raw[s])) s++;
    u64 e = rlen;
    while (e > s && ep_is_ws((u8)raw[e - 1])) e--;
    u64 tlen = e - s;
    i64 parsed = -1;
    if (tlen >= 1 && tlen <= 5) {
        i64 acc = 0;
        for (u64 i = 0; i < tlen; i++) {
            u8 c = (u8)raw[s + i];
            if (acc < 0 || acc > 100000 || !ep_is_digit(c)) { acc = -1; break; }
            acc = acc * 10 + (i64)(c - '0');
        }
        parsed = acc;
    }
    return (parsed >= 0 && parsed <= 10000) ? parsed : 5000;
}

static void op_reserve(i64 from_code, i64 to_code, int *from_is_res, int *is_par) {
    int a_res = (from_code == 2 || from_code == 3) ? 1 : 0;
    int b_res = (to_code == 2 || to_code == 3) ? 1 : 0;
    *from_is_res = a_res;
    *is_par = ((from_code == 1 && b_res == 1) || (to_code == 1 && a_res == 1)) ? 1 : 0;
}

static int run_selftest(void) {
    if (op_env(0, 1, 1, 120) != 120) return 1;
    if (op_env(1, 1, 1, 50) != 0) return 1;
    if (op_env(7, 0, 1, 50) != 300) return 1;
    if (op_withdraw_markup("  2500\t") != 2500) return 1;
    if (op_withdraw_markup("10001") != 5000) return 1;
    int r = 0, p = 0;
    op_reserve(2, 1, &r, &p);
    if (r != 1 || p != 1) return 1;
    out_str("SELFTEST_OK=6/6\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 6 && streq(argv[1], "env")) {
        i64 w, pr, sf, v;
        if (!parse_i64(argv[2], &w) || !parse_i64(argv[3], &pr) ||
            !parse_i64(argv[4], &sf) || !parse_i64(argv[5], &v)) {
            out_str("ERR_INT\n"); return 2;
        }
        out_u64((u64)op_env(w, pr, sf, v)); out_str("\n");
        return 0;
    }
    if (argc == 3 && streq(argv[1], "withdraw")) {
        out_u64((u64)op_withdraw_markup(argv[2])); out_str("\n");
        return 0;
    }
    if (argc == 4 && streq(argv[1], "reserve")) {
        i64 a, b;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b)) { out_str("ERR_INT\n"); return 2; }
        int r = 0, p = 0;
        op_reserve(a, b, &r, &p);
        out_u64((u64)r); out_str(","); out_u64((u64)p); out_str("\n");
        return 0;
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
