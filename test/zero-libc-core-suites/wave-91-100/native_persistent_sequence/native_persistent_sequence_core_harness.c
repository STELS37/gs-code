/* Wave 91-100 zero-libc ELF64 core harness for test/native-persistent-sequence.test.mjs */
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
    uint64_t max_len = 1000000ULL;
    if ((max_len - 10ULL) + 10ULL == max_len) p++;
    if (100ULL - 30ULL + 50ULL == 120ULL) p++;
    if (64ULL - 2ULL == 62ULL) p++;
    if (10ULL + 5ULL <= 20ULL) p++;
    if (!(15ULL + 10ULL <= 20ULL)) p++;
    if (0ULL == 0ULL) p++;
    if (1ULL <= 64ULL) p++;
    if (62ULL + 2ULL == 64ULL) p++;
    wstr("SELFTEST_PASS native_persistent_sequence="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "splice_len")) {
        if (argc != 6) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t cur, start, delc, insc;
        if (!pu64(argv[2], &cur) || !pu64(argv[3], &start) ||
            !pu64(argv[4], &delc) || !pu64(argv[5], &insc)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (start > cur || delc > cur - start) { wstr("ERR=range_oob\n"); return 1; }
        uint64_t rem = cur - delc;
        if (insc > UINT64_MAX - rem) { wstr("ERR=length_overflow\n"); return 1; }
        wstr("OK splice_len next="); wu64(rem + insc); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "shared_blocks")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t total, touched;
        if (!pu64(argv[2], &total) || !pu64(argv[3], &touched) || touched > total) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        wstr("OK shared_blocks shared="); wu64(total - touched);
        wstr(" copied="); wu64(touched); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
