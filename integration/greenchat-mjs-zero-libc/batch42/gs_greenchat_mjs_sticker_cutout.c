/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-sticker-cutout.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/sticker_cutout.ts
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

/* Exact Math.round(alpha * mask / 255) for alpha, mask in 0..255 */
static uint32_t alpha_blend(uint32_t alpha, uint32_t mask) {
    uint32_t prod = alpha * mask;
    return (prod + 127u) / 255u;
}

/* Returns 1 = VALID, 0 = OBJECT_NOT_FOUND
 * Exact integer check for changed/visible >= 0.005 and <= 0.99:
 *   changed * 200 >= visible  &&  changed * 100 <= visible * 99
 */
static int cutout_ratio_valid(uint64_t visible, uint64_t changed) {
    if (visible == 0) return 0;
    if (changed * 200ULL < visible) return 0;
    if (changed * 100ULL > visible * 99ULL) return 0;
    return 1;
}

static int run_selftest(void) {
    int ok = 0;
    if (alpha_blend(255, 128) == 128) ok++;
    if (alpha_blend(255, 0) == 0 && alpha_blend(255, 255) == 255) ok++;
    if (alpha_blend(1, 127) == 0 && alpha_blend(1, 128) == 1) ok++;
    if (cutout_ratio_valid(0, 0) == 0) ok++;
    if (cutout_ratio_valid(400, 1) == 0) ok++;    /* 0.0025 < 0.005 */
    if (cutout_ratio_valid(400, 399) == 0) ok++;  /* 0.9975 > 0.99 */
    if (cutout_ratio_valid(100, 50) == 1) ok++;   /* 0.50 valid */
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--blend")) {
        if (argc != 4) return 2;
        uint64_t a, m;
        if (!parse_u64(argv[2], &a) || !parse_u64(argv[3], &m) || a > 255 || m > 255) return 2;
        write_u64(1, (uint64_t)alpha_blend((uint32_t)a, (uint32_t)m));
        write_str(1, "\n");
        return 0;
    }
    if (my_streq(argv[1], "--ratio-valid")) {
        if (argc != 4) return 2;
        uint64_t vis, chg;
        if (!parse_u64(argv[2], &vis) || !parse_u64(argv[3], &chg)) return 2;
        write_str(1, cutout_ratio_valid(vis, chg) ? "1\n" : "0\n");
        return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
