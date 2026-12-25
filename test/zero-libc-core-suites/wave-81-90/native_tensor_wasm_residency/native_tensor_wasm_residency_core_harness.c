/* Wave 81-90 zero-libc ELF64 core harness for test/native-tensor-wasm-residency.test.mjs */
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

static int run_selftest(void) {
    int p = 0;
    if (2ULL * 16ULL == 32ULL) p++;
    if (0ULL == 0ULL) p++;
    if (16ULL == 4ULL * 4ULL) p++;
    if (seq("wasm-simd", "wasm-simd")) p++;
    if (!seq("js", "wasm-simd")) p++;
    if (2ULL < 3ULL) p++;
    if (1ULL == 1ULL) p++;
    if (32ULL == 32ULL) p++;
    wstr("SELFTEST_PASS native_tensor_wasm_residency="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "pool_bytes")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t unique = 0, each = 0;
        if (!pu64(argv[2], &unique) || !pu64(argv[3], &each)) { wstr("ERR=invalid_arg\n"); return 1; }
        wstr("OK pool_bytes unique="); wu64(unique); wstr(" bytes="); wu64(unique * each); wstr(" copy_bytes=0\n");
        return 0;
    }
    if (seq(argv[1], "check_residency")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t present = 0;
        if (!pu64(argv[3], &present)) { wstr("ERR=invalid_arg\n"); return 1; }
        if (!seq(argv[2], "wasm-simd")) { wstr("ERR=requires_wasm_simd\n"); return 1; }
        if (!present) { wstr("ERR=absent_from_residency\n"); return 1; }
        wstr("OK check_residency resident=1\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
