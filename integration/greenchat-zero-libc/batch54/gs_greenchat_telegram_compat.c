/*
 * Standalone zero-libc ELF64 kernel for GreenChat telegram_compat.ts
 * (batch54 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/telegram-compat.gs.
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

static i64 telegram_identity_parse(const char *s) {
    u64 n = gs_cstr_len(s);
    if (n < 1 || n > 16) return 0;
    i64 acc = 0;
    for (u64 i = 0; i < n; i++) {
        int ch = (unsigned char)s[i];
        int d = ch - 48;
        if (i == 0) {
            if (ch >= 49 && ch <= 57) acc = d;
            else return 0;
        } else {
            if (ch >= 48 && ch <= 57 &&
                (acc < 900719925474099LL || (acc == 900719925474099LL && d <= 1))) {
                acc = acc * 10 + d;
            } else {
                return 0;
            }
        }
    }
    return acc > 0 ? acc : 0;
}

static int run_selftest(void) {
    if (telegram_identity_parse("1") != 1) return 1;
    if (telegram_identity_parse("9007199254740991") != 9007199254740991LL) return 1;
    if (telegram_identity_parse("9007199254740992") != 0) return 1;
    if (telegram_identity_parse("0") != 0) return 1;
    if (telegram_identity_parse("0123") != 0) return 1;
    if (telegram_identity_parse("+123") != 0) return 1;
    if (telegram_identity_parse("123 ") != 0) return 1;
    if (telegram_identity_parse("1e5") != 0) return 1;
    if (telegram_identity_parse("0x10") != 0) return 1;
    out_str("SELFTEST_OK=9/9\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 3 && streq(argv[1], "parse")) {
        out_u64((u64)telegram_identity_parse(argv[2])); out_str("\n");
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
