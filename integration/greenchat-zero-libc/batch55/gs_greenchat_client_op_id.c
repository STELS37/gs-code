/*
 * Standalone zero-libc ELF64 kernel for GreenChat client_op_id.ts
 * (batch55 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/client-op-id.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned long u64;
typedef long i64;
typedef unsigned char u8;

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
        acc = acc * 10 + d;
    }
    *out = sign < 0 ? -(i64)acc : (i64)acc;
    return 1;
}

static int is_js_ws(u64 c) {
    return (c >= 9 && c <= 13) || c == 32 || c == 160 || c == 5760 ||
           (c >= 8192 && c <= 8202) || c == 8232 || c == 8233 ||
           c == 8239 || c == 8287 || c == 12288 || c == 65279;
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

static int validate_client_op_id(const char *raw, i64 min_len, i64 max_len) {
    if (min_len < 1 || max_len < min_len) return 1;
    const u8 *p = (const u8 *)raw;
    u64 nbytes = gs_cstr_len(raw), pos = 0;
    i64 cp_count = 0;
    u64 first_cp = 0, last_cp = 0;
    while (pos < nbytes) {
        u64 adv = 1;
        u64 cp = utf8_decode_one(p, nbytes, pos, &adv);
        if (cp_count == 0) first_cp = cp;
        last_cp = cp;
        pos += adv;
        cp_count++;
    }
    if (cp_count < min_len || cp_count > max_len) return 2;
    if (is_js_ws(first_cp) || is_js_ws(last_cp)) return 2;
    return 0;
}

static int run_selftest(void) {
    if (validate_client_op_id("abc", 0, 10) != 1) return 1;
    if (validate_client_op_id("abc", 5, 3) != 1) return 1;
    if (validate_client_op_id("ab", 3, 10) != 2) return 1;
    if (validate_client_op_id("abcdefghijk", 3, 10) != 2) return 1;
    if (validate_client_op_id(" abc", 1, 10) != 2) return 1;
    if (validate_client_op_id("abc ", 1, 10) != 2) return 1;
    if (validate_client_op_id("op_123", 1, 64) != 0) return 1;
    out_str("SELFTEST_OK=7/7\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 5 && streq(argv[1], "validate")) {
        i64 mn = 0, mx = 0;
        if (!parse_i64(argv[3], &mn) || !parse_i64(argv[4], &mx)) {
            out_str("ERR_INT\n");
            return 2;
        }
        out_u64((u64)validate_client_op_id(argv[2], mn, mx)); out_str("\n");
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
