/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-chain-destination.mjs
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_exit_g 231

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t my_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int my_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }
static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0; if (*s == '-') { neg = 1; s++; } if (!*s) return 0;
    uint64_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (9223372036854775807ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d; s++;
    }
    *out = neg ? ((v == 9223372036854775808ULL) ? (-9223372036854775807LL - 1LL) : -(int64_t)v) : (int64_t)v;
    return 1;
}

static int my_memeq(const char *a, const char *b, size_t len) {
    for (size_t i = 0; i < len; i++) if (a[i] != b[i]) return 0;
    return 1;
}

static int is_ws(unsigned char c) { return c == ' ' || c == '\t' || c == '\n' || c == '\r'; }

static int has_ctrl(const char *s, size_t len) {
    for (size_t i = 0; i < len; i++) {
        unsigned char c = (unsigned char)s[i];
        if (c < 0x20 || c == 0x7f) return 1;
    }
    return 0;
}

/* Returns: 0 = null/empty-missing, 1 = ok (trimmed slice in *start,*len), -1 = invalid */
static int check_text(const char *raw, int present, size_t max_len, const char **start, size_t *out_len) {
    if (!present) { *start = ""; *out_len = 0; return 0; }
    size_t n = my_strlen(raw);
    size_t s = 0;
    while (s < n && is_ws((unsigned char)raw[s])) s++;
    size_t e = n;
    while (e > s && is_ws((unsigned char)raw[e - 1])) e--;
    size_t len = e - s;
    if (len == 0 || len > max_len || has_ctrl(raw + s, len)) return -1;
    *start = raw + s;
    *out_len = len;
    return 1;
}

static int valid_tag(const char *s, size_t len) {
    if (len == 1 && s[0] == '0') return 1;
    if (len < 1 || len > 20) return 0;
    if (s[0] < '1' || s[0] > '9') return 0;
    for (size_t i = 1; i < len; i++) if (s[i] < '0' || s[i] > '9') return 0;
    return 1;
}

static const char *eval_dest(const char *addr, int addr_pres, int64_t idx,
                             const char *memo, int memo_pres,
                             const char *tag, int tag_pres,
                             const char *qr, int qr_pres) {
    const char *as; size_t al;
    int ar = check_text(addr, addr_pres, 256, &as, &al);
    if (ar != 1) return "ERR_ADDR";
    if (idx < 0) return "ERR_INDEX";
    const char *ms; size_t ml;
    int mr = check_text(memo, memo_pres, 256, &ms, &ml);
    if (mr == -1) return "ERR_MEMO";
    const char *ts; size_t tl;
    int tr = check_text(tag, tag_pres, 128, &ts, &tl);
    if (tr == -1) return "ERR_TAG";
    if (mr == 1 && tr == 1) return "ERR_BOTH";
    if (tr == 1 && !valid_tag(ts, tl)) return "ERR_TAG_FMT";
    const char *qs; size_t ql;
    int qr_r = check_text(qr, qr_pres, 1024, &qs, &ql);
    if (qr_r == -1) return "ERR_QR";
    if (mr == 1) return qr_r == 1 ? "OK_MEMO_QR" : "OK_MEMO_NULLQR";
    if (tr == 1) return qr_r == 1 ? "OK_TAG_QR" : "OK_TAG_NULLQR";
    if (qr_r == 1 && !(ql == al && my_memeq(qs, as, al))) return "OK_QR";
    return "OK";
}

static int run_selftest(void) {
    int ok = 0;
    if (my_streq(eval_dest("0xabc", 1, 0, "", 0, "", 0, "", 0), "OK")) ok++;
    if (my_streq(eval_dest("0xabc", 1, 0, "", 0, "", 0, "0xabc", 1), "OK")) ok++;
    if (my_streq(eval_dest("EQ1", 1, 3, "user-1", 1, "", 0, "", 0), "OK_MEMO_NULLQR")) ok++;
    if (my_streq(eval_dest("r1", 1, 0, "", 0, "123", 1, "", 0), "OK_TAG_NULLQR")) ok++;
    if (my_streq(eval_dest("r1", 1, 0, "", 0, "01", 1, "", 0), "ERR_TAG_FMT")) ok++;
    if (my_streq(eval_dest("r1", 1, 0, "m", 1, "1", 1, "", 0), "ERR_BOTH")) ok++;
    if (ok == 6) { write_str(1, "SELFTEST_OK=6/6\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --eval <ap> <addr> <idx> <mp> <memo> <tp> <tag> <qp> <qr>\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--eval")) {
        if (argc != 11) { write_str(2, "invalid_args\n"); return 2; }
        int64_t ap, idx, mp, tp, qp;
        if (!parse_i64(argv[2], &ap) || !parse_i64(argv[4], &idx) ||
            !parse_i64(argv[5], &mp) || !parse_i64(argv[7], &tp) ||
            !parse_i64(argv[9], &qp)) { write_str(2, "invalid_int\n"); return 2; }
        write_str(1, eval_dest(argv[3], (int)ap, idx, argv[6], (int)mp, argv[8], (int)tp, argv[10], (int)qp));
        write_str(1, "\n");
        return 0;
    }
    write_str(2, "invalid_mode\n"); return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
