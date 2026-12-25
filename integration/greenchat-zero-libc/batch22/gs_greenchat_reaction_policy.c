/*
 * Standalone zero-libc ELF64 kernel for GreenChat message_reaction_policy.ts
 * (batch22 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/reaction-policy.gs.
 * Links gs_rt_fs.s, gs_rt_proc.s, gs_rt_arena.s.
 */
typedef unsigned char u8;
typedef unsigned int u32;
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

static int is_bidi_control(u32 cp) {
    return cp == 1564 || cp == 8206 || cp == 8207 ||
           (cp >= 8234 && cp <= 8238) || (cp >= 8294 && cp <= 8297);
}

static int is_control_cp(u32 cp) {
    return cp <= 31 || cp == 127 || is_bidi_control(cp);
}

static int is_ecma_ws(u32 cp) {
    return (cp >= 9 && cp <= 13) || cp == 32 || cp == 160 || cp == 5760 ||
           (cp >= 8192 && cp <= 8202) || cp == 8232 || cp == 8233 ||
           cp == 8239 || cp == 8287 || cp == 12288 || cp == 65279;
}

static u64 utf8_next(const u8 *s, u64 n, u64 i, u32 *out_cp) {
    u8 b0 = s[i];
    if (b0 < 0x80) { *out_cp = b0; return 1; }
    if ((b0 & 0xE0) == 0xC0) {
        if (i + 2 > n) return 0;
        u8 b1 = s[i + 1];
        if ((b1 & 0xC0) != 0x80) return 0;
        u32 cp = ((u32)(b0 & 0x1F) << 6) | (u32)(b1 & 0x3F);
        if (cp < 0x80) return 0;
        *out_cp = cp;
        return 2;
    }
    if ((b0 & 0xF0) == 0xE0) {
        if (i + 3 > n) return 0;
        u8 b1 = s[i + 1], b2 = s[i + 2];
        if ((b1 & 0xC0) != 0x80 || (b2 & 0xC0) != 0x80) return 0;
        u32 cp = ((u32)(b0 & 0x0F) << 12) | ((u32)(b1 & 0x3F) << 6) | (u32)(b2 & 0x3F);
        if (cp < 0x800 || (cp >= 0xD800 && cp <= 0xDFFF)) return 0;
        *out_cp = cp;
        return 3;
    }
    if ((b0 & 0xF8) == 0xF0) {
        if (i + 4 > n) return 0;
        u8 b1 = s[i + 1], b2 = s[i + 2], b3 = s[i + 3];
        if ((b1 & 0xC0) != 0x80 || (b2 & 0xC0) != 0x80 || (b3 & 0xC0) != 0x80) return 0;
        u32 cp = ((u32)(b0 & 0x07) << 18) | ((u32)(b1 & 0x3F) << 12) | ((u32)(b2 & 0x3F) << 6) | (u32)(b3 & 0x3F);
        if (cp < 0x10000 || cp > 0x10FFFF) return 0;
        *out_cp = cp;
        return 4;
    }
    return 0;
}

static void check_emoji(const char *raw) {
    const u8 *s = (const u8 *)raw;
    u64 n = gs_cstr_len(raw);
    u64 i = 0;
    int started = 0;
    u64 first = 0, last_end = 0;
    while (i < n) {
        u32 cp = 0;
        u64 step = utf8_next(s, n, i, &cp);
        if (step == 0) fail("ERR_UTF8_INVALID");
        if (!is_ecma_ws(cp)) {
            if (!started) { first = i; started = 1; }
            last_end = i + step;
        }
        i += step;
    }
    if (!started) fail("ERR_EMPTY");
    u64 count = 0;
    i = first;
    while (i < last_end) {
        u32 cp = 0;
        u64 step = utf8_next(s, last_end, i, &cp);
        if (step == 0) fail("ERR_UTF8_INVALID");
        if (is_control_cp(cp)) fail("ERR_CONTROL");
        count++;
        if (count > 16) fail("ERR_TOO_LONG");
        i += step;
    }
    ok("OK");
}

static void check_page_int(const char *s, const char *allow_zero_s) {
    int allow_zero = -1;
    if (streq(allow_zero_s, "0")) allow_zero = 0;
    else if (streq(allow_zero_s, "1")) allow_zero = 1;
    else fail("ERR_ARG");

    u64 n = gs_cstr_len(s);
    if (n == 0 || n > 16) fail("ERR_PAGE_INT");
    if (n == 1 && s[0] == '0') {
        if (allow_zero) ok("0");
        fail("ERR_PAGE_INT");
    }
    if (s[0] < '1' || s[0] > '9') fail("ERR_PAGE_INT");
    u64 v = 0;
    for (u64 i = 0; i < n; i++) {
        if (s[i] < '0' || s[i] > '9') fail("ERR_PAGE_INT");
        v = v * 10 + (u64)(s[i] - '0');
        if (v > 9007199254740991ULL) fail("ERR_PAGE_INT");
    }
    ok("OK");
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) {
        if (!is_bidi_control(8238) || !is_control_cp(127) || is_control_cp('A')) fail("SELFTEST_FAIL");
        if (!is_ecma_ws(12288) || !is_ecma_ws(65279) || is_ecma_ws('x')) fail("SELFTEST_FAIL");
        ok("SELFTEST_OK");
    }
    if (argc < 3) fail("USAGE");
    if (streq(argv[1], "emoji") && argc == 3) check_emoji(argv[2]);
    if (streq(argv[1], "page-int") && argc == 4) check_page_int(argv[2], argv[3]);
    fail("UNKNOWN_MODE");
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
