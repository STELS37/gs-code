/* Wave 101-110 zero-libc ELF64 core harness for test/native-crypto.test.mjs */
#include <stdint.h>

extern long gs_sys_write(int fd, const void *buf, uint64_t len);
__asm__(".text\n.globl _start\n.type _start, @function\n_start:\n"
        " xor %rbp, %rbp\n mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n"
        " and $-16, %rsp\n call gs_main\n mov %rax, %rdi\n"
        " mov $231, %rax\n syscall\n hlt\n");

static uint64_t slen(const char *s) { uint64_t n = 0; while (s[n]) n++; return n; }
static int seq(const char *a, const char *b) { while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b; }
static void wstr(const char *s) { (void)gs_sys_write(1, s, slen(s)); }
static void wu64(uint64_t v) {
    char b[32], t[32]; int i = 0, j = 0;
    if (!v) b[i++] = '0';
    else { while (v) { t[j++] = (char)('0' + v % 10ULL); v /= 10ULL; } while (j) b[i++] = t[--j]; }
    (void)gs_sys_write(1, b, (uint64_t)i);
}
static int pu64(const char *s, uint64_t *o) {
    if (!s || !*s) return 0;
    uint64_t v = 0;
    for (uint64_t i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        uint64_t d = (uint64_t)(s[i] - '0');
        if (v > (UINT64_MAX - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    *o = v;
    return 1;
}

static uint64_t rotl64(uint64_t x, uint64_t r) {
    r &= 63ULL;
    return r ? ((x << r) | (x >> (64ULL - r))) : x;
}
static uint64_t rotr64(uint64_t x, uint64_t r) {
    r &= 63ULL;
    return r ? ((x >> r) | (x << (64ULL - r))) : x;
}

static int run_selftest(void) {
    int p = 0;
    uint64_t x = 0x0123456789abcdefULL;
    if (rotl64(x, 0) == x) p++;
    if (rotl64(x, 64) == x) p++;
    if (rotr64(rotl64(x, 17), 17) == x) p++;
    if (rotl64(rotr64(x, 29), 29) == x) p++;
    if (rotl64(rotl64(x, 13), 51) == x) p++;
    if (rotl64(1ULL, 63) == (1ULL << 63)) p++;
    if (rotr64(1ULL, 1) == (1ULL << 63)) p++;
    if (rotl64(0ULL, 37) == 0ULL) p++;
    wstr("SELFTEST_PASS native_crypto="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "rotl64")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t x, r;
        if (!pu64(argv[2], &x) || !pu64(argv[3], &r)) { wstr("ERR=invalid_arg\n"); return 1; }
        wstr("OK rotl64 val="); wu64(rotl64(x, r)); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "rotr64")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t x, r;
        if (!pu64(argv[2], &x) || !pu64(argv[3], &r)) { wstr("ERR=invalid_arg\n"); return 1; }
        wstr("OK rotr64 val="); wu64(rotr64(x, r)); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
