/*
 * Standalone zero-libc ELF64 kernel for GreenChat sticker_cutout.ts
 * (batch50 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/sticker-cutout.gs.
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
        acc = acc * 10 + d;
    }
    *out = sign < 0 ? -(i64)acc : (i64)acc;
    return 1;
}

static i64 div510_u8(i64 x) {
    i64 b7 = x >= 65280 ? 128 : 0, r7 = x - b7 * 510;
    i64 b6 = r7 >= 32640 ? 64 : 0, r6 = r7 - b6 * 510;
    i64 b5 = r6 >= 16320 ? 32 : 0, r5 = r6 - b5 * 510;
    i64 b4 = r5 >= 8160 ? 16 : 0,  r4 = r5 - b4 * 510;
    i64 b3 = r4 >= 4080 ? 8 : 0,   r3 = r4 - b3 * 510;
    i64 b2 = r3 >= 2040 ? 4 : 0,   r2 = r3 - b2 * 510;
    i64 b1 = r2 >= 1020 ? 2 : 0,   r1 = r2 - b1 * 510;
    i64 b0 = r1 >= 510 ? 1 : 0;
    return b7 + b6 + b5 + b4 + b3 + b2 + b1 + b0;
}

static i64 alpha_blend(i64 alpha, i64 m) {
    i64 a  = (alpha >= 0 && alpha <= 255) ? alpha : 0;
    i64 mv = (m >= 0 && m <= 255) ? m : 0;
    return div510_u8(a * mv * 2 + 255);
}

static i64 sticker_stats_pairs(i64 n, const i64 *alphas, const i64 *masks) {
    if (n <= 0 || n > 16777216) return -1;
    i64 acc = 0;
    for (i64 i = 0; i < n; i++) {
        i64 alpha = alphas[i];
        i64 m = masks[i];
        i64 next = alpha_blend(alpha, m);
        i64 dv = alpha > 0 ? 1073741824LL : 0;
        i64 dc = (alpha - next > 32) ? 1 : 0;
        if (acc >= 0 && acc <= 18014398509481984LL) {
            acc = acc + dv + dc;
        }
    }
    return acc;
}

static int run_selftest(void) {
    if (alpha_blend(255, 255) != 255) return 1;
    if (alpha_blend(255, 0) != 0) return 1;
    if (alpha_blend(0, 255) != 0) return 1;
    if (alpha_blend(128, 128) != 64) return 1;
    if (alpha_blend(-5, 200) != 0) return 1;
    if (alpha_blend(200, 300) != 0) return 1;
    i64 a[3] = {255, 200, 0};
    i64 m[3] = {255, 100, 255};
    i64 st = sticker_stats_pairs(3, a, m);
    if (st != (2LL * 1073741824LL + 1LL)) return 1;
    out_str("SELFTEST_OK=7/7\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 4 && streq(argv[1], "blend")) {
        i64 alpha = 0, m = 0;
        if (!parse_i64(argv[2], &alpha) || !parse_i64(argv[3], &m)) {
            out_str("ERR_INT\n");
            return 2;
        }
        out_u64((u64)alpha_blend(alpha, m)); out_str("\n");
        return 0;
    }
    if (argc >= 4 && streq(argv[1], "stats") && ((argc - 2) % 2 == 0)) {
        int n = (argc - 2) / 2;
        if (n > 64) { out_str("ERR_TOO_MANY\n"); return 2; }
        i64 alphas[64], masks[64];
        for (int i = 0; i < n; i++) {
            if (!parse_i64(argv[2 + 2 * i], &alphas[i]) ||
                !parse_i64(argv[3 + 2 * i], &masks[i])) {
                out_str("ERR_INT\n");
                return 2;
            }
        }
        i64 st = sticker_stats_pairs((i64)n, alphas, masks);
        out_u64((u64)st); out_str("\n");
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
