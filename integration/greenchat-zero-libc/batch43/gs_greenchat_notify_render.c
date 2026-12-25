/*
 * Standalone zero-libc ELF64 kernel for GreenChat notify_render.ts
 * (batch43 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/notify-render.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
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

static i64 nr_norm_mode(i64 code) {
    return (code == 1 || code == 2 || code == 3) ? code : 1;
}
static i64 nr_norm_stored_mode(i64 code) {
    if (code == 4) return 1;
    return (code == 1 || code == 2 || code == 3) ? code : 3;
}
static void nr_render(i64 mode_code, i64 hidden_in, i64 kind,
                      i64 has_t_in, i64 has_b_in, i64 has_cid_in, i64 out[7]) {
    i64 hidden = hidden_in == 1 ? 1 : 0;
    i64 has_t = has_t_in == 1 ? 1 : 0;
    i64 has_b = has_b_in == 1 ? 1 : 0;
    i64 has_cid = has_cid_in == 1 ? 1 : 0;
    i64 eff = hidden == 1 ? 3 : nr_norm_mode(mode_code);
    i64 is_call = kind == 1 ? 1 : 0;
    i64 use_t = (eff != 3 && has_t == 1) ? 1 : 0;
    i64 use_b = (eff == 1 && has_b == 1) ? 1 : 0;
    i64 gbody = (kind >= 1 && kind <= 4) ? kind : 0;
    i64 has_tag = (is_call == 0 && has_cid == 1) ? 1 : 0;
    out[0] = eff;
    out[1] = use_t;
    out[2] = use_b;
    out[3] = gbody;
    out[4] = is_call;
    out[5] = has_tag;
    out[6] = 0;
}

static int run_selftest(void) {
    if (nr_norm_mode(0) != 1 || nr_norm_mode(2) != 2) return 1;
    if (nr_norm_stored_mode(0) != 3 || nr_norm_stored_mode(4) != 1) return 1;
    i64 o[7];
    nr_render(1, 1, 1, 1, 1, 1, o);
    if (o[0] != 3 || o[1] != 0 || o[2] != 0 || o[4] != 1 || o[5] != 0 || o[6] != 0) return 1;
    out_str("SELFTEST_OK=5/5\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 3 && streq(argv[1], "norm")) {
        i64 c;
        if (!parse_i64(argv[2], &c)) { out_str("ERR_INT\n"); return 2; }
        out_u64((u64)nr_norm_mode(c)); out_str("\n");
        return 0;
    }
    if (argc == 3 && streq(argv[1], "stored")) {
        i64 c;
        if (!parse_i64(argv[2], &c)) { out_str("ERR_INT\n"); return 2; }
        out_u64((u64)nr_norm_stored_mode(c)); out_str("\n");
        return 0;
    }
    if (argc == 8 && streq(argv[1], "render")) {
        i64 p[6], o[7];
        for (int i = 0; i < 6; i++) {
            if (!parse_i64(argv[2 + i], &p[i])) { out_str("ERR_INT\n"); return 2; }
        }
        nr_render(p[0], p[1], p[2], p[3], p[4], p[5], o);
        for (int i = 0; i < 7; i++) {
            if (i > 0) out_str(",");
            out_u64((u64)o[i]);
        }
        out_str("\n");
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
