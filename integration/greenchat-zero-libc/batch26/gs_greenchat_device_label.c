/*
 * Standalone zero-libc ELF64 kernel for GreenChat device-label.gs
 * (batch26 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/device-label.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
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

static char ascii_lower(char c) {
    return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : c;
}

static int is_bidi_or_inv(u32 cp) {
    return cp == 1564 || cp == 8203 || cp == 8206 || cp == 8207 ||
           (cp >= 8234 && cp <= 8238) || cp == 8288 || (cp >= 8294 && cp <= 8297) || cp == 65279;
}

static int is_ctrl_or_ws(u32 cp) {
    return cp <= 31 || (cp >= 127 && cp <= 159) ||
           cp == 32 || cp == 160 || cp == 5760 || (cp >= 8192 && cp <= 8202) ||
           cp == 8232 || cp == 8233 || cp == 8239 || cp == 8287 || cp == 12288;
}

static u64 utf8_next(const u8 *s, u64 n, u64 i, u32 *out_cp) {
    u8 b0 = s[i];
    if (b0 < 0x80) { *out_cp = b0; return 1; }
    if ((b0 & 0xE0) == 0xC0 && i + 2 <= n && (s[i + 1] & 0xC0) == 0x80) {
        u32 cp = ((u32)(b0 & 0x1F) << 6) | (u32)(s[i + 1] & 0x3F);
        if (cp >= 0x80) { *out_cp = cp; return 2; }
    }
    if ((b0 & 0xF0) == 0xE0 && i + 3 <= n && (s[i + 1] & 0xC0) == 0x80 && (s[i + 2] & 0xC0) == 0x80) {
        u32 cp = ((u32)(b0 & 0x0F) << 12) | ((u32)(s[i + 1] & 0x3F) << 6) | (u32)(s[i + 2] & 0x3F);
        if (cp >= 0x800 && !(cp >= 0xD800 && cp <= 0xDFFF)) { *out_cp = cp; return 3; }
    }
    if ((b0 & 0xF8) == 0xF0 && i + 4 <= n && (s[i + 1] & 0xC0) == 0x80 && (s[i + 2] & 0xC0) == 0x80 && (s[i + 3] & 0xC0) == 0x80) {
        u32 cp = ((u32)(b0 & 0x07) << 18) | ((u32)(s[i + 1] & 0x3F) << 12) | ((u32)(s[i + 2] & 0x3F) << 6) | (u32)(s[i + 3] & 0x3F);
        if (cp >= 0x10000 && cp <= 0x10FFFF) { *out_cp = cp; return 4; }
    }
    *out_cp = 0xFFFD;
    return 1;
}

static int contains_ci(const char *hay, u64 hlen, const char *needle) {
    u64 nlen = gs_cstr_len(needle);
    if (nlen == 0 || nlen > hlen) return 0;
    for (u64 i = 0; i <= hlen - nlen; i++) {
        int m = 1;
        for (u64 j = 0; j < nlen; j++) {
            if (ascii_lower(hay[i + j]) != ascii_lower(needle[j])) { m = 0; break; }
        }
        if (m) return 1;
    }
    return 0;
}

static void compute_label(const char *raw, char *dst, u64 cap) {
    const u8 *s = (const u8 *)raw;
    u64 n = gs_cstr_len(raw);
    u64 i = 0, out_len = 0;
    int pending = 0;
    while (i < n && out_len + 4 < cap) {
        u32 cp = 0;
        u64 step = utf8_next(s, n, i, &cp);
        if (is_bidi_or_inv(cp)) { i += step; continue; }
        if (is_ctrl_or_ws(cp)) {
            if (out_len > 0) pending = 1;
        } else {
            if (pending && out_len + 1 < cap) dst[out_len++] = ' ';
            pending = 0;
            for (u64 k = 0; k < step && out_len + 1 < cap; k++) dst[out_len++] = raw[i + k];
        }
        i += step;
    }
    dst[out_len] = '\0';

    if (out_len == 0 || (out_len == 7 && contains_ci(dst, out_len, "unknown"))) {
        const char *u = "Unknown device";
        u64 ul = gs_cstr_len(u);
        for (u64 k = 0; k <= ul; k++) dst[k] = u[k];
        return;
    }

    const char *plat = 0;
    if (contains_ci(dst, out_len, "iphone") || contains_ci(dst, out_len, "ipad") || contains_ci(dst, out_len, "ios")) plat = "iOS";
    else if (contains_ci(dst, out_len, "android")) plat = "Android";
    else if (contains_ci(dst, out_len, "windows") || contains_ci(dst, out_len, "win32") || contains_ci(dst, out_len, "win64")) plat = "Windows";
    else if (contains_ci(dst, out_len, "macos") || contains_ci(dst, out_len, "mac os") || contains_ci(dst, out_len, "macintosh") || contains_ci(dst, out_len, "darwin")) plat = "macOS";
    else if (contains_ci(dst, out_len, "linux") || contains_ci(dst, out_len, "x11")) plat = "Linux";

    const char *cli = 0;
    if (contains_ci(dst, out_len, "greenchat") || contains_ci(dst, out_len, "green chat")) cli = "Green Chat";
    else if (contains_ci(dst, out_len, "edg/")) cli = "Edge";
    else if (contains_ci(dst, out_len, "chrome") || contains_ci(dst, out_len, "crios")) cli = "Chrome";
    else if (contains_ci(dst, out_len, "firefox") || contains_ci(dst, out_len, "fxios")) cli = "Firefox";
    else if (contains_ci(dst, out_len, "safari")) cli = "Safari";

    if (cli && plat) {
        u64 p = 0;
        for (u64 k = 0; cli[k]; k++) dst[p++] = cli[k];
        const char *mid = " on ";
        for (u64 k = 0; mid[k]; k++) dst[p++] = mid[k];
        for (u64 k = 0; plat[k]; k++) dst[p++] = plat[k];
        dst[p] = '\0';
        return;
    }
    if (plat) {
        u64 p = 0;
        for (u64 k = 0; plat[k]; k++) dst[p++] = plat[k];
        dst[p] = '\0';
        return;
    }
    if (cli) {
        u64 p = 0;
        for (u64 k = 0; cli[k]; k++) dst[p++] = cli[k];
        dst[p] = '\0';
        return;
    }
    /* Truncate safely to <= 64 bytes without splitting UTF-8 continuation bytes */
    if (out_len > 64) {
        u64 cut = 64;
        while (cut > 0 && (((u8)dst[cut]) & 0xC0) == 0x80) cut--;
        dst[cut] = '\0';
    }
}

int gs_main(int argc, char **argv) {
    char buf[512];
    if (argc == 2 && streq(argv[1], "--selftest")) {
        compute_label("Mozilla/5.0 Chrome/120 Linux", buf, sizeof(buf));
        if (!streq(buf, "Chrome on Linux")) fail("SELFTEST_FAIL");
        compute_label("  ", buf, sizeof(buf));
        if (!streq(buf, "Unknown device")) fail("SELFTEST_FAIL");
        ok("SELFTEST_OK");
    }
    if (argc == 3 && streq(argv[1], "label")) {
        compute_label(argv[2], buf, sizeof(buf));
        ok(buf);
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
