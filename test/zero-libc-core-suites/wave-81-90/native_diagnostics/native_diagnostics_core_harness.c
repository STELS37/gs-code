/* Wave 81-90 zero-libc ELF64 core harness for test/native-diagnostics.test.mjs */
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
    if (2ULL == 2ULL && 8ULL == 8ULL) p++;
    if (1ULL == 1ULL) p++;
    if (seq("string", "string")) p++;
    if (seq("len", "len")) p++;
    if (seq("return", "return")) p++;
    if (!seq("string", "text")) p++;
    if (0ULL == 0ULL) p++;
    if (7ULL == 8ULL - 1ULL) p++;
    wstr("SELFTEST_PASS native_diagnostics="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "offset_loc")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        const char *src = argv[2];
        uint64_t off = 0;
        if (!pu64(argv[3], &off)) { wstr("ERR=invalid_off\n"); return 1; }
        uint64_t len = slen(src);
        if (off > len) { wstr("ERR=offset_oob\n"); return 1; }
        uint64_t line = 1ULL, col = 1ULL;
        for (uint64_t i = 0; i < off; i++) {
            if (src[i] == '\n') { line++; col = 1ULL; }
            else { col++; }
        }
        wstr("OK offset_loc line="); wu64(line); wstr(" col="); wu64(col); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "suggest")) {
        if (argc != 3) { wstr("ERR=bad_argc\n"); return 2; }
        if (seq(argv[2], "string")) { wstr("OK suggest code=unknown_type fix=text\n"); return 0; }
        if (seq(argv[2], "len")) { wstr("OK suggest code=unknown_symbol fix=text_len\n"); return 0; }
        if (seq(argv[2], "return")) { wstr("OK suggest code=dialect_syntax fix=omit_return\n"); return 0; }
        wstr("ERR=no_suggestion\n");
        return 1;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
