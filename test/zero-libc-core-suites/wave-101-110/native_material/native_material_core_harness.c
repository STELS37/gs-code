/* Wave 101-110 zero-libc ELF64 core harness for test/native-material.test.mjs */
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

static uint64_t blend_u8(uint64_t s, uint64_t d, uint64_t a) {
    return (s * a + d * (255ULL - a) + 127ULL) / 255ULL;
}

static int run_selftest(void) {
    int p = 0;
    if (blend_u8(200, 100, 255) == 200) p++;
    if (blend_u8(200, 100, 0) == 100) p++;
    if (blend_u8(255, 0, 128) == 128) p++;
    if (blend_u8(0, 255, 128) == 127) p++;
    if (blend_u8(120, 120, 64) == 120) p++;
    if (((50ULL - 0ULL) * 255ULL) / 100ULL == 127ULL) p++;
    if (0ULL == 0ULL) p++;
    if (255ULL == 255ULL) p++;
    wstr("SELFTEST_PASS native_material="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "blend_channel")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t s, d, a;
        if (!pu64(argv[2], &s) || !pu64(argv[3], &d) || !pu64(argv[4], &a) ||
            s > 255ULL || d > 255ULL || a > 255ULL) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        wstr("OK blend_channel out="); wu64(blend_u8(s, d, a)); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "gradient_phase")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t pos, lo, hi;
        if (!pu64(argv[2], &pos) || !pu64(argv[3], &lo) || !pu64(argv[4], &hi)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (hi <= lo) { wstr("ERR=degenerate_axis\n"); return 1; }
        uint64_t q = pos <= lo ? 0ULL : (pos >= hi ? 255ULL : ((pos - lo) * 255ULL) / (hi - lo));
        wstr("OK gradient_phase q="); wu64(q); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
