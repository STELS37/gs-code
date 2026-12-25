/*
 * Standalone zero-libc ELF64 kernel for GreenChat offgrid-keys.ts
 * (batch36 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/offgrid-keys.gs.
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

static int og_is_b64url(u8 c) {
    return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') ||
           (c >= '0' && c <= '9') || c == '-' || c == '_';
}
static int og_is_b64_body(u8 c) {
    return (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') ||
           (c >= '0' && c <= '9') || c == '+' || c == '/';
}

static int check_keyid(const char *s) {
    u64 len = gs_cstr_len(s);
    if (len != 43) return 0;
    for (u64 i = 0; i < 43; i++) {
        if (!og_is_b64url((u8)s[i])) return 0;
    }
    return 1;
}

static int check_b64(const char *s) {
    u64 len = gs_cstr_len(s);
    if (len == 0 || len > 512 || (len & 3ULL) != 0) return 0;
    int state = 0;
    for (u64 i = 0; i < len; i++) {
        u8 c = (u8)s[i];
        if (state < 0) return 0;
        else if (state == 0) state = og_is_b64_body(c) ? 1 : -1;
        else if (state == 1) state = og_is_b64_body(c) ? 1 : (c == '=' ? 2 : -1);
        else if (state == 2) state = (c == '=') ? 3 : -1;
        else state = -1;
    }
    return state >= 1 ? 1 : 0;
}

static int check_binding(i64 present, i64 uid_match, i64 kid_match,
                         i64 revoked, i64 wiped, i64 ref_safe,
                         i64 created_at, i64 expires_at, i64 refresh_exp,
                         int *err_out) {
    if (present != 1) { *err_out = 1; return 0; }
    if (uid_match != 1 || kid_match != 1) { *err_out = 2; return 0; }
    if (revoked == 1 || wiped == 1) { *err_out = 3; return 0; }
    if (ref_safe != 1 || refresh_exp <= created_at) { *err_out = 4; return 0; }
    if (expires_at > refresh_exp) { *err_out = 5; return 0; }
    *err_out = 0;
    return 1;
}

static int run_selftest(void) {
    if (!check_keyid("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef0123456789-")) return 1;
    if (check_keyid("short")) return 1;
    if (!check_b64("QUJDRA==")) return 1;
    if (check_b64("QUJDRA")) return 1;
    int e = -1;
    if (check_binding(1, 1, 1, 0, 0, 1, 100, 200, 300, &e) != 1 || e != 0) return 1;
    if (check_binding(0, 1, 1, 0, 0, 1, 100, 200, 300, &e) != 0 || e != 1) return 1;
    if (check_binding(1, 1, 1, 1, 0, 1, 100, 200, 300, &e) != 0 || e != 3) return 1;
    if (check_binding(1, 1, 1, 0, 0, 1, 100, 400, 300, &e) != 0 || e != 5) return 1;
    out_str("SELFTEST_OK=8/8\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 3 && streq(argv[1], "keyid")) {
        int ok = check_keyid(argv[2]);
        out_u64((u64)ok); out_str(",0\n");
        return ok ? 0 : 1;
    }
    if (argc == 3 && streq(argv[1], "b64")) {
        int ok = check_b64(argv[2]);
        out_u64((u64)ok); out_str(ok ? ",0\n" : ",1\n");
        return ok ? 0 : 1;
    }
    if (argc == 11 && streq(argv[1], "binding")) {
        i64 p[9];
        for (int i = 0; i < 9; i++) {
            if (!parse_i64(argv[2 + i], &p[i])) { out_str("ERR_INT\n"); return 2; }
        }
        int err = 0;
        int ok = check_binding(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7], p[8], &err);
        out_u64((u64)ok); out_str(","); out_u64((u64)err); out_str("\n");
        return ok ? 0 : 1;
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
