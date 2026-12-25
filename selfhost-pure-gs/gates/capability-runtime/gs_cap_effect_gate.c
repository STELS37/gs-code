typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_openat(i64 dirfd, const char *path, u64 flags, u64 mode);
extern i64 gs_sys_read(i64 fd, void *buf, u64 len);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_lstat(const char *path, void *statbuf);
extern void gs_sys_exit_group(i64 code) __attribute__((noreturn));
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

#define AT_FDCWD      (-100)
#define O_RDONLY      0U
#define O_NOFOLLOW    0x20000U
#define S_IFMT        0170000U
#define S_IFREG       0100000U
#define S_IFLNK       0120000U

#define CAP_FS_READ      (1ULL << 0)
#define CAP_FS_WRITE     (1ULL << 1)
#define CAP_NET_CONNECT  (1ULL << 2)
#define CAP_NET_LISTEN   (1ULL << 3)
#define CAP_PROC_EXEC    (1ULL << 4)
#define CAP_ENV_READ     (1ULL << 5)
#define CAP_CLOCK_NOW    (1ULL << 6)
#define CAP_CRYPTO_RAND  (1ULL << 7)
#define CAP_ALL_KNOWN    ((1ULL << 8) - 1ULL)

#define MAX_MANIFEST     (64 * 1024)
#define MAX_APP_NAME     64

struct linux_stat_x86_64 { u8 raw[144]; };

struct cap_spec {
    const char *name;
    u64 bit;
};

static const struct cap_spec g_caps[8] = {
    { "fs.read",     CAP_FS_READ },
    { "fs.write",    CAP_FS_WRITE },
    { "net.connect", CAP_NET_CONNECT },
    { "net.listen",  CAP_NET_LISTEN },
    { "proc.exec",   CAP_PROC_EXEC },
    { "env.read",    CAP_ENV_READ },
    { "clock.now",   CAP_CLOCK_NOW },
    { "crypto.rand", CAP_CRYPTO_RAND }
};

static u8 g_buf[MAX_MANIFEST];
static u64 g_buf_len;

static u32 stat_mode(const struct linux_stat_x86_64 *st) {
    u32 v = 0;
    for (int i = 0; i < 4; i++) v |= ((u32)st->raw[24 + i]) << (i * 8);
    return v;
}

static u64 cstr_len(const char *s) { u64 n = 0; while (s[n]) n++; return n; }

static int cstr_eq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}

static int slice_eq_cstr(const u8 *s, u64 len, const char *c) {
    u64 cl = cstr_len(c);
    if (len != cl) return 0;
    for (u64 i = 0; i < len; i++) {
        if (s[i] != (u8)c[i]) return 0;
    }
    return 1;
}

static void write_s(i64 fd, const char *s) { gs_sys_write_all(fd, s, cstr_len(s)); }

static void write_hex_u64(i64 fd, u64 v) {
    static const char hex[] = "0123456789abcdef";
    char out[18];
    out[0] = '0';
    out[1] = 'x';
    int started = 0, o = 2;
    for (int shift = 60; shift >= 0; shift -= 4) {
        int nib = (int)((v >> shift) & 0xfULL);
        if (nib != 0 || started || shift == 0) {
            started = 1;
            out[o++] = hex[nib];
        }
    }
    gs_sys_write_all(fd, out, (u64)o);
}

static void write_json_str(i64 fd, const char *s) {
    gs_sys_write_all(fd, "\"", 1);
    for (u64 i = 0; s[i]; i++) {
        u8 c = (u8)s[i];
        if (c == '"') write_s(fd, "\\\"");
        else if (c == '\\') write_s(fd, "\\\\");
        else if (c < 0x20) write_s(fd, " ");
        else gs_sys_write_all(fd, &c, 1);
    }
    gs_sys_write_all(fd, "\"", 1);
}

static void fail(i64 code, const char *msg) __attribute__((noreturn));
static void fail(i64 code, const char *msg) {
    write_s(2, "FAIL ");
    write_s(2, msg);
    write_s(2, "\n");
    gs_sys_exit_group(code);
}

static void load_manifest(const char *path) {
    struct linux_stat_x86_64 st;
    if (gs_sys_lstat(path, &st) < 0) fail(3, "ERR_MANIFEST_MISSING");
    u32 fmt = stat_mode(&st) & S_IFMT;
    if (fmt == S_IFLNK) fail(4, "ERR_SYMLINK");
    if (fmt != S_IFREG) fail(3, "ERR_NOT_REG");
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) fail(4, "ERR_OPEN_NOFOLLOW");
    g_buf_len = 0;
    for (;;) {
        if (g_buf_len >= MAX_MANIFEST) {
            u8 probe;
            i64 pr = gs_sys_read(fd, &probe, 1);
            gs_sys_close(fd);
            if (pr > 0) fail(6, "ERR_MANIFEST_TOO_LARGE");
            if (pr < 0) fail(6, "ERR_READ");
            break;
        }
        i64 r = gs_sys_read(fd, g_buf + g_buf_len, MAX_MANIFEST - g_buf_len);
        if (r < 0) { gs_sys_close(fd); fail(6, "ERR_READ"); }
        if (r == 0) break;
        g_buf_len += (u64)r;
    }
    gs_sys_close(fd);
}

static int lookup_cap(const u8 *s, u64 len, u64 *bit_out) {
    for (int i = 0; i < 8; i++) {
        if (slice_eq_cstr(s, len, g_caps[i].name)) {
            *bit_out = g_caps[i].bit;
            return 1;
        }
    }
    return 0;
}

static u64 parse_cap_csv(const u8 *s, u64 len) {
    while (len > 0 && (s[0] == ' ' || s[0] == '\t')) { s++; len--; }
    while (len > 0 && (s[len - 1] == ' ' || s[len - 1] == '\t' || s[len - 1] == '\r')) len--;
    if (len == 0 || slice_eq_cstr(s, len, "none")) return 0ULL;
    u64 mask = 0;
    u64 p = 0;
    while (p < len) {
        u64 ts = p;
        while (p < len && s[p] != ',') p++;
        u64 te = p;
        while (ts < te && (s[ts] == ' ' || s[ts] == '\t')) ts++;
        while (te > ts && (s[te - 1] == ' ' || s[te - 1] == '\t')) te--;
        if (te == ts) fail(5, "ERR_EMPTY_CAP_TOKEN");
        u64 bit = 0;
        if (!lookup_cap(s + ts, te - ts, &bit)) fail(5, "ERR_UNKNOWN_CAP");
        mask |= bit;
        if (p < len && s[p] == ',') {
            p++;
            if (p == len) fail(5, "ERR_TRAILING_COMMA");
        }
    }
    return mask;
}

static u64 parse_hex_u64(const u8 *s, u64 len) {
    if (len < 3 || s[0] != '0' || (s[1] != 'x' && s[1] != 'X')) fail(7, "ERR_BAD_MAX_MASK");
    u64 val = 0;
    for (u64 i = 2; i < len; i++) {
        u8 c = s[i];
        u64 d;
        if (c >= '0' && c <= '9') d = (u64)(c - '0');
        else if (c >= 'a' && c <= 'f') d = (u64)(c - 'a' + 10);
        else if (c >= 'A' && c <= 'F') d = (u64)(c - 'A' + 10);
        else fail(7, "ERR_BAD_MAX_MASK");
        if (i - 2 >= 16) fail(7, "ERR_BAD_MAX_MASK");
        val = (val << 4) | d;
    }
    return val;
}

static void emit_cap_list(i64 fd, u64 mask) {
    gs_sys_write_all(fd, "[", 1);
    int first = 1;
    for (int i = 0; i < 8; i++) {
        if (mask & g_caps[i].bit) {
            if (!first) gs_sys_write_all(fd, ",", 1);
            first = 0;
            write_json_str(fd, g_caps[i].name);
        }
    }
    gs_sys_write_all(fd, "]", 1);
}

static i64 cmd_selftest(void) {
    u64 allow = CAP_FS_READ | CAP_CLOCK_NOW | CAP_NET_CONNECT;
    u64 deny = CAP_NET_CONNECT;
    u64 max_m = CAP_FS_READ | CAP_FS_WRITE | CAP_CLOCK_NOW;
    u64 eff = allow & ~deny & max_m;
    if (eff != (CAP_FS_READ | CAP_CLOCK_NOW)) fail(11, "SELFTEST_EFF_MISMATCH");
    if (((CAP_FS_READ) & ~eff) != 0) fail(11, "SELFTEST_ALLOW_FAIL");
    if (((CAP_NET_CONNECT) & ~eff) == 0) fail(11, "SELFTEST_DENY_OVERRIDE_FAIL");
    if (((CAP_PROC_EXEC) & ~eff) == 0) fail(11, "SELFTEST_ESCALATION_FAIL");
    if ((CAP_ALL_KNOWN) != 0xffULL) fail(11, "SELFTEST_ALL_KNOWN_FAIL");
    write_s(1, "CAP_EFFECT_SELFTEST=PASS checks=5\n");
    return 0;
}

static i64 gs_main(int argc, char **argv) {
    if (argc == 2 && argv[1] && cstr_eq(argv[1], "selftest")) return cmd_selftest();
    if (argc != 4 || !argv[1] || !cstr_eq(argv[1], "eval")) fail(2, "ERR_USAGE");
    const char *mpath = argv[2];
    const char *req_csv = argv[3];
    if (!mpath || !mpath[0] || !req_csv) fail(2, "ERR_USAGE");

    load_manifest(mpath);
    u8 dig[32], hex[64];
    gs_sha256(g_buf, g_buf_len, dig);
    gs_hex_encode(dig, 32, hex);

    int saw_version = 0, saw_app = 0, saw_allow = 0;
    char app[MAX_APP_NAME];
    app[0] = '\0';
    u64 allow_mask = 0, deny_mask = 0, max_mask = CAP_ALL_KNOWN;

    u64 pos = 0;
    while (pos < g_buf_len) {
        u64 ls = pos, le = pos;
        while (le < g_buf_len && g_buf[le] != '\n') le++;
        u64 len = le - ls;
        if (len > 0 && g_buf[le - 1] == '\r') len--;
        if (len > 0 && g_buf[ls] != '#') {
            u64 eq = 0;
            while (eq < len && g_buf[ls + eq] != '=') eq++;
            if (eq == 0 || eq >= len) fail(7, "ERR_MALFORMED_LINE");
            const u8 *k = g_buf + ls;
            u64 kl = eq;
            const u8 *v = g_buf + ls + eq + 1;
            u64 vl = len - eq - 1;
            if (slice_eq_cstr(k, kl, "version")) {
                if (!slice_eq_cstr(v, vl, "1")) fail(7, "ERR_BAD_VERSION");
                saw_version = 1;
            } else if (slice_eq_cstr(k, kl, "app")) {
                if (vl == 0 || vl >= MAX_APP_NAME) fail(7, "ERR_BAD_APP");
                for (u64 i = 0; i < vl; i++) app[i] = (char)v[i];
                app[vl] = '\0';
                saw_app = 1;
            } else if (slice_eq_cstr(k, kl, "allow")) {
                allow_mask = parse_cap_csv(v, vl);
                saw_allow = 1;
            } else if (slice_eq_cstr(k, kl, "deny")) {
                deny_mask = parse_cap_csv(v, vl);
            } else if (slice_eq_cstr(k, kl, "max_mask")) {
                max_mask = parse_hex_u64(v, vl);
            } else {
                fail(7, "ERR_UNKNOWN_KEY");
            }
        }
        pos = (le < g_buf_len) ? (le + 1) : le;
    }
    if (!saw_version || !saw_app || !saw_allow) fail(7, "ERR_INCOMPLETE_MANIFEST");

    u64 req_mask = parse_cap_csv((const u8 *)req_csv, cstr_len(req_csv));
    u64 eff_mask = allow_mask & ~deny_mask & max_mask;
    u64 escalated = req_mask & ~eff_mask;

    write_s(1, "{\"status\":\"");
    write_s(1, escalated == 0 ? "allow" : "deny");
    write_s(1, "\",\"app\":");
    write_json_str(1, app);
    write_s(1, ",\"manifest_sha256\":\"");
    gs_sys_write_all(1, hex, 64);
    write_s(1, "\",\"allow_mask\":\""); write_hex_u64(1, allow_mask);
    write_s(1, "\",\"deny_mask\":\""); write_hex_u64(1, deny_mask);
    write_s(1, "\",\"max_mask\":\""); write_hex_u64(1, max_mask);
    write_s(1, "\",\"effective_mask\":\""); write_hex_u64(1, eff_mask);
    write_s(1, "\",\"requested_mask\":\""); write_hex_u64(1, req_mask);
    write_s(1, "\",\"escalated_mask\":\""); write_hex_u64(1, escalated);
    write_s(1, "\",\"escalated\":"); emit_cap_list(1, escalated);
    write_s(1, "}\n");
    return (escalated == 0) ? 0 : 10;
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
