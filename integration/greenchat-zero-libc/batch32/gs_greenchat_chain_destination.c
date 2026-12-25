/*
 * Standalone zero-libc ELF64 kernel for GreenChat chain_destination.ts
 * (batch32 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/chain-destination.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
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
static int is_ws(unsigned char c) { return c == 32 || c == 9 || c == 10 || c == 13 || c == 11 || c == 12; }
static int is_ctrl(unsigned char c) { return c <= 31 || c == 127; }
static int is_digit(unsigned char c) { return c >= '0' && c <= '9'; }

static void trim_span(const char *s, u64 *st, u64 *len) {
    u64 n = gs_cstr_len(s);
    u64 a = 0;
    while (a < n && is_ws((unsigned char)s[a])) a++;
    u64 b = n;
    while (b > a && is_ws((unsigned char)s[b - 1])) b--;
    *st = a; *len = b - a;
}
static int has_ctrl(const char *s, u64 st, u64 len) {
    for (u64 i = 0; i < len; i++) if (is_ctrl((unsigned char)s[st + i])) return 1;
    return 0;
}
static int tag_ok(const char *s, u64 st, u64 len) {
    if (len == 1) return is_digit((unsigned char)s[st]);
    if (len < 2 || len > 20) return 0;
    if (s[st] < '1' || s[st] > '9') return 0;
    for (u64 i = 1; i < len; i++) if (!is_digit((unsigned char)s[st + i])) return 0;
    return 1;
}
static int span_eq(const char *a, u64 sa, u64 la, const char *b, u64 sb, u64 lb) {
    if (la != lb) return 0;
    for (u64 i = 0; i < la; i++) if (a[sa + i] != b[sb + i]) return 0;
    return 1;
}

static int eval_dest(int idx_ok, int ap, const char *addr, int mp, const char *memo, int tp, const char *tag, int qp, const char *qr, int *out_err, int *out_qr_mode) {
    u64 as, al, ms, ml, ts, tl, qs, ql;
    trim_span(addr, &as, &al);
    trim_span(memo, &ms, &ml);
    trim_span(tag, &ts, &tl);
    trim_span(qr, &qs, &ql);

    if (ap == 2) { *out_err = 1; return 0; }
    if (ap == 0) { *out_err = 2; return 0; }
    if (al == 0 || al > 256 || has_ctrl(addr, as, al)) { *out_err = 1; return 0; }
    if (!idx_ok) { *out_err = 3; return 0; }
    if (mp == 2 || (mp == 1 && (ml == 0 || ml > 256 || has_ctrl(memo, ms, ml)))) { *out_err = 4; return 0; }
    if (tp == 2 || (tp == 1 && (tl == 0 || tl > 128 || has_ctrl(tag, ts, tl)))) { *out_err = 5; return 0; }
    if (mp == 1 && tp == 1) { *out_err = 6; return 0; }
    if (tp == 1 && !tag_ok(tag, ts, tl)) { *out_err = 7; return 0; }
    if (qp == 2 || (qp == 1 && (ql == 0 || ql > 1024 || has_ctrl(qr, qs, ql)))) { *out_err = 8; return 0; }

    int has_m = (mp == 1) ? 1 : 0;
    int has_t = (tp == 1) ? 1 : 0;
    int same_qa = (qp == 1 && span_eq(qr, qs, ql, addr, as, al));
    *out_qr_mode = (has_m || has_t) ? (qp == 1 ? 2 : 1) : ((qp == 1 && !same_qa) ? 2 : 0);
    *out_err = 0;
    return 1;
}

static int parse_int(const char *s, int *out) {
    if (!s || !s[0] || s[1] != 0) return 0;
    if (s[0] < '0' || s[0] > '9') return 0;
    *out = s[0] - '0';
    return 1;
}

static int run_selftest(void) {
    int err = 0, qm = 0;
    if (!eval_dest(1, 1, "TAddr123", 0, "", 1, "12345", 0, "", &err, &qm) || err != 0 || qm != 1) return 1;
    if (eval_dest(1, 1, "TAddr123", 1, "memo", 1, "12345", 0, "", &err, &qm) || err != 6) return 1;
    if (eval_dest(1, 1, "TAddr123", 0, "", 1, "0123", 0, "", &err, &qm) || err != 7) return 1;
    out_str("SELFTEST_OK=3/3\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { out_str("ERR_USAGE\n"); return 2; }
    if (streq(argv[1], "--selftest")) return run_selftest();
    if (streq(argv[1], "eval")) {
        int idx_ok, ap, mp, tp, qp;
        if (argc != 11 || !parse_int(argv[2], &idx_ok) || !parse_int(argv[3], &ap) ||
            !parse_int(argv[5], &mp) || !parse_int(argv[7], &tp) || !parse_int(argv[9], &qp)) {
            out_str("ERR_ARGS\n"); return 2;
        }
        int err = 0, qm = 0;
        int ok = eval_dest(idx_ok, ap, argv[4], mp, argv[6], tp, argv[8], qp, argv[10], &err, &qm);
        out_u64((u64)ok); out_str(","); out_u64((u64)err); out_str(","); out_u64((u64)qm); out_str("\n");
        return ok ? 0 : 1;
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
