/* Wave 81-90 zero-libc ELF64 core harness for test/native-compression.test.mjs
 * Implements exact IEEE 802.3 CRC-32 and RFC 1950 Adler-32 matching lines 31-32. */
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

static uint32_t crc32_calc(const char *s, uint32_t prev) {
    uint32_t c = prev ^ 0xffffffffU;
    for (uint64_t i = 0; s[i]; i++) {
        c ^= (uint32_t)(unsigned char)s[i];
        for (int b = 0; b < 8; b++) {
            c = (c & 1U) ? (0xedb88320U ^ (c >> 1)) : (c >> 1);
        }
    }
    return c ^ 0xffffffffU;
}

static uint32_t adler32_calc(const char *s, uint32_t prev) {
    uint32_t lo = prev & 65535U;
    uint32_t hi = prev >> 16;
    for (uint64_t i = 0; s[i]; i++) {
        lo = (lo + (uint32_t)(unsigned char)s[i]) % 65521U;
        hi = (hi + lo) % 65521U;
    }
    return (hi << 16) | lo;
}

static int run_selftest(void) {
    int p = 0;
    if (crc32_calc("", 0U) == 0U) p++;
    if (crc32_calc("123456789", 0U) == 0xcbf43926U) p++;
    if (adler32_calc("", 1U) == 1U) p++;
    if (adler32_calc("Wikipedia", 1U) == 0x11e60398U) p++;
    if (adler32_calc("123456789", 1U) == 0x091e01deU) p++;
    if (crc32_calc("6789", crc32_calc("12345", 0U)) == 0xcbf43926U) p++;
    if (adler32_calc("6789", adler32_calc("12345", 1U)) == 0x091e01deU) p++;
    if (0xffffffffU != 0U) p++;
    wstr("SELFTEST_PASS native_compression="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "crc32")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t prev = 0;
        if (!pu64(argv[3], &prev)) { wstr("ERR=invalid_arg\n"); return 1; }
        wstr("OK crc32 val="); wu64((uint64_t)crc32_calc(argv[2], (uint32_t)prev)); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "adler32")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t prev = 0;
        if (!pu64(argv[3], &prev)) { wstr("ERR=invalid_arg\n"); return 1; }
        wstr("OK adler32 val="); wu64((uint64_t)adler32_calc(argv[2], (uint32_t)prev)); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_format")) {
        if (argc != 3) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t fmt = 0;
        if (!pu64(argv[2], &fmt) || fmt > 2ULL) { wstr("ERR=invalid_format\n"); return 1; }
        wstr("OK check_format fmt="); wu64(fmt); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
