/*
 * Standalone zero-libc ELF64 kernel for GreenChat purchase_money.ts + sqlite_rowid.ts
 * (batch57 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/ledger-bounds.gs.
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
static int parse_i64(const char *s, i64 *out) {
    if (!s || !s[0]) return 0;
    i64 sign = 1;
    u64 i = 0;
    if (s[0] == '-') { sign = -1; i = 1; if (!s[1]) return 0; }
    u64 acc = 0;
    for (; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (acc > 922337203685477580ULL) return 0;
        if (acc == 922337203685477580ULL && d > (sign < 0 ? 8ULL : 7ULL)) return 0;
        acc = acc * 10 + d;
    }
    if (sign < 0) {
        if (acc == 9223372036854775808ULL) *out = (-9223372036854775807LL - 1LL);
        else *out = -(i64)acc;
    } else {
        *out = (i64)acc;
    }
    return 1;
}

static int is_purchase_money_amount(i64 value) {
    return (value > 0 && value <= 9223372036854775807LL) ? 1 : 0;
}

static int is_safe_positive_sqlite_rowid(i64 value) {
    return (value >= 1 && value <= 9007199254740991LL) ? 1 : 0;
}

static int run_selftest(void) {
    if (is_purchase_money_amount(0) != 0) return 1;
    if (is_purchase_money_amount(-1) != 0) return 1;
    if (is_purchase_money_amount(1) != 1) return 1;
    if (is_purchase_money_amount(9223372036854775807LL) != 1) return 1;
    if (is_safe_positive_sqlite_rowid(0) != 0) return 1;
    if (is_safe_positive_sqlite_rowid(1) != 1) return 1;
    if (is_safe_positive_sqlite_rowid(9007199254740991LL) != 1) return 1;
    if (is_safe_positive_sqlite_rowid(9007199254740992LL) != 0) return 1;
    out_str("SELFTEST_OK=8/8\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 3 && streq(argv[1], "money")) {
        i64 v = 0;
        if (!parse_i64(argv[2], &v)) { out_str("0\n"); return 0; }
        out_u64((u64)is_purchase_money_amount(v)); out_str("\n");
        return 0;
    }
    if (argc == 3 && streq(argv[1], "rowid")) {
        i64 v = 0;
        if (!parse_i64(argv[2], &v)) { out_str("0\n"); return 0; }
        out_u64((u64)is_safe_positive_sqlite_rowid(v)); out_str("\n");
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
