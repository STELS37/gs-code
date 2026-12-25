/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-offgrid-keys.mjs
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_exit_g 231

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
static void write_i64(int fd, int64_t v) {
    char buf[32]; size_t n = 0; uint64_t u;
    if (v < 0) { buf[n++] = '-'; u = (uint64_t)(-(v + 1)) + 1u; } else u = (uint64_t)v;
    if (u == 0) buf[n++] = '0';
    else { char t[32]; size_t k = 0; while (u > 0) { t[k++] = (char)('0' + (u % 10u)); u /= 10u; } while (k > 0) buf[n++] = t[--k]; }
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
    *out = neg ? ((v == 9223372036854775808ULL) ? (-9223372036854775807LL - 1LL) : -(int64_t)v) : (int64_t)v;
    return 1;
}

static int is_offgrid_key_id(const char *s) {
    if (my_strlen(s) != 43) return 0;
    for (int i = 0; i < 43; i++) {
        char c = s[i];
        int ok = (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '_' || c == '-';
        if (!ok) return 0;
    }
    return 1;
}

static int is_canonical_b64_precheck(const char *s) {
    size_t len = my_strlen(s);
    if (len == 0 || len > 512 || (len % 4) != 0) return 0;
    size_t pad = 0;
    if (len >= 1 && s[len - 1] == '=') pad++;
    if (len >= 2 && s[len - 2] == '=') pad++;
    if (pad == len) return 0;
    for (size_t i = 0; i < len - pad; i++) {
        char c = s[i];
        int ok = (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '+' || c == '/';
        if (!ok) return 0;
    }
    return 1;
}

static const char *check_binding(int has_binding, int64_t sender_uid, int64_t bind_uid,
                                 const char *sender_kid, const char *bind_kid,
                                 int revoked, int wiped,
                                 int has_refresh, int64_t refresh_exp,
                                 int64_t created_at, int64_t expires_at) {
    if (!has_binding) return "DEVICE_KEY_UNREGISTERED";
    if (bind_uid != sender_uid || !my_streq(bind_kid, sender_kid)) return "DEVICE_KEY_MISMATCH";
    if (revoked || wiped) return "DEVICE_SESSION_REVOKED";
    if (!has_refresh || refresh_exp <= created_at) return "DEVICE_SESSION_EXPIRED";
    if (expires_at > refresh_exp) return "DEVICE_SESSION_EXPIRED";
    return "OK";
}

static int run_selftest(void) {
    int ok = 0;
    const char *good = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef0123456789_";
    if (is_offgrid_key_id(good) == 1) ok++;
    if (is_offgrid_key_id("short") == 0) ok++;
    if (is_canonical_b64_precheck("AA==") == 1 && is_canonical_b64_precheck("A===") == 0) ok++;
    if (my_streq(check_binding(1, 7, 7, good, good, 0, 0, 1, 2000, 1000, 1500), "OK")) ok++;
    if (my_streq(check_binding(0, 7, 7, good, good, 0, 0, 1, 2000, 1000, 1500), "DEVICE_KEY_UNREGISTERED")) ok++;
    if (my_streq(check_binding(1, 7, 8, good, good, 0, 0, 1, 2000, 1000, 1500), "DEVICE_KEY_MISMATCH")) ok++;
    if (my_streq(check_binding(1, 7, 7, good, good, 1, 0, 1, 2000, 1000, 1500), "DEVICE_SESSION_REVOKED")) ok++;
    if (my_streq(check_binding(1, 7, 7, good, good, 0, 0, 1, 2000, 1000, 2001), "DEVICE_SESSION_EXPIRED")) ok++;
    if (ok == 8) { write_str(1, "SELFTEST_OK=8/8\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--kid")) {
        if (argc != 3) return 2;
        write_i64(1, is_offgrid_key_id(argv[2])); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--b64")) {
        if (argc != 3) return 2;
        write_i64(1, is_canonical_b64_precheck(argv[2])); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--bind")) {
        if (argc != 13) return 2;
        int64_t hb, su, bu, rv, wp, hr, re, ca, ea;
        if (!parse_i64(argv[2], &hb) || !parse_i64(argv[3], &su) || !parse_i64(argv[4], &bu) ||
            !parse_i64(argv[7], &rv) || !parse_i64(argv[8], &wp) || !parse_i64(argv[9], &hr) ||
            !parse_i64(argv[10], &re) || !parse_i64(argv[11], &ca) || !parse_i64(argv[12], &ea)) return 2;
        write_str(1, check_binding((int)hb, su, bu, argv[5], argv[6], (int)rv, (int)wp, (int)hr, re, ca, ea));
        write_str(1, "\n"); return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
