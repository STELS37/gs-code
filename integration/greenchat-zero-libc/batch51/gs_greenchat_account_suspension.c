/*
 * Standalone zero-libc ELF64 kernel for GreenChat account_suspension.ts
 * (batch51 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/account-suspension.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned long u64;
typedef long i64;
typedef unsigned char u8;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out_str(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static void out_i64(i64 v) {
    if (v < 0) {
        out_str("-");
        v = -v;
    }
    char buf[32]; int i = 0;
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
    i64 sign = 1;
    u64 i = 0;
    if (s[0] == '-') { sign = -1; i = 1; if (!s[1]) return 0; }
    u64 acc = 0;
    for (; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (acc > 922337203685477580ULL) return 0;
        acc = acc * 10 + d;
    }
    *out = sign < 0 ? -(i64)acc : (i64)acc;
    return 1;
}

static int is_js_ws(u64 c) {
    return (c >= 9 && c <= 13) ||
           c == 32 || c == 160 || c == 5760 ||
           (c >= 8192 && c <= 8202) ||
           c == 8232 || c == 8233 || c == 8239 || c == 8287 ||
           c == 12288 || c == 65279;
}

static u64 utf8_decode_one(const u8 *s, u64 n, u64 i, u64 *adv) {
    u8 b0 = s[i];
    if (b0 < 0x80) { *adv = 1; return b0; }
    if ((b0 & 0xE0) == 0xC0 && i + 1 < n) {
        *adv = 2;
        return ((u64)(b0 & 0x1F) << 6) | (u64)(s[i + 1] & 0x3F);
    }
    if ((b0 & 0xF0) == 0xE0 && i + 2 < n) {
        *adv = 3;
        return ((u64)(b0 & 0x0F) << 12) | ((u64)(s[i + 1] & 0x3F) << 6) | (u64)(s[i + 2] & 0x3F);
    }
    if ((b0 & 0xF8) == 0xF0 && i + 3 < n) {
        *adv = 4;
        return ((u64)(b0 & 0x07) << 18) | ((u64)(s[i + 1] & 0x3F) << 12) |
               ((u64)(s[i + 2] & 0x3F) << 6) | (u64)(s[i + 3] & 0x3F);
    }
    *adv = 1;
    return b0;
}

static i64 suspension_reason_bounds(const char *s, i64 max_len, i64 truncate_mode) {
    const u8 *p = (const u8 *)s;
    u64 n = gs_cstr_len(s);
    i64 start = -1, end = 0, idx = 0;
    u64 pos = 0;
    while (pos < n) {
        u64 adv = 1;
        u64 cp = utf8_decode_one(p, n, pos, &adv);
        if (!is_js_ws(cp)) {
            if (start == -1) start = idx;
            end = idx + 1;
        }
        pos += adv;
        idx++;
    }
    if (start < 0 || end < 0 || start >= end) return 0;
    if (start > 1048575 || end > 1048575) return -1;
    i64 tlen = end - start;
    if (truncate_mode == 0) {
        return tlen > max_len ? -1 : start * 1048576LL + end;
    }
    i64 eff_end = tlen > max_len ? start + max_len : end;
    return start * 1048576LL + eff_end;
}

static i64 suspension_verdict_kind(i64 has_suspended, i64 suspended_at, i64 has_until, i64 until_val, i64 server_now) {
    if (has_suspended == 0) return 0;
    int temporary = (has_until != 0) && (until_val > suspended_at);
    if (temporary && until_val <= server_now) return 0;
    return temporary ? 1 : 2;
}

static int run_selftest(void) {
    if (suspension_reason_bounds("   \t\n  ", 10, 0) != 0) return 1;
    if (suspension_reason_bounds("  abuse  ", 10, 0) != (2LL * 1048576LL + 7LL)) return 1;
    if (suspension_reason_bounds("  abuse  ", 3, 0) != -1) return 1;
    if (suspension_reason_bounds("  abuse  ", 3, 1) != (2LL * 1048576LL + 5LL)) return 1;
    if (suspension_verdict_kind(0, 100, 1, 200, 150) != 0) return 1;
    if (suspension_verdict_kind(1, 100, 1, 200, 150) != 1) return 1;
    if (suspension_verdict_kind(1, 100, 1, 200, 200) != 0) return 1;
    if (suspension_verdict_kind(1, 100, 1, 50, 150) != 2) return 1;
    if (suspension_verdict_kind(1, 100, 0, 0, 150) != 2) return 1;
    out_str("SELFTEST_OK=9/9\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 5 && streq(argv[1], "bounds")) {
        i64 max_len = 0, trunc = 0;
        if (!parse_i64(argv[3], &max_len) || !parse_i64(argv[4], &trunc)) {
            out_str("ERR_INT\n");
            return 2;
        }
        out_i64(suspension_reason_bounds(argv[2], max_len, trunc)); out_str("\n");
        return 0;
    }
    if (argc == 7 && streq(argv[1], "verdict")) {
        i64 a, b, c, d, e;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b) ||
            !parse_i64(argv[4], &c) || !parse_i64(argv[5], &d) ||
            !parse_i64(argv[6], &e)) {
            out_str("ERR_INT\n");
            return 2;
        }
        out_i64(suspension_verdict_kind(a, b, c, d, e)); out_str("\n");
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
