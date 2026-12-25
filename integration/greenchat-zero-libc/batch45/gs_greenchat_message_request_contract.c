/*
 * Standalone zero-libc ELF64 kernel for GreenChat message_request_contract.ts
 * (batch45 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/message-request-contract.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned char u8;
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

static u8 ascii_lower(u8 c) { return (c >= 'A' && c <= 'Z') ? (u8)(c + 32) : c; }
static int starts_with_ci(const char *s, const char *pfx) {
    for (u64 i = 0; pfx[i]; i++) {
        if (s[i] == '\0') return 0;
        if (ascii_lower((u8)s[i]) != (u8)pfx[i]) return 0;
    }
    return 1;
}

static int msg_kind_mime_check(const char *kind, const char *mime) {
    if (streq(kind, "photo") && !starts_with_ci(mime, "image/")) return 1;
    if (streq(kind, "video") && !starts_with_ci(mime, "video/")) return 2;
    if (streq(kind, "voice") && !starts_with_ci(mime, "audio/")) return 3;
    if (streq(kind, "audio") && !starts_with_ci(mime, "audio/")) return 4;
    return 0;
}

static int msg_physical_kind(const char *kind) {
    if (streq(kind, "note") || streq(kind, "contact") || streq(kind, "location")) return 1;
    if (streq(kind, "audio")) return 2;
    return 0;
}

static int is_ascii_ws(u8 c) {
    return c == 9 || c == 10 || c == 11 || c == 12 || c == 13 || c == 32;
}

static i64 msg_token_bounds(const char *s, i64 mode) {
    u64 n = gs_cstr_len(s);
    if (n > 1048575ULL) return -1;
    i64 st = -1;
    for (u64 i = 0; i < n; i++) {
        if (st < 0 && !is_ascii_ws((u8)s[i])) st = (i64)i;
    }
    if (st < 0) return mode == 1 ? -1 : 0;
    i64 en = 0;
    for (u64 i = 0; i < n; i++) {
        if (!is_ascii_ws((u8)s[i])) en = (i64)(i + 1);
    }
    i64 m = en - st;
    if (mode == 1 && (m < 1 || m > 64)) return -1;
    return st * 1048576LL + en;
}

static int run_selftest(void) {
    if (msg_kind_mime_check("photo", "IMAGE/png") != 0) return 1;
    if (msg_kind_mime_check("photo", "video/mp4") != 1) return 1;
    if (msg_kind_mime_check("voice", "text/plain") != 3) return 1;
    if (msg_physical_kind("note") != 1 || msg_physical_kind("audio") != 2 || msg_physical_kind("photo") != 0) return 1;
    if (msg_token_bounds("  abc ", 0) != 2 * 1048576LL + 5) return 1;
    if (msg_token_bounds("   ", 1) != -1) return 1;
    out_str("SELFTEST_OK=6/6\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 4 && streq(argv[1], "mime")) {
        int code = msg_kind_mime_check(argv[2], argv[3]);
        out_i64(code); out_str("\n");
        return code == 0 ? 0 : 1;
    }
    if (argc == 3 && streq(argv[1], "phys")) {
        out_i64(msg_physical_kind(argv[2])); out_str("\n");
        return 0;
    }
    if (argc == 4 && streq(argv[1], "bounds")) {
        i64 mode = 0;
        if (!parse_i64(argv[2], &mode)) { out_str("ERR_INT\n"); return 2; }
        i64 r = msg_token_bounds(argv[3], mode);
        out_i64(r); out_str("\n");
        return r >= 0 ? 0 : 1;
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
