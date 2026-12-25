/*
 * Standalone zero-libc ELF64 kernel for GreenChat message_request_contract.ts
 * (batch21 under integration/greenchat-zero-libc/).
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

static char ascii_lower(char c) {
    return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : c;
}

static int starts_with_ascii_ci(const char *s, const char *pre) {
    u64 i = 0;
    while (pre[i]) {
        if (s[i] == '\0') return 0;
        if (ascii_lower(s[i]) != ascii_lower(pre[i])) return 0;
        i++;
    }
    return 1;
}

static int is_ecma_ws(u32 cp) {
    return (cp >= 9 && cp <= 13) || cp == 32 || cp == 160 || cp == 5760 ||
           (cp >= 8192 && cp <= 8202) || cp == 8232 || cp == 8233 ||
           cp == 8239 || cp == 8287 || cp == 12288 || cp == 65279;
}

/* Decode one UTF-8 scalar from s[i..n); returns bytes consumed (1..4) or 0 on invalid. */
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

static int parse_u64_strict(const char *s, u64 *out_val, int allow_zero) {
    u64 n = gs_cstr_len(s);
    if (n == 0 || n > 16) return 0;
    if (n == 1 && s[0] == '0') {
        if (!allow_zero) return 0;
        *out_val = 0;
        return 1;
    }
    if (s[0] < '1' || s[0] > '9') return 0;
    u64 v = 0;
    for (u64 i = 0; i < n; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10 + (u64)(s[i] - '0');
        if (v > 9007199254740991ULL) return 0;
    }
    *out_val = v;
    return 1;
}

static void check_physical(const char *kind) {
    if (streq(kind, "text") || streq(kind, "note") || streq(kind, "contact") ||
        streq(kind, "location") || streq(kind, "poll"))
        ok("text");
    if (streq(kind, "photo") || streq(kind, "video") || streq(kind, "voice") ||
        streq(kind, "audio") || streq(kind, "file") || streq(kind, "sticker"))
        ok("file");
    ok("text");
}

static void check_mime(const char *kind, const char *mime) {
    if (streq(kind, "photo")) {
        if (!starts_with_ascii_ci(mime, "image/")) fail("ERR_PHOTO_IMAGE");
        ok("OK");
    }
    if (streq(kind, "video")) {
        if (!starts_with_ascii_ci(mime, "video/")) fail("ERR_VIDEO_VIDEO");
        ok("OK");
    }
    if (streq(kind, "voice") || streq(kind, "audio")) {
        if (!starts_with_ascii_ci(mime, "audio/")) fail("ERR_AUDIO_AUDIO");
        ok("OK");
    }
    ok("OK");
}

static void check_text_bounds(const char *raw, const char *max_str) {
    u64 max_cp = 0;
    if (!parse_u64_strict(max_str, &max_cp, 0)) fail("ERR_MAX_INVALID");
    const u8 *s = (const u8 *)raw;
    u64 n = gs_cstr_len(raw);
    u64 i = 0;
    int started = 0;
    u64 first_non_ws = 0;
    u64 last_non_ws_end = 0;
    while (i < n) {
        u32 cp = 0;
        u64 step = utf8_next(s, n, i, &cp);
        if (step == 0) fail("ERR_UTF8_INVALID");
        if (!is_ecma_ws(cp)) {
            if (!started) { first_non_ws = i; started = 1; }
            last_non_ws_end = i + step;
        }
        i += step;
    }
    if (!started) fail("ERR_EMPTY");
    u64 count = 0;
    i = first_non_ws;
    while (i < last_non_ws_end) {
        u32 cp = 0;
        u64 step = utf8_next(s, last_non_ws_end, i, &cp);
        if (step == 0) fail("ERR_UTF8_INVALID");
        count++;
        if (count > max_cp) fail("ERR_TOO_LONG");
        i += step;
    }
    ok("OK");
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) {
        if (!starts_with_ascii_ci("IMAGE/PNG", "image/")) fail("SELFTEST_FAIL");
        if (starts_with_ascii_ci("video/mp4", "image/")) fail("SELFTEST_FAIL");
        u64 v = 0;
        if (!parse_u64_strict("9007199254740991", &v, 0) || v != 9007199254740991ULL) fail("SELFTEST_FAIL");
        if (parse_u64_strict("9007199254740992", &v, 0)) fail("SELFTEST_FAIL");
        ok("SELFTEST_OK");
    }
    if (argc < 3) fail("USAGE");
    const char *mode = argv[1];
    if (streq(mode, "physical") && argc == 3) check_physical(argv[2]);
    if (streq(mode, "mime") && argc == 4) check_mime(argv[2], argv[3]);
    if (streq(mode, "pos-safe-int") && argc == 3) {
        u64 v = 0;
        if (parse_u64_strict(argv[2], &v, 0)) ok("OK");
        fail("ERR_POS_SAFE_INT");
    }
    if (streq(mode, "text-bounds") && argc == 4) check_text_bounds(argv[2], argv[3]);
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
