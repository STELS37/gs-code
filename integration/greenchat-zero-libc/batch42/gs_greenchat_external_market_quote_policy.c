/*
 * Standalone zero-libc ELF64 kernel for GreenChat external_market_quote_policy.ts
 * (batch42 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/external-market-quote-policy.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned long u64;
typedef unsigned int u32;
typedef long i64;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out_str(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static void out_i64(i64 v) {
    if (v < 0) { out_str("-"); v = -v; }
    u64 u = (u64)v;
    char buf[32]; int i = 0;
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
    int neg = 0;
    u64 i = 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return 0; }
    u64 acc = 0;
    for (; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        if (acc > (9223372036854775807ULL - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
    }
    *out = neg ? -(i64)acc : (i64)acc;
    return 1;
}

static int quote_policy_status(i64 risk, i64 fee, i64 slip, i64 max_spr, i64 max_age) {
    if (risk < 0 || risk > 5000) return 1;
    if (fee < 0 || fee > 5000) return 1;
    if (slip < 0 || slip > 5000) return 1;
    if (max_spr < 1 || max_spr > 5000) return 2;
    if (max_age < 1 || max_age > 3600) return 3;
    i64 prot = risk + fee + slip;
    if (prot <= 0 || prot >= 10000) return 4;
    return 0;
}

static int quote_book_status(i64 max_spr, i64 max_age, i64 now, i64 obs, i64 bid, i64 ask) {
    if (now < 0 || obs < 0) return 5;
    if (obs > now) return 6;
    if (now - obs > max_age) return 7;
    if (bid <= 0 || ask <= 0) return 8;
    if (bid > ask) return 9;
    if (ask > 2000000000LL) return 10;
    i64 width = ask - bid;
    i64 midpoint = (i64)(((u32)ask + (u32)bid) >> 1);
    if (midpoint <= 0 || (width * 10000LL) > (max_spr * midpoint)) return 10;
    return 0;
}

static int run_selftest(void) {
    if (quote_policy_status(50, 10, 5, 100, 60) != 0) return 1;
    if (quote_policy_status(0, 0, 0, 100, 60) != 4) return 1;
    if (quote_book_status(100, 60, 1000, 990, 1000000, 1005000) != 0) return 1;
    if (quote_book_status(100, 60, 1000, 1001, 1000000, 1005000) != 6) return 1;
    if (quote_book_status(100, 60, 1000, 990, 1000000, 1100000) != 10) return 1;
    out_str("SELFTEST_OK=5/5\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 7 && streq(argv[1], "policy")) {
        i64 p[5];
        for (int i = 0; i < 5; i++) {
            if (!parse_i64(argv[2 + i], &p[i])) { out_str("ERR_INT\n"); return 2; }
        }
        int code = quote_policy_status(p[0], p[1], p[2], p[3], p[4]);
        out_i64(code); out_str("\n");
        return code == 0 ? 0 : 1;
    }
    if (argc == 8 && streq(argv[1], "book")) {
        i64 p[6];
        for (int i = 0; i < 6; i++) {
            if (!parse_i64(argv[2 + i], &p[i])) { out_str("ERR_INT\n"); return 2; }
        }
        int code = quote_book_status(p[0], p[1], p[2], p[3], p[4], p[5]);
        out_i64(code); out_str("\n");
        return code == 0 ? 0 : 1;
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
