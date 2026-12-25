/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-p2p-merchant-schedule.mjs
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
    *out = neg ? ((v == 9223372036854775808ULL) ? (-9223372036854775807LL - 1LL) : -(int64_t)v) : (int64_t)v;
    return 1;
}
static char ascii_lower(char c) { return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : c; }

static int tz_check_fixed_offset(const char *raw, size_t *out_len) {
    if (!raw) return 0;
    while (*raw == ' ' || *raw == '\t' || *raw == '\r' || *raw == '\n') raw++;
    size_t len = my_strlen(raw);
    while (len > 0 && (raw[len - 1] == ' ' || raw[len - 1] == '\t' || raw[len - 1] == '\r' || raw[len - 1] == '\n')) len--;
    if (len == 0 || len > 80) return 0;
    if (raw[0] == '+' || raw[0] == '-') return 0;
    const char *eg = "etc/gmt";
    if (len >= 7) {
        int m = 1;
        for (int i = 0; i < 7; i++) if (ascii_lower(raw[i]) != eg[i]) { m = 0; break; }
        if (m) return 0;
    }
    *out_len = len;
    return 1;
}

static int window_ok(int64_t wd, int64_t s, int64_t e) {
    return (wd >= 1 && wd <= 7 && s >= 0 && e <= 1440 && s < e) ? 1 : 0;
}

static int in_window(int64_t s, int64_t e, int64_t cur) {
    return (cur >= s && cur < e) ? 1 : 0;
}

static int run_selftest(void) {
    int ok = 0;
    size_t len = 0;
    if (tz_check_fixed_offset("  UTC  ", &len) && len == 3) ok++;
    if (!tz_check_fixed_offset("+03:00", &len)) ok++;
    if (!tz_check_fixed_offset("Etc/GMT-5", &len)) ok++;
    if (!tz_check_fixed_offset("   ", &len)) ok++;
    if (window_ok(1, 540, 1080) == 1 && window_ok(0, 0, 60) == 0 && window_ok(1, 600, 600) == 0) ok++;
    if (window_ok(1, 0, 1441) == 0) ok++;
    if (in_window(540, 1080, 540) == 1 && in_window(540, 1080, 1080) == 0) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--tz-check")) {
        if (argc != 3) return 2;
        size_t len = 0;
        if (!tz_check_fixed_offset(argv[2], &len)) { write_str(1, "ERR\n"); return 0; }
        write_str(1, "OK:"); write_u64(1, (uint64_t)len); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--window-ok")) {
        if (argc != 5) return 2;
        int64_t wd, s, e;
        if (!parse_i64(argv[2], &wd) || !parse_i64(argv[3], &s) || !parse_i64(argv[4], &e)) return 2;
        write_u64(1, (uint64_t)window_ok(wd, s, e)); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--in-window")) {
        if (argc != 5) return 2;
        int64_t s, e, c;
        if (!parse_i64(argv[2], &s) || !parse_i64(argv[3], &e) || !parse_i64(argv[4], &c)) return 2;
        write_u64(1, (uint64_t)in_window(s, e, c)); write_str(1, "\n"); return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
