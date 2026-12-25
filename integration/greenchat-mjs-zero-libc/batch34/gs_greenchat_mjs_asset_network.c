/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-asset-network.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/asset_network.ts
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1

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

static int decode_utf8_cp(const uint8_t *s, size_t *step, uint32_t *cp) {
    uint8_t b0 = s[0];
    if (b0 == 0) { *step = 0; *cp = 0; return 0; }
    if (b0 < 0x80) { *step = 1; *cp = b0; return 1; }
    if ((b0 & 0xE0) == 0xC0 && (s[1] & 0xC0) == 0x80) {
        *step = 2; *cp = ((uint32_t)(b0 & 0x1F) << 6) | (uint32_t)(s[1] & 0x3F); return 1;
    }
    if ((b0 & 0xF0) == 0xE0 && (s[1] & 0xC0) == 0x80 && (s[2] & 0xC0) == 0x80) {
        *step = 3;
        *cp = ((uint32_t)(b0 & 0x0F) << 12) | ((uint32_t)(s[1] & 0x3F) << 6) | (uint32_t)(s[2] & 0x3F);
        return 1;
    }
    if ((b0 & 0xF8) == 0xF0 && (s[1] & 0xC0) == 0x80 && (s[2] & 0xC0) == 0x80 && (s[3] & 0xC0) == 0x80) {
        *step = 4;
        *cp = ((uint32_t)(b0 & 0x07) << 18) | ((uint32_t)(s[1] & 0x3F) << 12) |
              ((uint32_t)(s[2] & 0x3F) << 6) | (uint32_t)(s[3] & 0x3F);
        return 1;
    }
    *step = 1; *cp = b0; return 1;
}

static int is_js_ws(uint32_t cp) {
    if (cp == 0x0009 || cp == 0x000A || cp == 0x000B || cp == 0x000C || cp == 0x000D || cp == 0x0020) return 1;
    if (cp == 0x00A0 || cp == 0x1680 || (cp >= 0x2000 && cp <= 0x200A)) return 1;
    if (cp == 0x2028 || cp == 0x2029 || cp == 0x202F || cp == 0x205F || cp == 0x3000 || cp == 0xFEFF) return 1;
    return 0;
}

static int has_non_ws(const char *s) {
    if (!s) return 0;
    const uint8_t *p = (const uint8_t *)s;
    while (*p) {
        size_t step = 0; uint32_t cp = 0;
        if (!decode_utf8_cp(p, &step, &cp) || step == 0) break;
        if (!is_js_ws(cp)) return 1;
        p += step;
    }
    return 0;
}

static const char *wallet_legacy_chain(const char *asset_id, const char *legacy_chain, int is_null) {
    if (!asset_id) return NULL;
    if (my_streq(asset_id, "GUSD")) return NULL;
    if (is_null || !legacy_chain || !*legacy_chain) return NULL;
    return has_non_ws(legacy_chain) ? legacy_chain : NULL;
}

static int is_internal_ledger_gusd(const char *asset_id, const char *legacy_chain, int is_null) {
    return (asset_id && my_streq(asset_id, "GUSD") && wallet_legacy_chain(asset_id, legacy_chain, is_null) == NULL) ? 1 : 0;
}

static int run_selftest(void) {
    int ok = 0;
    if (wallet_legacy_chain("GUSD", "sol", 0) == NULL) ok++;
    if (wallet_legacy_chain("GCN", NULL, 1) == NULL) ok++;
    if (wallet_legacy_chain("GCN", " \t\r\n", 0) == NULL) ok++;
    if (wallet_legacy_chain("GCN", "\xC2\xA0\xE2\x80\x80\xE3\x80\x80\xEF\xBB\xBF", 0) == NULL) ok++;
    const char *e = wallet_legacy_chain("USDT", " eth ", 0);
    if (e && my_streq(e, " eth ")) ok++;
    if (is_internal_ledger_gusd("GUSD", "sol", 0) == 1) ok++;
    if (is_internal_ledger_gusd("gusd", NULL, 1) == 0) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--legacy-chain")) {
        if (argc != 4) return 2;
        const char *r = wallet_legacy_chain(argv[2], argv[3], 0);
        write_str(1, r ? r : "NULL"); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--legacy-chain-null")) {
        if (argc != 3) return 2;
        const char *r = wallet_legacy_chain(argv[2], NULL, 1);
        write_str(1, r ? r : "NULL"); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--is-internal-gusd")) {
        if (argc != 4) return 2;
        write_str(1, is_internal_ledger_gusd(argv[2], argv[3], 0) ? "1\n" : "0\n"); return 0;
    }
    if (my_streq(argv[1], "--is-internal-gusd-null")) {
        if (argc != 3) return 2;
        write_str(1, is_internal_ledger_gusd(argv[2], NULL, 1) ? "1\n" : "0\n"); return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
