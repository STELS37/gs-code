/*
 * Standalone zero-libc ELF64 kernel for GreenChat finance_activation.ts
 * (batch41 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/finance-technical-preflight.gs.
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

static i64 rail_mask_core(const i64 p[9]) {
    if (p[0] != 1) return 1;
    i64 m = 0;
    if (p[1] != 1) m += 2;
    if (p[2] != 1) m += 4;
    if (p[3] != 1) m += 8;
    if (p[4] != 1) m += 16;
    if (p[5] != 1) m += 32;
    if (p[6] != 1) m += 64;
    if (p[7] != 1) m += 128;
    if (p[8] != 0) m += 256;
    return m;
}

static int run_selftest(void) {
    i64 ok[9] = {1, 1, 1, 1, 1, 1, 1, 1, 0};
    i64 absent[9] = {0, 1, 1, 1, 1, 1, 1, 1, 0};
    i64 bad_reason[9] = {1, 1, 1, 1, 1, 1, 1, 1, 1};
    i64 bad_multi[9] = {1, 0, 1, 0, 1, 0, 1, 0, 0};
    if (rail_mask_core(ok) != 0) return 1;
    if (rail_mask_core(absent) != 1) return 1;
    if (rail_mask_core(bad_reason) != 256) return 1;
    if (rail_mask_core(bad_multi) != (2 + 8 + 32 + 128)) return 1;
    out_str("SELFTEST_OK=4/4\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 11 && streq(argv[1], "rail")) {
        i64 p[9];
        for (int i = 0; i < 9; i++) {
            if (!parse_i64(argv[2 + i], &p[i])) { out_str("ERR_INT\n"); return 2; }
        }
        i64 m = rail_mask_core(p);
        out_i64(m); out_str("\n");
        return m == 0 ? 0 : 1;
    }
    if (argc >= 3 && streq(argv[1], "all")) {
        i64 n = 0;
        if (!parse_i64(argv[2], &n)) { out_str("ERR_INT\n"); return 2; }
        if (n < 0 || n > 4) { out_str("-1\n"); return 1; }
        if (argc != 3 + (int)(n * 9)) { out_str("ERR_ARGC\n"); return 2; }
        int ready = 1;
        for (i64 r = 0; r < n; r++) {
            i64 p[9];
            for (int i = 0; i < 9; i++) {
                if (!parse_i64(argv[3 + r * 9 + i], &p[i])) { out_str("ERR_INT\n"); return 2; }
            }
            if (rail_mask_core(p) != 0) { ready = 0; break; }
        }
        out_i64(ready); out_str("\n");
        return ready ? 0 : 1;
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
