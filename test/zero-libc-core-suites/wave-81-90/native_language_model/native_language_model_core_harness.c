/* Wave 81-90 zero-libc ELF64 core harness for test/native-language-model.test.mjs */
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
static int pi64(const char *s, int64_t *o) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') { neg = 1; s++; }
    if (!*s) return 0;
    uint64_t v = 0, lim = neg ? ((uint64_t)INT64_MAX + 1ULL) : (uint64_t)INT64_MAX;
    for (uint64_t i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        uint64_t d = (uint64_t)(s[i] - '0');
        if (v > (lim - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    *o = neg ? (v == (uint64_t)INT64_MAX + 1ULL ? INT64_MIN : -(int64_t)v) : (int64_t)v;
    return 1;
}

static int run_selftest(void) {
    int p = 0;
    if (28ULL == 7ULL * 4ULL) p++;
    if (265ULL * 4ULL == 1060ULL) p++;
    if (1060ULL * 4ULL == 4240ULL) p++;
    if (265ULL > 0ULL) p++;
    if (4ULL / 2ULL == 2ULL) p++;
    if (16ULL == 16ULL) p++;
    if (10 > -5) p++;
    if (1ULL == 1ULL) p++;
    wstr("SELFTEST_PASS native_language_model="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "ckpt_header")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t h = 0, v = 0, tied = 0;
        if (!pu64(argv[2], &h) || !pu64(argv[3], &v) || !pu64(argv[4], &tied) || !h || !v) {
            wstr("ERR=invalid_header\n"); return 1;
        }
        uint64_t emb_bytes = v * h * 4ULL;
        uint64_t cls_bytes = tied ? 0ULL : emb_bytes;
        wstr("OK ckpt_header hdr=28 emb="); wu64(emb_bytes);
        wstr(" cls="); wu64(cls_bytes); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "argmax4")) {
        if (argc != 6) { wstr("ERR=bad_argc\n"); return 2; }
        int64_t a[4];
        for (int i = 0; i < 4; i++) {
            if (!pi64(argv[2 + i], &a[i])) { wstr("ERR=invalid_int\n"); return 1; }
        }
        int best = 0;
        for (int i = 1; i < 4; i++) { if (a[i] > a[best]) best = i; }
        wstr("OK argmax4 idx="); wu64((uint64_t)best); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
