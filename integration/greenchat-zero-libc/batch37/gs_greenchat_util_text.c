/*
 * Standalone zero-libc ELF64 kernel for GreenChat util.ts
 * (batch37 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/util-text.gs
 * (sanitizeText, hasUnpairedSurrogate, truncateCodePoints).
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned short u16;
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out_str(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static void out_u64(u64 v) {
    char buf[32]; int i = 0;
    if (v == 0) buf[i++] = '0';
    else while (v > 0) { buf[i++] = (char)('0' + (v % 10)); v /= 10; }
    char rev[32];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    gs_sys_write_all(1, rev, (u64)i);
}
static int streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}

static int ut_is_stripped(u16 u) {
    return (u <= 8) || u == 11 || u == 12 || (u >= 14 && u <= 31) || u == 127 ||
           (u >= 8234 && u <= 8238) || (u >= 8294 && u <= 8297);
}
static int ut_is_hi_surr(u16 u) { return u >= 55296 && u <= 56319; }
static int ut_is_lo_surr(u16 u) { return u >= 56320 && u <= 57343; }

static int parse_u64_exact(const char *s, u64 *out) {
    if (!s || !s[0]) return 0;
    u64 acc = 0;
    for (u64 i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        if (acc > (18446744073709551615ULL - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
    }
    *out = acc;
    return 1;
}

static int parse_csv_u16(const char *s, u16 *dst, u64 max_len, u64 *out_len) {
    *out_len = 0;
    if (!s || s[0] == '\0') return 1;
    u64 i = 0;
    u64 n = 0;
    while (1) {
        if (n >= max_len) return 0;
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 acc = 0;
        while (s[i] >= '0' && s[i] <= '9') {
            acc = acc * 10ULL + (u64)(s[i] - '0');
            if (acc > 65535ULL) return 0;
            i++;
        }
        dst[n++] = (u16)acc;
        if (s[i] == '\0') break;
        if (s[i] != ',') return 0;
        i++;
    }
    *out_len = n;
    return 1;
}

static u64 op_sanitize(const u16 *in, u64 len, u16 *out) {
    u64 w = 0;
    for (u64 i = 0; i < len; i++) {
        if (!ut_is_stripped(in[i])) out[w++] = in[i];
    }
    return w;
}

static int op_unpaired(const u16 *in, u64 len) {
    int st = 0;
    for (u64 i = 0; i < len; i++) {
        u16 u = in[i];
        if (st == 2) st = 2;
        else if (st == 1) st = ut_is_lo_surr(u) ? 0 : 2;
        else st = ut_is_hi_surr(u) ? 1 : (ut_is_lo_surr(u) ? 2 : 0);
    }
    return st == 0 ? 0 : 1;
}

static u64 op_truncate(const u16 *in, u64 len, u64 max_cp) {
    if (max_cp > 65535ULL) max_cp = 65535ULL;
    if (max_cp == 0 || len == 0) return 0;
    if (len <= max_cp) return len;
    u64 end_u = 0;
    u64 cnt = 0;
    int prev_hi = 0;
    for (u64 i = 0; i < len; i++) {
        u16 u = in[i];
        if (prev_hi == 1) {
            if (ut_is_lo_surr(u)) {
                end_u++;
                prev_hi = 0;
            } else if (cnt >= max_cp) {
                prev_hi = 0;
            } else if (ut_is_hi_surr(u)) {
                end_u++;
                cnt++;
                prev_hi = 1;
            } else {
                end_u++;
                cnt++;
                prev_hi = 0;
            }
        } else {
            if (cnt >= max_cp) {
                /* no-op */
            } else if (ut_is_hi_surr(u)) {
                end_u++;
                cnt++;
                prev_hi = 1;
            } else {
                end_u++;
                cnt++;
                prev_hi = 0;
            }
        }
    }
    return end_u;
}

static int run_selftest(void) {
    u16 s_in[6] = {65, 8238, 9, 8206, 0, 66};
    u16 s_out[6];
    u64 sw = op_sanitize(s_in, 6, s_out);
    if (sw != 4 || s_out[0] != 65 || s_out[1] != 9 || s_out[2] != 8206 || s_out[3] != 66) return 1;
    u16 pair_ok[2] = {55357, 56832};
    u16 pair_bad[1] = {55357};
    if (op_unpaired(pair_ok, 2) != 0) return 1;
    if (op_unpaired(pair_bad, 1) != 1) return 1;
    u16 tr_in[4] = {65, 55357, 56832, 66};
    if (op_truncate(tr_in, 4, 2) != 3) return 1;
    out_str("SELFTEST_OK=4/4\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    u16 in[256];
    u16 out[256];
    if (argc == 3 && streq(argv[1], "sanitize")) {
        u64 len = 0;
        if (!parse_csv_u16(argv[2], in, 256, &len)) { out_str("ERR_CSV\n"); return 2; }
        u64 w = op_sanitize(in, len, out);
        out_u64(w);
        for (u64 i = 0; i < w; i++) { out_str(","); out_u64(out[i]); }
        out_str("\n");
        return 0;
    }
    if (argc == 3 && streq(argv[1], "unpaired")) {
        u64 len = 0;
        if (!parse_csv_u16(argv[2], in, 256, &len)) { out_str("ERR_CSV\n"); return 2; }
        int bad = op_unpaired(in, len);
        out_u64((u64)bad); out_str("\n");
        return bad ? 1 : 0;
    }
    if (argc == 4 && streq(argv[1], "truncate")) {
        u64 max_cp = 0, len = 0;
        if (!parse_u64_exact(argv[2], &max_cp)) { out_str("ERR_INT\n"); return 2; }
        if (!parse_csv_u16(argv[3], in, 256, &len)) { out_str("ERR_CSV\n"); return 2; }
        out_u64(op_truncate(in, len, max_cp)); out_str("\n");
        return 0;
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
