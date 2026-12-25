/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-client-op-id.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/client_op_id.ts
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

static int parse_i64_strict(const char *s, int64_t *out) {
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

/* Returns: 0 = OK (result in *out_is_null=0), 1 = NULL (*out_is_null=1), -1 = bounds error */
static int check_client_op_id(const char *raw, int64_t max_len, int64_t min_len, int bounds_valid_int) {
    if (!bounds_valid_int || min_len < 1 || max_len < min_len) return -1;
    if (!raw) return 1;
    const uint8_t *p = (const uint8_t *)raw;
    int64_t utf16_len = 0;
    uint32_t first_cp = 0, last_cp = 0;
    int has_any = 0;
    while (*p) {
        size_t step = 0; uint32_t cp = 0;
        if (!decode_utf8_cp(p, &step, &cp) || step == 0) break;
        if (!has_any) { first_cp = cp; has_any = 1; }
        last_cp = cp;
        utf16_len += (cp > 0xFFFFu) ? 2 : 1;
        p += step;
    }
    if (utf16_len < min_len || utf16_len > max_len) return 1;
    if (has_any && (is_js_ws(first_cp) || is_js_ws(last_cp))) return 1;
    return 0;
}

static int run_selftest(void) {
    int ok = 0;
    if (check_client_op_id("op-123", 64, 1, 1) == 0) ok++;
    if (check_client_op_id("op 123", 64, 1, 1) == 0) ok++;
    if (check_client_op_id(" op-123", 64, 1, 1) == 1) ok++;
    if (check_client_op_id("op-123 ", 64, 1, 1) == 1) ok++;
    if (check_client_op_id("\xC2\xA0op", 64, 1, 1) == 1) ok++;
    if (check_client_op_id("op\xE3\x80\x80", 64, 1, 1) == 1) ok++;
    if (check_client_op_id("op", 3, 5, 1) == -1 && check_client_op_id("op", 10, 1, 0) == -1) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--exact")) {
        if (argc != 5) return 2;
        int64_t max_len = 0, min_len = 0;
        int ok_max = parse_i64_strict(argv[3], &max_len);
        int ok_min = parse_i64_strict(argv[4], &min_len);
        int rc = check_client_op_id(argv[2], max_len, min_len, (ok_max && ok_min) ? 1 : 0);
        if (rc < 0) { write_str(1, "ERR\n"); return 0; }
        if (rc > 0) { write_str(1, "NULL\n"); return 0; }
        write_str(1, "OK:"); write_str(1, argv[2]); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--exact-nonstring")) {
        if (argc != 4) return 2;
        (void)argv[2]; (void)argv[3];
        write_str(1, "NULL\n"); return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
