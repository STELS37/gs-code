/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-conference-auth.mjs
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

static char to_lower(char c) { return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : c; }

static int streq_ci_n(const char *a, const char *b, size_t n) {
    for (size_t i = 0; i < n; i++) {
        if (to_lower(a[i]) != to_lower(b[i])) return 0;
    }
    return 1;
}

static int is_loopback_host(const char *h, size_t len) {
    if (len == 9 && streq_ci_n(h, "localhost", 9)) return 1;
    if (len > 10 && streq_ci_n(h + (len - 10), ".localhost", 10)) return 1;
    if (len == 5 && h[0] == '[' && h[1] == ':' && h[2] == ':' && h[3] == '1' && h[4] == ']') return 1;
    /* ^127(\.\d{1,3}){3}$ */
    if (len >= 9 && h[0] == '1' && h[1] == '2' && h[2] == '7') {
        size_t i = 3;
        for (int oct = 0; oct < 3; oct++) {
            if (i >= len || h[i] != '.') return 0;
            i++;
            int digits = 0;
            while (i < len && h[i] >= '0' && h[i] <= '9') { digits++; i++; }
            if (digits < 1 || digits > 3) return 0;
        }
        return i == len;
    }
    return 0;
}

static int url_allowed(const char *raw, const char *kind) {
    size_t n = my_strlen(raw);
    size_t sep = 0;
    while (sep + 2 < n && !(raw[sep] == ':' && raw[sep + 1] == '/' && raw[sep + 2] == '/')) sep++;
    if (sep + 2 >= n) return 0;
    int is_wss = (sep == 3 && streq_ci_n(raw, "wss", 3));
    int is_ws  = (sep == 2 && streq_ci_n(raw, "ws", 2));
    int is_https = (sep == 5 && streq_ci_n(raw, "https", 5));
    int is_http  = (sep == 4 && streq_ci_n(raw, "http", 4));
    if (!is_wss && !is_ws && !is_https && !is_http) return 0;

    size_t auth_start = sep + 3;
    size_t auth_end = auth_start;
    while (auth_end < n && raw[auth_end] != '/' && raw[auth_end] != '?' && raw[auth_end] != '#') auth_end++;
    if (auth_end == auth_start) return 0;
    for (size_t i = auth_start; i < auth_end; i++) if (raw[i] == '@') return 0;

    size_t host_end = auth_start;
    if (raw[auth_start] == '[') {
        while (host_end < auth_end && raw[host_end] != ']') host_end++;
        if (host_end >= auth_end) return 0;
        host_end++;
    } else {
        while (host_end < auth_end && raw[host_end] != ':') host_end++;
    }
    size_t host_len = host_end - auth_start;
    if (host_len == 0) return 0;

    if (my_streq(kind, "media")) {
        return is_wss || (is_ws && is_loopback_host(raw + auth_start, host_len));
    }
    return is_https || (is_http && is_loopback_host(raw + auth_start, host_len));
}

static int validate_token_window(int has_fields, int64_t now_sec, int64_t ttl_sec, int64_t *nbf, int64_t *exp) {
    if (!has_fields) return 0;
    int64_t ttl = ttl_sec < 30 ? 30 : ttl_sec;
    if (ttl > 900) return 0;
    *nbf = now_sec - 5;
    *exp = now_sec + ttl;
    return 1;
}

static int run_selftest(void) {
    int ok = 0;
    if (url_allowed("wss://sfu.greenchat.cc/rtc", "media") == 1) ok++;
    if (url_allowed("ws://sfu.greenchat.cc/rtc", "media") == 0) ok++;
    if (url_allowed("ws://127.0.0.1:7880", "media") == 1) ok++;
    if (url_allowed("wss://u:p@sfu.greenchat.cc/rtc", "media") == 0) ok++;
    if (url_allowed("http://[::1]:7880", "api") == 1) ok++;
    int64_t nbf = 0, exp = 0;
    if (validate_token_window(1, 1700000000LL, 5, &nbf, &exp) == 1 && nbf == 1699999995LL && exp == 1700000030LL) ok++;
    if (validate_token_window(1, 1700000000LL, 901, &nbf, &exp) == 0) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --url <raw> <media|api> | --token <has> <now> <ttl>\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--url")) {
        if (argc != 4) { write_str(2, "invalid_args\n"); return 2; }
        write_i64(1, url_allowed(argv[2], argv[3])); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--token")) {
        if (argc != 5) { write_str(2, "invalid_args\n"); return 2; }
        int64_t has, now, ttl, nbf = 0, exp = 0;
        if (!parse_i64(argv[2], &has) || !parse_i64(argv[3], &now) || !parse_i64(argv[4], &ttl)) {
            write_str(2, "invalid_int\n"); return 2;
        }
        int ok = validate_token_window((int)has, now, ttl, &nbf, &exp);
        write_i64(1, ok);
        if (ok) { write_str(1, " "); write_i64(1, nbf); write_str(1, " "); write_i64(1, exp); }
        write_str(1, "\n");
        return 0;
    }
    write_str(2, "invalid_mode\n"); return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
