/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-account-suspension.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/account_suspension.ts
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
static void write_u64(int fd, uint64_t v) {
    char buf[24]; size_t n = 0;
    if (v == 0) buf[n++] = '0';
    else { char t[24]; size_t k = 0; while (v > 0) { t[k++] = (char)('0' + (v % 10u)); v /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    sc3(SYS_write, fd, (long)buf, (long)n);
}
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
    *out = neg ? -(int64_t)v : (int64_t)v;
    return 1;
}

/* verdict kinds: 0 = not suspended / expired, 1 = temporary, 2 = permanent */
static int suspension_verdict_kind(int has_suspended, int64_t suspended_at,
                                   int has_until, int64_t until_val, int until_is_safe_int,
                                   int64_t server_now) {
    if (!has_suspended) return 0;
    int temporary = has_until && until_is_safe_int && (until_val > suspended_at);
    if (temporary && until_val <= server_now) return 0;
    return temporary ? 1 : 2;
}

static int is_js_ws_cp(uint32_t cp) {
    if (cp == 0x20 || cp == 0x09 || cp == 0x0A || cp == 0x0B || cp == 0x0C || cp == 0x0D) return 1;
    if (cp == 0xA0 || cp == 0x1680 || cp == 0x2028 || cp == 0x2029 || cp == 0x202F || cp == 0x205F || cp == 0x3000 || cp == 0xFEFF) return 1;
    if (cp >= 0x2000 && cp <= 0x200A) return 1;
    return 0;
}

static size_t utf8_decode(const uint8_t *s, size_t len, uint32_t *cp) {
    if (len == 0) return 0;
    uint8_t b0 = s[0];
    if (b0 < 0x80) { *cp = b0; return 1; }
    if ((b0 & 0xE0) == 0xC0 && len >= 2) { *cp = ((uint32_t)(b0 & 0x1F) << 6) | (s[1] & 0x3F); return 2; }
    if ((b0 & 0xF0) == 0xE0 && len >= 3) { *cp = ((uint32_t)(b0 & 0x0F) << 12) | ((uint32_t)(s[1] & 0x3F) << 6) | (s[2] & 0x3F); return 3; }
    if ((b0 & 0xF8) == 0xF0 && len >= 4) { *cp = ((uint32_t)(b0 & 0x07) << 18) | ((uint32_t)(s[1] & 0x3F) << 12) | ((uint32_t)(s[2] & 0x3F) << 6) | (s[3] & 0x3F); return 4; }
    *cp = b0; return 1;
}

static size_t trim_utf8(const char *s, size_t len, size_t *out_start, size_t *out_utf16_len) {
    const uint8_t *p = (const uint8_t *)s;
    size_t start = 0;
    while (start < len) {
        uint32_t cp = 0; size_t w = utf8_decode(p + start, len - start, &cp);
        if (!is_js_ws_cp(cp)) break;
        start += w;
    }
    size_t end = len;
    while (end > start) {
        size_t q = end - 1;
        while (q > start && (p[q] & 0xC0) == 0x80) q--;
        uint32_t cp = 0; utf8_decode(p + q, end - q, &cp);
        if (!is_js_ws_cp(cp)) break;
        end = q;
    }
    size_t u16 = 0, i = start;
    while (i < end) {
        uint32_t cp = 0; size_t w = utf8_decode(p + i, end - i, &cp);
        u16 += (cp > 0xFFFF) ? 2 : 1;
        i += w;
    }
    *out_start = start;
    *out_utf16_len = u16;
    return end - start;
}

static int run_selftest(void) {
    int ok = 0;
    if (suspension_verdict_kind(0, 0, 0, 0, 0, 1700000000) == 0) ok++;
    if (suspension_verdict_kind(1, 1700000000, 0, 0, 0, 1700000500) == 2) ok++;
    if (suspension_verdict_kind(1, 1700000000, 1, 1700000000, 1, 1700000500) == 2) ok++;
    if (suspension_verdict_kind(1, 1700000000, 1, 1699999999, 1, 1700000500) == 2) ok++;
    if (suspension_verdict_kind(1, 1700000000, 1, 1700000100, 0, 1700000500) == 2) ok++;
    if (suspension_verdict_kind(1, 1700000000, 1, 1700001000, 1, 1700000500) == 1) ok++;
    if (suspension_verdict_kind(1, 1700000000, 1, 1700001000, 1, 1700001000) == 0) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--verdict")) {
        if (argc != 8) return 2;
        int64_t a[6];
        for (int i = 0; i < 6; i++) if (!parse_i64(argv[2 + i], &a[i])) return 2;
        int k = suspension_verdict_kind((int)a[0], a[1], (int)a[2], a[3], (int)a[4], a[5]);
        write_u64(1, (uint64_t)k); write_str(1, "\n");
        return 0;
    }
    if (my_streq(argv[1], "--reason")) {
        if (argc != 3) return 2;
        const char *s = argv[2];
        size_t len = my_strlen(s), start = 0, u16 = 0;
        size_t trimmed_bytes = trim_utf8(s, len, &start, &u16);
        if (u16 > 500) { write_str(1, "ERR\n"); return 0; }
        if (trimmed_bytes == 0) { write_str(1, "NULL\n"); return 0; }
        write_str(1, "OK:");
        sc3(SYS_write, 1, (long)(s + start), (long)trimmed_bytes);
        write_str(1, "\n");
        return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
