/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-reaction-policy.mjs
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_exit_g 231
#define MAX_SAFE_INT 9007199254740991ULL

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
static int parse_u64(const char *s, uint64_t *out) {
    if (!s || !*s) return 0;
    uint64_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (18446744073709551615ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d; s++;
    }
    *out = v; return 1;
}

static int reaction_trim_unit(uint32_t c) {
    if (c >= 0x09 && c <= 0x0D) return 1;
    if (c == 0x20 || c == 0xA0 || c == 0x1680) return 1;
    if (c >= 0x2000 && c <= 0x200A) return 1;
    if (c == 0x2028 || c == 0x2029 || c == 0x202F || c == 0x205F || c == 0x3000 || c == 0xFEFF) return 1;
    return 0;
}

static int reaction_is_bidi_control(uint32_t c) {
    if (c == 0x061C || c == 0x200E || c == 0x200F) return 1;
    if (c >= 0x202A && c <= 0x202E) return 1;
    if (c >= 0x2066 && c <= 0x2069) return 1;
    return 0;
}

static int reaction_is_control_unit(uint32_t c) {
    return (c <= 0x1F || c == 0x7F || reaction_is_bidi_control(c)) ? 1 : 0;
}

static int reaction_page_int(const char *raw, uint64_t fallback, int allow_zero, uint64_t *out) {
    if (!raw || !*raw) { *out = fallback; return 1; }
    uint64_t v = 0;
    for (size_t i = 0; raw[i]; i++) {
        if (raw[i] < '0' || raw[i] > '9') return 0;
        uint64_t d = (uint64_t)(raw[i] - '0');
        if (v > (MAX_SAFE_INT - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    if (!allow_zero && v == 0) return 0;
    *out = v;
    return 1;
}

static int run_selftest(void) {
    int ok = 0;
    uint32_t ws = 0, bidi = 0, ctrl = 0;
    for (uint32_t c = 0; c <= 0xFFFFu; c++) {
        if (reaction_trim_unit(c)) ws++;
        if (reaction_is_bidi_control(c)) bidi++;
        if (reaction_is_control_unit(c)) ctrl++;
    }
    if (ws == 25) ok++;
    if (bidi == 12) ok++;
    if (ctrl == 45) ok++;
    uint64_t v = 0;
    if (reaction_page_int("", 50, 0, &v) && v == 50) ok++;
    if (reaction_page_int("9007199254740991", 50, 0, &v) && v == MAX_SAFE_INT) ok++;
    if (!reaction_page_int("9007199254740992", 50, 0, &v)) ok++;
    if (!reaction_page_int("0", 50, 0, &v) && reaction_page_int("0", 0, 1, &v) && v == 0) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--trim") || my_streq(argv[1], "--bidi") || my_streq(argv[1], "--ctrl")) {
        if (argc != 3) return 2;
        uint64_t c = 0;
        if (!parse_u64(argv[2], &c) || c > 0xFFFFu) return 2;
        int r = my_streq(argv[1], "--trim") ? reaction_trim_unit((uint32_t)c)
              : my_streq(argv[1], "--bidi") ? reaction_is_bidi_control((uint32_t)c)
              : reaction_is_control_unit((uint32_t)c);
        write_u64(1, (uint64_t)r); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--page-int")) {
        if (argc != 5) return 2;
        uint64_t fb = 0, az = 0, out = 0;
        if (!parse_u64(argv[3], &fb) || !parse_u64(argv[4], &az) || az > 1) return 2;
        if (!reaction_page_int(argv[2], fb, (int)az, &out)) { write_str(1, "ERR\n"); return 0; }
        write_u64(1, out); write_str(1, "\n"); return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
