/*
 * Standalone zero-libc ELF64 kernel for GreenChat asset_network.ts
 * (batch52 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/asset-network.gs.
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

static int has_non_ws(const char *s) {
    const u8 *p = (const u8 *)s;
    u64 n = gs_cstr_len(s), pos = 0;
    while (pos < n) {
        u64 adv = 1;
        u64 cp = utf8_decode_one(p, n, pos, &adv);
        if (!is_js_ws(cp)) return 1;
        pos += adv;
    }
    return 0;
}

static int wallet_legacy_chain_present(const char *asset_id, const char *legacy_chain, i64 has_legacy) {
    if (streq(asset_id, "GUSD")) return 0;
    return (has_legacy != 0 && has_non_ws(legacy_chain)) ? 1 : 0;
}

static int is_internal_ledger_gusd(const char *asset_id, const char *legacy_chain, i64 has_legacy) {
    return (streq(asset_id, "GUSD") && wallet_legacy_chain_present(asset_id, legacy_chain, has_legacy) == 0) ? 1 : 0;
}

static int run_selftest(void) {
    if (wallet_legacy_chain_present("GUSD", "eth", 1) != 0) return 1;
    if (wallet_legacy_chain_present("USDT", "tron", 1) != 1) return 1;
    if (wallet_legacy_chain_present("USDT", "  \t ", 1) != 0) return 1;
    if (wallet_legacy_chain_present("USDT", "tron", 0) != 0) return 1;
    if (is_internal_ledger_gusd("GUSD", "eth", 1) != 1) return 1;
    if (is_internal_ledger_gusd("USDT", "", 0) != 0) return 1;
    out_str("SELFTEST_OK=6/6\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 5 && streq(argv[1], "legacy")) {
        i64 hl = 0;
        if (!parse_i64(argv[4], &hl)) { out_str("ERR_INT\n"); return 2; }
        out_u64((u64)wallet_legacy_chain_present(argv[2], argv[3], hl)); out_str("\n");
        return 0;
    }
    if (argc == 5 && streq(argv[1], "gusd")) {
        i64 hl = 0;
        if (!parse_i64(argv[4], &hl)) { out_str("ERR_INT\n"); return 2; }
        out_u64((u64)is_internal_ledger_gusd(argv[2], argv[3], hl)); out_str("\n");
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
