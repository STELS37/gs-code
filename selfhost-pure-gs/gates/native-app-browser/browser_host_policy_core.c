typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern i64 gs_sys_lstat(const char *path, void *statbuf);
extern void gs_sys_exit_group(i64 code) __attribute__((noreturn));

extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_close(i64 fd);

#define AT_FDCWD     (-100L)
#define O_RDONLY     0
#define O_DIRECTORY  0200000
#define O_NOFOLLOW   0400000
#define ELOOP_NEG    (-40L)

#define S_IFMT       0170000U
#define S_IFDIR      0040000U
#define S_IFLNK      0120000U

#define MAX_PATH     512
#define MAX_SEL      256
#define MIN_VP_DIM   100U
#define MAX_VP_W     7680U
#define MAX_VP_H     4320U
#define MIN_DPR      1U
#define MAX_DPR      4U
#define DEFAULT_WAIT_TIMEOUT_MS 12000U
#define DEFAULT_RETRY_DELAY_MS  50U
#define NUM_APPS     11

struct linux_stat_x86_64 { u8 raw[144]; };

static const char *const APP_NAMES[NUM_APPS] = {
    "adaptive", "affine", "compound", "curve", "designed-ledger",
    "flow", "ledger", "material", "raster", "synthesis", "vector"
};

static const char *const CDP_METHODS[] = {
    "Page.navigate",
    "Page.captureScreenshot",
    "Emulation.setDeviceMetricsOverride",
    "Emulation.setEmulatedMedia",
    "Runtime.evaluate",
    "Browser.close"
};

static u32 stat_mode(const struct linux_stat_x86_64 *st) {
    u32 v = 0;
    for (int i = 0; i < 4; i++) v |= ((u32)st->raw[24 + i]) << (i * 8);
    return v;
}

static u64 cstr_len(const char *s) { u64 n = 0; while (s[n]) n++; return n; }

static int cstr_eq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static int cstr_starts(const char *s, const char *p) {
    u64 i = 0;
    while (p[i]) {
        if (s[i] != p[i]) return 0;
        i++;
    }
    return 1;
}

static int cstr_contains(const char *s, const char *sub) {
    u64 ls = cstr_len(s), lsub = cstr_len(sub);
    if (lsub == 0 || lsub > ls) return 0;
    for (u64 i = 0; i + lsub <= ls; i++) {
        u64 j = 0;
        while (j < lsub && s[i + j] == sub[j]) j++;
        if (j == lsub) return 1;
    }
    return 0;
}

static void write_s(i64 fd, const char *s) { gs_sys_write_all(fd, s, cstr_len(s)); }

static void write_u64(i64 fd, u64 v) {
    char tmp[24], out[24];
    int n = 0;
    if (v == 0) tmp[n++] = '0';
    else while (v > 0) { tmp[n++] = (char)('0' + (v % 10)); v /= 10; }
    for (int i = 0; i < n; i++) out[i] = tmp[n - 1 - i];
    gs_sys_write_all(fd, out, (u64)n);
}

static void fail(i64 code, const char *msg) __attribute__((noreturn));
static void fail(i64 code, const char *msg) {
    write_s(2, "FAIL ");
    write_s(2, msg);
    write_s(2, "\n");
    gs_sys_exit_group(code);
}

static int has_dotdot_segment(const char *s) {
    u64 len = cstr_len(s);
    for (u64 i = 0; i < len; i++) {
        if (s[i] == '.' && s[i + 1] == '.') {
            int l = (i == 0 || s[i - 1] == '/');
            int r = (s[i + 2] == '\0' || s[i + 2] == '/');
            if (l && r) return 1;
        }
    }
    return 0;
}

static int has_ctrl(const char *s) {
    for (u64 i = 0; s[i]; i++) {
        unsigned char c = (unsigned char)s[i];
        if (c < 32 || c == 127) return 1;
    }
    return 0;
}

static int has_ctrl_or_ws(const char *s) {
    for (u64 i = 0; s[i]; i++) {
        unsigned char c = (unsigned char)s[i];
        if (c <= 32 || c == 127) return 1;
    }
    return 0;
}

static int parse_u32_strict(const char *s, u32 *out) {
    if (!s || !s[0]) return -1;
    u64 v = 0;
    for (u64 i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return -1;
        v = v * 10 + (u64)(s[i] - '0');
        if (v > 0xFFFFFFFFULL) return -1;
    }
    *out = (u32)v;
    return 0;
}

static int validate_app_name(const char *name) {
    for (int i = 0; i < NUM_APPS; i++) {
        if (cstr_eq(name, APP_NAMES[i])) return 0;
    }
    return -1;
}

static int validate_cdp_method(const char *m) {
    for (u64 i = 0; i < 6; i++) {
        if (cstr_eq(m, CDP_METHODS[i])) return 0;
    }
    return -1;
}

static int validate_origin(const char *url) {
    if (!url || !url[0] || has_ctrl_or_ws(url)) return -1;
    const char *prefix = "http://127.0.0.1:";
    if (!cstr_starts(url, prefix)) return -1;
    u64 i = cstr_len(prefix), v = 0, digits = 0;
    while (url[i] >= '0' && url[i] <= '9') {
        v = v * 10 + (u64)(url[i] - '0');
        digits++;
        if (digits > 5 || v > 65535ULL) return -1;
        i++;
    }
    if (digits == 0 || v == 0) return -1;
    if (url[i] == '\0') return 0;
    if (url[i] == '/' && url[i + 1] == '\0') return 0;
    return -1;
}

static int validate_selector(const char *sel) {
    if (!sel || !sel[0]) return -1;
    u64 n = cstr_len(sel);
    if (n >= MAX_SEL || has_ctrl(sel)) return -1;
    for (u64 i = 0; i < n; i++) {
        char c = sel[i];
        if (c == ';' || c == '`' || c == '$' || c == '<' || c == '\\') return -1;
    }
    if (cstr_contains(sel, "javascript:") || cstr_contains(sel, "data:") || cstr_contains(sel, "<script")) return -1;
    return 0;
}

static int validate_media(const char *name, const char *val) {
    if (cstr_eq(name, "prefers-color-scheme")) {
        return (cstr_eq(val, "dark") || cstr_eq(val, "light")) ? 0 : -1;
    }
    if (cstr_eq(name, "prefers-reduced-motion")) {
        return (cstr_eq(val, "reduce") || cstr_eq(val, "no-preference")) ? 0 : -1;
    }
    return -1;
}

static int validate_viewport(u32 w, u32 h, u32 dpr) {
    if (w < MIN_VP_DIM || w > MAX_VP_W) return -1;
    if (h < MIN_VP_DIM || h > MAX_VP_H) return -1;
    if (dpr < MIN_DPR || dpr > MAX_DPR) return -1;
    return 0;
}

static int validate_safe_path(const char *p) {
    if (!p || !p[0]) return -1;
    u64 n = cstr_len(p);
    if (n >= MAX_PATH || p[0] == '-' || has_ctrl_or_ws(p) || has_dotdot_segment(p)) return -1;
    for (u64 i = 0; i < n; i++) {
        char c = p[i];
        if (c == ';' || c == '|' || c == '&' || c == '$' || c == '`') return -1;
    }
    return 0;
}

static i64 check_profile_dir(const char *dir) {
    if (validate_safe_path(dir) != 0) return 3;
    struct linux_stat_x86_64 st;
    if (gs_sys_lstat(dir, &st) < 0) return 8;
    u32 fmt = stat_mode(&st) & S_IFMT;
    if (fmt == S_IFLNK) return 4;
    if (fmt != S_IFDIR) return 3;
    i64 dfd = gs_sys_openat(AT_FDCWD, dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW, 0);
    if (dfd == ELOOP_NEG) return 4;
    if (dfd < 0) return 8;
    gs_sys_close(dfd);
    return 0;
}

static int run_selftest(void) {
    int passed = 0, total = 0;
    for (int i = 0; i < NUM_APPS; i++) {
        total++; if (validate_app_name(APP_NAMES[i]) == 0) passed++;
    }
    total++; if (validate_app_name("unknown-app") != 0) passed++;

    total++; if (validate_cdp_method("Page.navigate") == 0) passed++;
    total++; if (validate_cdp_method("Page.captureScreenshot") == 0) passed++;
    total++; if (validate_cdp_method("Emulation.setDeviceMetricsOverride") == 0) passed++;
    total++; if (validate_cdp_method("Emulation.setEmulatedMedia") == 0) passed++;
    total++; if (validate_cdp_method("Runtime.evaluate") == 0) passed++;
    total++; if (validate_cdp_method("Target.createTarget") != 0) passed++;

    total++; if (validate_origin("http://127.0.0.1:8080") == 0) passed++;
    total++; if (validate_origin("http://127.0.0.1:43210/") == 0) passed++;
    total++; if (validate_origin("http://0.0.0.0:8080") != 0) passed++;
    total++; if (validate_origin("https://127.0.0.1:8080") != 0) passed++;
    total++; if (validate_origin("http://127.0.0.1:0") != 0) passed++;
    total++; if (validate_origin("http://127.0.0.1:8080/evil") != 0) passed++;

    total++; if (validate_selector("[data-field=balance] span") == 0) passed++;
    total++; if (validate_selector("[data-node=drawing] canvas[data-raster-kernel]") == 0) passed++;
    total++; if (validate_selector("javascript:alert(1)") != 0) passed++;
    total++; if (validate_selector("a;b") != 0) passed++;

    total++; if (validate_media("prefers-color-scheme", "dark") == 0) passed++;
    total++; if (validate_media("prefers-reduced-motion", "reduce") == 0) passed++;
    total++; if (validate_media("prefers-color-scheme", "neon") != 0) passed++;

    total++; if (validate_viewport(1280U, 720U, 2U) == 0) passed++;
    total++; if (validate_viewport(50U, 720U, 1U) != 0) passed++;

    write_s(1, "BROWSER_HOST_POLICY_SELFTEST=");
    write_s(1, (passed == total) ? "PASS" : "FAIL");
    write_s(1, " checks=");
    write_u64(1, (u64)passed);
    write_s(1, "/");
    write_u64(1, (u64)total);
    write_s(1, "\n");
    return (passed == total) ? 0 : 9;
}

static i64 gs_main(int argc, char **argv) {
    if (argc < 2 || !argv[1] || !argv[1][0]) fail(2, "ERR_USAGE");
    const char *cmd = argv[1];

    if (cstr_eq(cmd, "selftest")) {
        if (argc != 2) fail(2, "ERR_USAGE");
        return run_selftest();
    }
    if (cstr_eq(cmd, "list-apps")) {
        if (argc != 2) fail(2, "ERR_USAGE");
        for (int i = 0; i < NUM_APPS; i++) { write_s(1, APP_NAMES[i]); write_s(1, "\n"); }
        return 0;
    }
    if (cstr_eq(cmd, "constants")) {
        if (argc != 2) fail(2, "ERR_USAGE");
        write_s(1, "NUM_APPS="); write_u64(1, NUM_APPS); write_s(1, "\n");
        write_s(1, "DEFAULT_WAIT_TIMEOUT_MS="); write_u64(1, DEFAULT_WAIT_TIMEOUT_MS); write_s(1, "\n");
        write_s(1, "DEFAULT_RETRY_DELAY_MS="); write_u64(1, DEFAULT_RETRY_DELAY_MS); write_s(1, "\n");
        write_s(1, "MAX_VP_W="); write_u64(1, MAX_VP_W); write_s(1, "\n");
        write_s(1, "MAX_VP_H="); write_u64(1, MAX_VP_H); write_s(1, "\n");
        return 0;
    }
    if (cstr_eq(cmd, "validate-app")) {
        if (argc != 3) fail(2, "ERR_USAGE");
        if (validate_app_name(argv[2]) != 0) fail(5, "ERR_INVALID_APP");
        write_s(1, "OK\n"); return 0;
    }
    if (cstr_eq(cmd, "validate-cdp-method")) {
        if (argc != 3) fail(2, "ERR_USAGE");
        if (validate_cdp_method(argv[2]) != 0) fail(5, "ERR_INVALID_CDP_METHOD");
        write_s(1, "OK\n"); return 0;
    }
    if (cstr_eq(cmd, "validate-origin")) {
        if (argc != 3) fail(2, "ERR_USAGE");
        if (validate_origin(argv[2]) != 0) fail(6, "ERR_INVALID_ORIGIN");
        write_s(1, "OK\n"); return 0;
    }
    if (cstr_eq(cmd, "validate-selector")) {
        if (argc != 3) fail(2, "ERR_USAGE");
        if (validate_selector(argv[2]) != 0) fail(7, "ERR_INVALID_SELECTOR");
        write_s(1, "OK\n"); return 0;
    }
    if (cstr_eq(cmd, "validate-media")) {
        if (argc != 4) fail(2, "ERR_USAGE");
        if (validate_media(argv[2], argv[3]) != 0) fail(5, "ERR_INVALID_MEDIA");
        write_s(1, "OK\n"); return 0;
    }
    if (cstr_eq(cmd, "validate-viewport")) {
        if (argc != 5) fail(2, "ERR_USAGE");
        u32 w = 0, h = 0, d = 0;
        if (parse_u32_strict(argv[2], &w) != 0 || parse_u32_strict(argv[3], &h) != 0 || parse_u32_strict(argv[4], &d) != 0) fail(2, "ERR_INVALID_NUM");
        if (validate_viewport(w, h, d) != 0) fail(5, "ERR_INVALID_VIEWPORT");
        write_s(1, "OK\n"); return 0;
    }
    if (cstr_eq(cmd, "check-profile-dir")) {
        if (argc != 3) fail(2, "ERR_USAGE");
        i64 rc = check_profile_dir(argv[2]);
        if (rc != 0) fail(rc, "ERR_PROFILE_DIR");
        write_s(1, "OK\n"); return 0;
    }
    fail(2, "ERR_UNKNOWN_CMD");
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "xor %%rbp, %%rbp\n"
        "mov (%%rsp), %%rdi\n"
        "lea 8(%%rsp), %%rsi\n"
        "and $-16, %%rsp\n"
        "call %P0\n"
        "mov %%rax, %%rdi\n"
        "call %P1\n"
        :
        : "i"(gs_main), "i"(gs_sys_exit_group)
        : "memory"
    );
}
