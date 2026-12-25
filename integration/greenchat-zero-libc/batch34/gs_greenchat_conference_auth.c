/*
 * Standalone zero-libc ELF64 kernel for GreenChat conference_auth.ts
 * (batch34 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/conference-auth.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out_str(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static void out_i64(i64 v) {
    char buf[32]; int i = 0;
    if (v < 0) { out_str("-"); v = -v; }
    u64 u = (u64)v;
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
    int neg = 0; u64 i = 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return 0; }
    i64 v = 0;
    for (; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10 + (i64)(s[i] - '0');
    }
    *out = neg ? -v : v;
    return 1;
}
static char lower(unsigned char c) { return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : (char)c; }
static int is_digit(unsigned char c) { return c >= '0' && c <= '9'; }

static int match_localhost(const char *s) {
    const char *lit = "localhost";
    for (int i = 0; i < 9; i++) if (lower((unsigned char)s[i]) != lit[i]) return 0;
    return 1;
}
static int is_127(const char *s, u64 len) {
    if (len < 9 || len > 15) return 0;
    if (s[0] != '1' || s[1] != '2' || s[2] != '7' || s[3] != '.') return 0;
    int dots = 0, digs = 0;
    for (u64 i = 4; i < len; i++) {
        char c = s[i];
        if (c == '.') {
            if (digs < 1 || digs > 3 || dots >= 2) return 0;
            dots++; digs = 0;
        } else if (is_digit((unsigned char)c)) {
            digs++;
            if (digs > 3) return 0;
        } else return 0;
    }
    return dots == 2 && digs >= 1 && digs <= 3;
}
static int is_loopback(const char *s) {
    u64 l = gs_cstr_len(s);
    if (l == 9 && match_localhost(s)) return 1;
    if (l >= 10 && s[l - 10] == '.' && match_localhost(s + l - 9)) return 1;
    if (l == 5 && s[0] == '[' && s[1] == ':' && s[2] == ':' && s[3] == '1' && s[4] == ']') return 1;
    return is_127(s, l);
}

static int run_selftest(void) {
    if (!is_loopback("localhost") || !is_loopback("sub.LOCALHOST") || !is_loopback("[::1]") || !is_loopback("127.0.0.1")) return 1;
    if (is_loopback("example.com") || is_loopback("127.0.1")) return 1;
    out_str("SELFTEST_OK=6/6\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { out_str("ERR_USAGE\n"); return 2; }
    if (streq(argv[1], "--selftest")) return run_selftest();
    if (streq(argv[1], "url")) {
        i64 valid, kind, proto, creds;
        if (argc != 7 || !parse_i64(argv[2], &valid) || !parse_i64(argv[3], &kind) ||
            !parse_i64(argv[4], &proto) || !parse_i64(argv[5], &creds)) {
            out_str("ERR_ARGS\n"); return 2;
        }
        int loop = is_loopback(argv[6]);
        int allowed = (valid == 1 && creds == 0 && (
            kind == 0 ? (proto == 1 || (proto == 2 && loop)) :
                        (proto == 3 || (proto == 4 && loop))
        )) ? 1 : 0;
        out_i64(allowed); out_str(","); out_i64(loop); out_str("\n");
        return allowed ? 0 : 1;
    }
    if (streq(argv[1], "ttl")) {
        i64 fok, nok, tok, now, raw;
        if (argc != 7 || !parse_i64(argv[2], &fok) || !parse_i64(argv[3], &nok) ||
            !parse_i64(argv[4], &tok) || !parse_i64(argv[5], &now) || !parse_i64(argv[6], &raw)) {
            out_str("ERR_ARGS\n"); return 2;
        }
        i64 ttl = raw < 30 ? 30 : raw;
        if (fok != 1) { out_str("0,1\n"); return 1; }
        if (nok != 1) { out_str("0,2\n"); return 1; }
        if (tok != 1) { out_str("0,3\n"); return 1; }
        if (ttl > 900) { out_str("0,4\n"); return 1; }
        out_str("1,0,"); out_i64(ttl); out_str(","); out_i64(now - 5); out_str(","); out_i64(now + ttl); out_str("\n");
        return 0;
    }
    out_str("ERR_OP\n");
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
