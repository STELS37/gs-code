/*
 * Standalone zero-libc ELF64 kernel for GreenChat social_content.ts
 * (batch31 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/social-content.gs.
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
static i64 clamp_dim(i64 x) { return x < 0 ? 0 : (x > 100000 ? 100000 : x); }

static int check_media(const i64 inp[13], int *err_code) {
    i64 sub = inp[0], alen = inp[1], kind = inp[2], fid_ok = inp[3];
    i64 w_ok = inp[4], w = clamp_dim(inp[5]), h_ok = inp[6], h = clamp_dim(inp[7]);
    i64 d_pres = inp[8], d_ok = inp[9], dur = inp[10], p_pres = inp[11], p_ok = inp[12];
    if (sub == 1 && alen != 1) { *err_code = 1; return 0; }
    if (sub == 2 && alen != 1) { *err_code = 2; return 0; }
    if (kind != 1 && kind != 2) { *err_code = 3; return 0; }
    if (fid_ok != 1) { *err_code = 4; return 0; }
    if (w_ok != 1 || w <= 0) { *err_code = 5; return 0; }
    if (w > 16384) { *err_code = 6; return 0; }
    if (h_ok != 1 || h <= 0) { *err_code = 7; return 0; }
    if (h > 16384) { *err_code = 8; return 0; }
    if (20 * w < h || w > 20 * h) { *err_code = 9; return 0; }
    if (kind == 2 && (d_pres != 1 || d_ok != 1 || dur <= 0)) { *err_code = 10; return 0; }
    if (kind == 1 && d_pres == 1) { *err_code = 11; return 0; }
    if (p_pres == 1 && p_ok != 1) { *err_code = 12; return 0; }
    if (kind == 1 && p_pres == 1) { *err_code = 13; return 0; }
    if (sub == 1 && kind != 2) { *err_code = 14; return 0; }
    if (sub == 1 && dur > 180000) { *err_code = 15; return 0; }
    if (sub == 1 && p_pres != 1) { *err_code = 16; return 0; }
    if (sub == 2 && kind == 2 && dur > 60000) { *err_code = 17; return 0; }
    *err_code = 0;
    return 1;
}

static int check_audience(const i64 inp[8]) {
    i64 aud = inp[0], o_ok = inp[1], oid = inp[2], v_ok = inp[3];
    i64 vid = inp[4], f_ok = inp[5], fol = inp[6], not_blk = inp[7];
    return (o_ok == 1 && oid > 0 && v_ok == 1 && vid > 0 && (aud == 1 || aud == 2) &&
            f_ok == 1 && not_blk == 1 && (oid == vid || aud == 1 || fol == 1)) ? 1 : 0;
}

static void check_story_ttl(i64 c_ok, i64 c_at, i64 n_ok, i64 now, int *valid, i64 *exp, int *act) {
    *valid = (c_ok == 1 && c_at >= 0 && c_at <= 9007199254654591LL) ? 1 : 0;
    *exp = (*valid == 1) ? (c_at + 86400LL) : 0;
    *act = (*valid == 1 && n_ok == 1 && *exp > now) ? 1 : 0;
}

static int run_selftest(void) {
    int err = 0;
    i64 m[13] = { 1, 1, 2, 1, 1, 1080, 1, 1920, 1, 1, 30000, 1, 1 };
    if (check_media(m, &err) != 1 || err != 0) return 1;
    m[10] = 200000;
    if (check_media(m, &err) != 0 || err != 15) return 1;
    i64 a[8] = { 2, 1, 10, 1, 20, 1, 0, 1 };
    if (check_audience(a) != 0) return 1;
    a[6] = 1;
    if (check_audience(a) != 1) return 1;
    int valid = 0, act = 0; i64 exp = 0;
    check_story_ttl(1, 1000, 1, 87399, &valid, &exp, &act);
    if (valid != 1 || exp != 87400 || act != 1) return 1;
    out_str("SELFTEST_OK=5/5\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { out_str("ERR_USAGE\n"); return 2; }
    if (streq(argv[1], "--selftest")) return run_selftest();
    if (streq(argv[1], "media")) {
        if (argc != 15) { out_str("ERR_ARGS\n"); return 2; }
        i64 v[13];
        for (int i = 0; i < 13; i++) if (!parse_i64(argv[2+i], &v[i])) { out_str("ERR_ARGS\n"); return 2; }
        int err = 0;
        int ok = check_media(v, &err);
        out_i64(ok); out_str(","); out_i64(err); out_str("\n");
        return ok ? 0 : 1;
    }
    if (streq(argv[1], "audience")) {
        if (argc != 10) { out_str("ERR_ARGS\n"); return 2; }
        i64 v[8];
        for (int i = 0; i < 8; i++) if (!parse_i64(argv[2+i], &v[i])) { out_str("ERR_ARGS\n"); return 2; }
        int ok = check_audience(v);
        out_i64(ok); out_str("\n");
        return 0;
    }
    if (streq(argv[1], "story-ttl")) {
        if (argc != 6) { out_str("ERR_ARGS\n"); return 2; }
        i64 c_ok, c_at, n_ok, now;
        if (!parse_i64(argv[2], &c_ok) || !parse_i64(argv[3], &c_at) ||
            !parse_i64(argv[4], &n_ok) || !parse_i64(argv[5], &now)) { out_str("ERR_ARGS\n"); return 2; }
        int valid = 0, act = 0; i64 exp = 0;
        check_story_ttl(c_ok, c_at, n_ok, now, &valid, &exp, &act);
        out_i64(valid); out_str(","); out_i64(exp); out_str(","); out_i64(act); out_str("\n");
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
