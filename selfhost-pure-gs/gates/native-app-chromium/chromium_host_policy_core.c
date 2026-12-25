typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern i64 gs_sys_lstat(const char *path, void *statbuf);
extern void gs_sys_exit_group(i64 code) __attribute__((noreturn));

extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);

#define AT_FDCWD     (-100L)
#define O_RDONLY     0
#define O_DIRECTORY  0200000
#define O_NOFOLLOW   0400000
#define ELOOP_NEG    (-40L)

#define S_IFMT       0170000U
#define S_IFDIR      0040000U
#define S_IFREG      0100000U
#define S_IFLNK      0120000U

#define MAX_PROFILE  512
#define MAX_PATH     1024
#define MAX_URL      512

#define DEFAULT_UNTIL_TIMEOUT_MS   12000U
#define DEFAULT_POLL_INTERVAL_MS   50U
#define DEFAULT_CDP_CMD_TIMEOUT_MS 10000U
#define DEFAULT_CLOSE_GRACE_MS     2000U
#define DEFAULT_POST_KILL_DELAY_MS 150U
#define STDERR_TAIL_MAX_BYTES      6000U
#define BROWSER_CLOSE_ID           2147483647U

struct linux_stat_x86_64 { u8 raw[144]; };

static u32 stat_mode(const struct linux_stat_x86_64 *st) {
    u32 v = 0;
    for (int i = 0; i < 4; i++) v |= ((u32)st->raw[24 + i]) << (i * 8);
    return v;
}

static u64 cstr_len(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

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

static void write_s(i64 fd, const char *s) {
    gs_sys_write_all(fd, s, cstr_len(s));
}

static void write_u64(i64 fd, u64 v) {
    char tmp[24], out[24];
    int n = 0;
    if (v == 0) {
        tmp[n++] = '0';
    } else {
        while (v > 0) {
            tmp[n++] = (char)('0' + (v % 10));
            v /= 10;
        }
    }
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
            int left_ok = (i == 0 || s[i - 1] == '/');
            int right_ok = (s[i + 2] == '\0' || s[i + 2] == '/');
            if (left_ok && right_ok) return 1;
        }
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

static int validate_profile(const char *p) {
    if (!p || !p[0]) return -1;
    u64 n = cstr_len(p);
    if (n >= MAX_PROFILE) return -1;
    if (p[0] == '-') return -1;
    if (has_ctrl_or_ws(p)) return -1;
    if (has_dotdot_segment(p)) return -1;
    for (u64 i = 0; i < n; i++) {
        char c = p[i];
        if (c == ';' || c == '|' || c == '&' || c == '$' || c == '`') return -1;
    }
    return 0;
}

static int is_allowed_bin_name(const char *name) {
    return cstr_eq(name, "chromium") ||
           cstr_eq(name, "chromium-browser") ||
           cstr_eq(name, "google-chrome") ||
           cstr_eq(name, "google-chrome-stable");
}

static int validate_binary(const char *bin, const char **resolved_out) {
    if (!bin || !bin[0]) {
        if (resolved_out) *resolved_out = "chromium";
        return 0;
    }
    u64 n = cstr_len(bin);
    if (n >= MAX_PATH) return -1;
    if (has_ctrl_or_ws(bin)) return -1;
    if (has_dotdot_segment(bin)) return -1;
    for (u64 i = 0; i < n; i++) {
        char c = bin[i];
        if (c == ';' || c == '|' || c == '&' || c == '$' || c == '`' || c == '<' || c == '>') return -1;
    }
    const char *base = bin;
    int has_slash = 0;
    for (u64 i = 0; i < n; i++) {
        if (bin[i] == '/') {
            has_slash = 1;
            base = bin + i + 1;
        }
    }
    if (has_slash && bin[0] != '/') return -1;
    if (!base[0] || !is_allowed_bin_name(base)) return -1;
    if (resolved_out) *resolved_out = bin;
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

static int parse_port(const char *raw, u32 *port_out) {
    if (!raw || !raw[0]) return -1;
    u64 v = 0;
    u64 digits = 0;
    for (u64 i = 0; raw[i]; i++) {
        char c = raw[i];
        if (c == '\n' || c == '\r') break;
        if (c < '0' || c > '9') return -1;
        v = v * 10 + (u64)(c - '0');
        digits++;
        if (digits > 5 || v > 65535ULL) return -1;
    }
    if (digits == 0 || v == 0 || v > 65535ULL) return -1;
    *port_out = (u32)v;
    return 0;
}

static int validate_ws_url(const char *url, u32 expected_port) {
    if (!url || expected_port == 0 || expected_port > 65535U) return -1;
    u64 n = cstr_len(url);
    if (n == 0 || n >= MAX_URL) return -1;
    if (has_ctrl_or_ws(url)) return -1;
    const char *prefix = "ws://127.0.0.1:";
    if (!cstr_starts(url, prefix)) return -1;
    u64 i = cstr_len(prefix);
    u64 v = 0, digits = 0;
    while (url[i] >= '0' && url[i] <= '9') {
        v = v * 10 + (u64)(url[i] - '0');
        digits++;
        if (digits > 5 || v > 65535ULL) return -1;
        i++;
    }
    if (digits == 0 || (u32)v != expected_port) return -1;
    const char *rest = url + i;
    if (!cstr_starts(rest, "/devtools/page/") && !cstr_starts(rest, "/devtools/browser/")) return -1;
    u64 tail_pos = cstr_starts(rest, "/devtools/page/") ? 15 : 18;
    if (!rest[tail_pos]) return -1;
    for (u64 j = 0; rest[j]; j++) {
        if (rest[j] == '@') return -1;
    }
    if (has_dotdot_segment(rest)) return -1;
    return 0;
}

static void emit_launch_args(i64 fd, const char *profile, u32 uid) {
    static const char *const base_args[] = {
        "--headless",
        "--disable-gpu",
        "--disable-dev-shm-usage",
        "--disable-background-networking",
        "--disable-breakpad",
        "--disable-crash-reporter",
        "--no-first-run",
        "--no-default-browser-check",
        "--remote-debugging-port=0",
        "--remote-debugging-address=127.0.0.1"
    };
    for (u64 i = 0; i < 10; i++) {
        write_s(fd, base_args[i]);
        write_s(fd, "\n");
    }
    write_s(fd, "--user-data-dir=");
    write_s(fd, profile);
    write_s(fd, "\n");
    if (uid == 0) {
        write_s(fd, "--no-sandbox\n");
    }
    write_s(fd, "about:blank\n");
}

static i64 check_profile_port(const char *profile_dir, u32 *port_out) {
    if (validate_profile(profile_dir) != 0) return 3;
    struct linux_stat_x86_64 st;
    if (gs_sys_lstat(profile_dir, &st) < 0) return 8;
    u32 fmt = stat_mode(&st) & S_IFMT;
    if (fmt == S_IFLNK) return 4;
    if (fmt != S_IFDIR) return 3;

    i64 dfd = gs_sys_openat(AT_FDCWD, profile_dir, O_RDONLY | O_DIRECTORY | O_NOFOLLOW, 0);
    if (dfd == ELOOP_NEG) return 4;
    if (dfd < 0) return 8;

    i64 ffd = gs_sys_openat(dfd, "DevToolsActivePort", O_RDONLY | O_NOFOLLOW, 0);
    if (ffd == ELOOP_NEG) {
        gs_sys_close(dfd);
        return 4;
    }
    if (ffd < 0) {
        gs_sys_close(dfd);
        return 8;
    }
    char buf[128];
    i64 r = gs_sys_read(ffd, buf, sizeof(buf) - 1);
    gs_sys_close(ffd);
    gs_sys_close(dfd);
    if (r <= 0) return 6;
    buf[r] = '\0';
    if (parse_port(buf, port_out) != 0) return 6;
    return 0;
}

static int run_selftest(void) {
    int passed = 0, total = 0;
    const char *res = (const char *)0;
    u32 port = 0;

    total++; if (validate_profile("/tmp/gs-prof") == 0) passed++;
    total++; if (validate_profile("") != 0) passed++;
    total++; if (validate_profile("--evil") != 0) passed++;
    total++; if (validate_profile("/tmp/../etc") != 0) passed++;
    total++; if (validate_profile("/tmp/a b") != 0) passed++;
    total++; if (validate_profile("/tmp/a;id") != 0) passed++;

    total++; if (validate_binary("", &res) == 0 && cstr_eq(res, "chromium")) passed++;
    total++; if (validate_binary("chromium", &res) == 0) passed++;
    total++; if (validate_binary("/usr/bin/google-chrome", &res) == 0) passed++;
    total++; if (validate_binary("sh", &res) != 0) passed++;
    total++; if (validate_binary("bin/chromium", &res) != 0) passed++;
    total++; if (validate_binary("/usr/bin/../bin/chromium", &res) != 0) passed++;

    total++; if (parse_port("9222\n/devtools/browser/abc", &port) == 0 && port == 9222U) passed++;
    total++; if (parse_port("1", &port) == 0 && port == 1U) passed++;
    total++; if (parse_port("65535", &port) == 0 && port == 65535U) passed++;
    total++; if (parse_port("0", &port) != 0) passed++;
    total++; if (parse_port("65536", &port) != 0) passed++;
    total++; if (parse_port("9222abc", &port) != 0) passed++;
    total++; if (parse_port("", &port) != 0) passed++;

    total++; if (validate_ws_url("ws://127.0.0.1:9222/devtools/page/ABCD", 9222U) == 0) passed++;
    total++; if (validate_ws_url("ws://127.0.0.1:9222/devtools/browser/XYZ", 9222U) == 0) passed++;
    total++; if (validate_ws_url("ws://127.0.0.1:9223/devtools/page/ABCD", 9222U) != 0) passed++;
    total++; if (validate_ws_url("ws://0.0.0.0:9222/devtools/page/ABCD", 9222U) != 0) passed++;
    total++; if (validate_ws_url("wss://127.0.0.1:9222/devtools/page/ABCD", 9222U) != 0) passed++;
    total++; if (validate_ws_url("ws://127.0.0.1:9222/devtools/page/../x", 9222U) != 0) passed++;
    total++; if (validate_ws_url("ws://127.0.0.1:9222/devtools/page/a@b", 9222U) != 0) passed++;

    write_s(1, "CHROMIUM_HOST_POLICY_SELFTEST=");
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
    if (cstr_eq(cmd, "constants")) {
        if (argc != 2) fail(2, "ERR_USAGE");
        write_s(1, "DEFAULT_UNTIL_TIMEOUT_MS="); write_u64(1, DEFAULT_UNTIL_TIMEOUT_MS); write_s(1, "\n");
        write_s(1, "DEFAULT_POLL_INTERVAL_MS="); write_u64(1, DEFAULT_POLL_INTERVAL_MS); write_s(1, "\n");
        write_s(1, "DEFAULT_CDP_CMD_TIMEOUT_MS="); write_u64(1, DEFAULT_CDP_CMD_TIMEOUT_MS); write_s(1, "\n");
        write_s(1, "DEFAULT_CLOSE_GRACE_MS="); write_u64(1, DEFAULT_CLOSE_GRACE_MS); write_s(1, "\n");
        write_s(1, "DEFAULT_POST_KILL_DELAY_MS="); write_u64(1, DEFAULT_POST_KILL_DELAY_MS); write_s(1, "\n");
        write_s(1, "STDERR_TAIL_MAX_BYTES="); write_u64(1, STDERR_TAIL_MAX_BYTES); write_s(1, "\n");
        write_s(1, "BROWSER_CLOSE_ID="); write_u64(1, BROWSER_CLOSE_ID); write_s(1, "\n");
        return 0;
    }
    if (cstr_eq(cmd, "launch-args")) {
        if (argc != 4) fail(2, "ERR_USAGE");
        u32 uid = 0;
        if (validate_profile(argv[2]) != 0) fail(3, "ERR_INVALID_PROFILE");
        if (parse_u32_strict(argv[3], &uid) != 0) fail(2, "ERR_INVALID_UID");
        emit_launch_args(1, argv[2], uid);
        return 0;
    }
    if (cstr_eq(cmd, "validate-binary")) {
        if (argc != 3) fail(2, "ERR_USAGE");
        const char *resolved = (const char *)0;
        if (validate_binary(argv[2], &resolved) != 0) fail(5, "ERR_INVALID_BINARY");
        write_s(1, "OK ");
        write_s(1, resolved);
        write_s(1, "\n");
        return 0;
    }
    if (cstr_eq(cmd, "parse-port")) {
        if (argc != 3) fail(2, "ERR_USAGE");
        u32 port = 0;
        if (parse_port(argv[2], &port) != 0) fail(6, "ERR_INVALID_PORT");
        write_s(1, "OK ");
        write_u64(1, (u64)port);
        write_s(1, " http://127.0.0.1:");
        write_u64(1, (u64)port);
        write_s(1, "/json/list\n");
        return 0;
    }
    if (cstr_eq(cmd, "validate-ws")) {
        if (argc != 4) fail(2, "ERR_USAGE");
        u32 port = 0;
        if (parse_port(argv[3], &port) != 0) fail(6, "ERR_INVALID_PORT");
        if (validate_ws_url(argv[2], port) != 0) fail(7, "ERR_INVALID_WS_URL");
        write_s(1, "OK\n");
        return 0;
    }
    if (cstr_eq(cmd, "check-profile-port")) {
        if (argc != 3) fail(2, "ERR_USAGE");
        u32 port = 0;
        i64 rc = check_profile_port(argv[2], &port);
        if (rc != 0) fail(rc, "ERR_PROFILE_PORT");
        write_s(1, "OK ");
        write_u64(1, (u64)port);
        write_s(1, " http://127.0.0.1:");
        write_u64(1, (u64)port);
        write_s(1, "/json/list\n");
        return 0;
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
