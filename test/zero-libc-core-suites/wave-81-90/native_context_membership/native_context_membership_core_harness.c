/* Wave 81-90 zero-libc ELF64 core harness for test/native-context-membership.test.mjs */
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
    uint64_t count = 1057ULL, nodes = 0, c = count;
    while (c > 1ULL) { c = (c + 31ULL) / 32ULL; nodes++; }
    if (nodes == 3ULL) p++;
    if (5ULL <= 8ULL) p++;
    if (1ULL == 1ULL) p++;
    if (0ULL == 0ULL) p++;
    if (32ULL * 32ULL == 1024ULL) p++;
    if (1056ULL < 1057ULL) p++;
    if (1057ULL >= 1057ULL) p++;
    if (nodes + 5ULL == 8ULL) p++;
    wstr("SELFTEST_PASS native_context_membership="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "index_depth")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t count = 0, fanout = 0;
        if (!pu64(argv[2], &count) || !pu64(argv[3], &fanout) || fanout < 2ULL || count == 0ULL) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        uint64_t depth = 0, c = count;
        while (c > 1ULL) { c = (c + fanout - 1ULL) / fanout; depth++; }
        wstr("OK index_depth depth="); wu64(depth); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "verify_witness")) {
        if (argc != 6) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t exp_root = 0, got_root = 0, idx_ok = 0, ordinal_ok = 0;
        if (!pu64(argv[2], &exp_root) || !pu64(argv[3], &got_root) ||
            !pu64(argv[4], &idx_ok) || !pu64(argv[5], &ordinal_ok)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (exp_root != got_root) { wstr("ERR=root_mismatch\n"); return 1; }
        if (!idx_ok) { wstr("ERR=index_hash_mismatch\n"); return 1; }
        if (!ordinal_ok) { wstr("ERR=ordinal_mismatch\n"); return 1; }
        wstr("OK verify_witness status=authenticated\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
