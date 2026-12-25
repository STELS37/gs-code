/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-exact-amount.mjs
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

static int parse_exact_units(const char *s) {
    if (!s || !*s) return 0;
    size_t len = my_strlen(s);
    if (len > 4096) return 0;
    if (s[0] == '0') return len == 1 ? 1 : 0;
    size_t i = 0;
    if (s[0] == '-') {
        i = 1;
        if (i >= len || s[i] < '1' || s[i] > '9') return 0;
        i++;
    } else if (s[0] >= '1' && s[0] <= '9') {
        i = 1;
    } else {
        return 0;
    }
    for (; i < len; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
    }
    return 1;
}

static int is_sqlite_int64(const char *s) {
    if (!parse_exact_units(s)) return 0;
    int neg = (s[0] == '-');
    const char *d = neg ? s + 1 : s;
    size_t n = my_strlen(d);
    if (n > 19) return 0;
    if (n < 19) return 1;
    const char *lim = neg ? "9223372036854775808" : "9223372036854775807";
    for (size_t i = 0; i < 19; i++) {
        if (d[i] < lim[i]) return 1;
        if (d[i] > lim[i]) return 0;
    }
    return 1;
}

static int scale_ok(const char *s) {
    if (!s || !*s) return 0;
    uint64_t v = 0;
    for (size_t i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10ULL + (uint64_t)(s[i] - '0');
        if (v > 255ULL) return 0;
    }
    return 1;
}

static int run_selftest(void) {
    int ok = 0;
    if (parse_exact_units("0") == 1 && parse_exact_units("-0") == 0) ok++;
    if (parse_exact_units("01") == 0 && parse_exact_units("+1") == 0) ok++;
    if (parse_exact_units("-9223372036854775808") == 1) ok++;
    if (is_sqlite_int64("9223372036854775807") == 1 && is_sqlite_int64("9223372036854775808") == 0) ok++;
    if (is_sqlite_int64("-9223372036854775808") == 1 && is_sqlite_int64("-9223372036854775809") == 0) ok++;
    if (scale_ok("0") == 1 && scale_ok("255") == 1 && scale_ok("256") == 0) ok++;
    if (scale_ok("-1") == 0) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--parse-int")) {
        if (argc != 3) return 2;
        write_str(1, parse_exact_units(argv[2]) ? "OK\n" : "ERR\n"); return 0;
    }
    if (my_streq(argv[1], "--i64")) {
        if (argc != 3) return 2;
        write_str(1, is_sqlite_int64(argv[2]) ? "OK\n" : "ERR\n"); return 0;
    }
    if (my_streq(argv[1], "--scale-ok")) {
        if (argc != 3) return 2;
        write_u64(1, (uint64_t)scale_ok(argv[2])); write_str(1, "\n"); return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
