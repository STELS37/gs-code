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
#define MIN_WIN_DIM  64U
#define MAX_WIN_W    7680U
#define MAX_WIN_H    4320U
#define DEFAULT_STEP_TIMEOUT_MS 10000U
#define NUM_SCENARIOS 8

struct linux_stat_x86_64 { u8 raw[144]; };

struct desktop_scenario {
    const char *target;
    const char *model;
    const char *store;
    const char *renderer_arg;
    u32 rev;
    const char *expect_state;
};

static const struct desktop_scenario SCENARIOS[NUM_SCENARIOS] = {
    { "native-tk",           "examples/native-ledger-app.gs",       "state.sqlite",     "default",   3U, "balance=117000,savings=83000,frozen=false" },
    { "native-tk-vector",    "examples/native-vector-app.gs",       "vector.sqlite",    "vector",    9U, "level=100,live=true" },
    { "native-tk-affine",    "examples/native-affine-app.gs",       "affine.sqlite",    "affine",    7U, "shift=100,reach=120,reflected=true" },
    { "native-tk-material",  "examples/native-material-app.gs",     "material.sqlite",  "material",  4U, "alpha=999,endpoint=40,reach=160" },
    { "native-tk-curve",     "examples/native-curve-app.gs",        "curve.sqlite",     "curve",     3U, "reach=180,pose=20,alpha=128" },
    { "native-tk-path",      "examples/native-path-app.gs",         "path.sqlite",      "path",      3U, "bend=180,alpha=128,shift=8" },
    { "native-tk-flow",      "examples/native-ledger-flow.gs",      "flow.sqlite",      "flow",      3U, "balance=117500,savings=82500,frozen=false" },
    { "native-tk-synthesis", "examples/native-ledger-synthesis.gs", "synthesis.sqlite", "synthesis", 3U, "balance=117500,savings=82500,frozen=false" }
};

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

static int validate_safe_path(const char *p) {
    if (!p || !p[0]) return -1;
    u64 n = cstr_len(p);
    if (n >= MAX_PATH) return -1;
    if (p[0] == '-') return -1;
    if (has_ctrl_or_ws(p)) return -1;
    if (has_dotdot_segment(p)) return -1;
    for (u64 i = 0; i < n; i++) {
        char c = p[i];
        if (c == ';' || c == '|' || c == '&' || c == '$' || c == '`' || c == '<' || c == '>') return -1;
    }
    return 0;
}

static int validate_renderer_arg(const char *arg) {
    if (!arg || !arg[0]) return 0;
    for (int i = 0; i < NUM_SCENARIOS; i++) {
        if (cstr_eq(arg, SCENARIOS[i].renderer_arg)) return 0;
    }
    return -1;
}

static int find_scenario(const char *target) {
    for (int i = 0; i < NUM_SCENARIOS; i++) {
        if (cstr_eq(target, SCENARIOS[i].target)) return i;
    }
    return -1;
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

static int validate_display(const char *d) {
    if (!d || d[0] != ':') return -1;
    u64 i = 1, digits = 0;
    while (d[i] >= '0' && d[i] <= '9') {
        digits++;
        if (digits > 5) return -1;
        i++;
    }
    if (digits == 0) return -1;
    if (d[i] == '\0') return 0;
    if (d[i] != '.') return -1;
    i++;
    u64 sdigits = 0;
    while (d[i] >= '0' && d[i] <= '9') {
        sdigits++;
        if (sdigits > 3) return -1;
        i++;
    }
    return (sdigits > 0 && d[i] == '\0') ? 0 : -1;
}

static int validate_geometry(u32 w, u32 h) {
    if (w < MIN_WIN_DIM || w > MAX_WIN_W) return -1;
    if (h < MIN_WIN_DIM || h > MAX_WIN_H) return -1;
    return 0;
}

static i64 check_store_dir(const char *dir) {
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

static int verify_scenario(const char *target, u32 rev, const char *state_kv) {
    int idx = find_scenario(target);
    if (idx < 0) return 5;
    if (SCENARIOS[idx].rev != rev) return 6;
    if (!cstr_eq(SCENARIOS[idx].expect_state, state_kv)) return 7;
    return 0;
}

static int run_selftest(void) {
    int passed = 0, total = 0;
    /* All 8 scenarios exact match */
    for (int i = 0; i < NUM_SCENARIOS; i++) {
        total++;
        if (verify_scenario(SCENARIOS[i].target, SCENARIOS[i].rev, SCENARIOS[i].expect_state) == 0) passed++;
    }
    /* Negative scenario checks */
    total++; if (verify_scenario("native-tk-unknown", 3U, "") == 5) passed++;
    total++; if (verify_scenario("native-tk", 4U, "balance=117000,savings=83000,frozen=false") == 6) passed++;
    total++; if (verify_scenario("native-tk", 3U, "balance=120000,savings=80000,frozen=false") == 7) passed++;
    /* Renderer arg allowlist */
    total++; if (validate_renderer_arg("") == 0) passed++;
    total++; if (validate_renderer_arg("default") == 0) passed++;
    total++; if (validate_renderer_arg("vector") == 0) passed++;
    total++; if (validate_renderer_arg("synthesis") == 0) passed++;
    total++; if (validate_renderer_arg("--shell") != 0) passed++;
    total++; if (validate_renderer_arg("evil") != 0) passed++;
    /* Path policy */
    total++; if (validate_safe_path("/tmp/gs-desktop-abc/state.sqlite") == 0) passed++;
    total++; if (validate_safe_path("") != 0) passed++;
    total++; if (validate_safe_path("-rf") != 0) passed++;
    total++; if (validate_safe_path("/tmp/../etc/passwd") != 0) passed++;
    total++; if (validate_safe_path("/tmp/a;id") != 0) passed++;
    total++; if (validate_safe_path("/tmp/a b") != 0) passed++;
    /* Display policy */
    total++; if (validate_display(":0") == 0) passed++;
    total++; if (validate_display(":99.0") == 0) passed++;
    total++; if (validate_display("evil:0") != 0) passed++;
    total++; if (validate_display(":") != 0) passed++;
    total++; if (validate_display(":0.") != 0) passed++;
    /* Geometry policy */
    total++; if (validate_geometry(800U, 600U) == 0) passed++;
    total++; if (validate_geometry(64U, 64U) == 0) passed++;
    total++; if (validate_geometry(32U, 600U) != 0) passed++;
    total++; if (validate_geometry(800U, 9999U) != 0) passed++;

    write_s(1, "DESKTOP_HOST_POLICY_SELFTEST=");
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
    if (cstr_eq(cmd, "list-scenarios")) {
        if (argc != 2) fail(2, "ERR_USAGE");
        for (int i = 0; i < NUM_SCENARIOS; i++) {
            write_s(1, SCENARIOS[i].target);
            write_s(1, " rev=");
            write_u64(1, (u64)SCENARIOS[i].rev);
            write_s(1, " arg=");
            write_s(1, SCENARIOS[i].renderer_arg);
            write_s(1, " store=");
            write_s(1, SCENARIOS[i].store);
            write_s(1, " model=");
            write_s(1, SCENARIOS[i].model);
            write_s(1, "\n");
        }
        return 0;
    }
    if (cstr_eq(cmd, "constants")) {
        if (argc != 2) fail(2, "ERR_USAGE");
        write_s(1, "NUM_SCENARIOS="); write_u64(1, NUM_SCENARIOS); write_s(1, "\n");
        write_s(1, "MIN_WIN_DIM="); write_u64(1, MIN_WIN_DIM); write_s(1, "\n");
        write_s(1, "MAX_WIN_W="); write_u64(1, MAX_WIN_W); write_s(1, "\n");
        write_s(1, "MAX_WIN_H="); write_u64(1, MAX_WIN_H); write_s(1, "\n");
        write_s(1, "DEFAULT_STEP_TIMEOUT_MS="); write_u64(1, DEFAULT_STEP_TIMEOUT_MS); write_s(1, "\n");
        return 0;
    }
    if (cstr_eq(cmd, "validate-renderer-arg")) {
        if (argc != 3) fail(2, "ERR_USAGE");
        if (validate_renderer_arg(argv[2]) != 0) fail(5, "ERR_INVALID_RENDERER_ARG");
        write_s(1, "OK\n");
        return 0;
    }
    if (cstr_eq(cmd, "validate-path")) {
        if (argc != 3) fail(2, "ERR_USAGE");
        if (validate_safe_path(argv[2]) != 0) fail(3, "ERR_INVALID_PATH");
        write_s(1, "OK\n");
        return 0;
    }
    if (cstr_eq(cmd, "validate-display")) {
        if (argc != 3) fail(2, "ERR_USAGE");
        if (validate_display(argv[2]) != 0) fail(5, "ERR_INVALID_DISPLAY");
        write_s(1, "OK\n");
        return 0;
    }
    if (cstr_eq(cmd, "validate-geometry")) {
        if (argc != 4) fail(2, "ERR_USAGE");
        u32 w = 0, h = 0;
        if (parse_u32_strict(argv[2], &w) != 0 || parse_u32_strict(argv[3], &h) != 0) fail(2, "ERR_INVALID_DIM");
        if (validate_geometry(w, h) != 0) fail(5, "ERR_INVALID_GEOMETRY");
        write_s(1, "OK\n");
        return 0;
    }
    if (cstr_eq(cmd, "verify-scenario")) {
        if (argc != 5) fail(2, "ERR_USAGE");
        u32 rev = 0;
        if (parse_u32_strict(argv[3], &rev) != 0) fail(2, "ERR_INVALID_REV");
        int rc = verify_scenario(argv[2], rev, argv[4]);
        if (rc != 0) fail(rc, "ERR_SCENARIO_MISMATCH");
        write_s(1, "OK\n");
        return 0;
    }
    if (cstr_eq(cmd, "check-store-dir")) {
        if (argc != 3) fail(2, "ERR_USAGE");
        i64 rc = check_store_dir(argv[2]);
        if (rc != 0) fail(rc, "ERR_STORE_DIR");
        write_s(1, "OK\n");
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
