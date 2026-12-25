/*
 * Standalone zero-libc ELF64 kernel for GreenChat qr_login_link.ts
 * (batch25 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/qr-login-link.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static void ok(const char *s) { out(s); out("\n"); gs_sys_exit_group(0); }
static void fail(const char *s) { out(s); out("\n"); gs_sys_exit_group(1); }

static int streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}

static int is_ws(unsigned char c) {
    return c == 32 || c == 9 || c == 10 || c == 13 || c == 11 || c == 12;
}
static int is_hex(unsigned char c) {
    return (c >= '0' && c <= '9') || (c >= 'A' && c <= 'F') || (c >= 'a' && c <= 'f');
}
static char lower(unsigned char c) {
    return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : (char)c;
}

static int all_hex96(const char *s) {
    for (u64 i = 0; i < 96; i++) {
        if (!is_hex((unsigned char)s[i])) return 0;
    }
    return 1;
}

static int starts_eq(const char *s, u64 len, const char *pre, u64 plen, int ci) {
    if (len < plen) return 0;
    for (u64 i = 0; i < plen; i++) {
        char a = ci ? lower((unsigned char)s[i]) : s[i];
        char b = ci ? lower((unsigned char)pre[i]) : pre[i];
        if (a != b) return 0;
    }
    return 1;
}

static int parse_qr(int mode, const char *raw, char out_tok[97]) {
    u64 n = gs_cstr_len(raw);
    u64 st = 0;
    while (st < n && is_ws((unsigned char)raw[st])) st++;
    u64 en = n;
    while (en > st && is_ws((unsigned char)raw[en - 1])) en--;
    const char *s = raw + st;
    u64 len = en - st;

    const char *tok = 0;
    int kind = 0;

    static const char VERIFIED_PRE[] = "https://greenchat.globalsystem.cc/auth/qr#token=";
    static const char DEEP_PRE[] = "greenchat://auth/qr/";
    static const char LEGACY_PRE[] = "#/auth/qr/";

    if (mode == 0 && len == 96 && all_hex96(s)) {
        kind = 1; tok = s;
    } else if (len == 144 && starts_eq(s, len, VERIFIED_PRE, 48, 0) && all_hex96(s + 48)) {
        kind = 2; tok = s + 48;
    } else if (mode == 1) {
        return 0;
    } else if ((len == 116 || (len == 117 && s[116] == '/')) &&
               starts_eq(s, len, DEEP_PRE, 20, 1) && all_hex96(s + 20)) {
        kind = 3; tok = s + 20;
    } else if (starts_eq(s, len, "http://", 7, 1) || starts_eq(s, len, "https://", 8, 1)) {
        i64 h = -1;
        for (u64 i = 0; i < len; i++) {
            if (s[i] == '#') { h = (i64)i; break; }
        }
        if (h >= 0) {
            u64 rem = len - (u64)h;
            const char *hp = s + h;
            if (rem >= 106 && starts_eq(hp, rem, LEGACY_PRE, 10, 1) && all_hex96(hp + 10) &&
                (rem == 106 || (rem == 107 && hp[106] == '/') ||
                 hp[106] == '?' || (rem >= 108 && hp[106] == '/' && hp[107] == '?'))) {
                kind = 4; tok = hp + 10;
            }
        }
    }
    if (kind == 0 || !tok) return 0;
    for (u64 i = 0; i < 96; i++) out_tok[i] = lower((unsigned char)tok[i]);
    out_tok[96] = '\0';
    return kind;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) {
        char buf[97];
        static const char HEX96[] =
            "0123456789abcdef0123456789abcdef0123456789abcdef"
            "0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF";
        if (parse_qr(0, HEX96, buf) != 1) fail("SELFTEST_FAIL");
        if (parse_qr(1, HEX96, buf) != 0) fail("SELFTEST_FAIL");
        if (parse_qr(0, "https://evil.example/auth/qr#token=abc", buf) != 0) fail("SELFTEST_FAIL");
        ok("SELFTEST_OK");
    }
    if (argc == 4 && streq(argv[1], "parse")) {
        int mode = -1;
        if (streq(argv[2], "0")) mode = 0;
        else if (streq(argv[2], "1")) mode = 1;
        else fail("INVALID_MODE");
        char tok[97];
        int kind = parse_qr(mode, argv[3], tok);
        if (kind == 0) fail("INVALID");
        char prefix[3] = { (char)('0' + kind), ' ', '\0' };
        out(prefix);
        ok(tok);
    }
    fail("USAGE");
    return 1;
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %eax, %edi\n"
    "  call gs_sys_exit_group\n"
);
