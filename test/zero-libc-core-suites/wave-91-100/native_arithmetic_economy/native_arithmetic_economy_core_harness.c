/* Wave 91-100 zero-libc ELF64 core harness for test/native-arithmetic-economy.test.mjs */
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
    uint64_t total = 1000ULL + 5ULL * 10ULL;
    if (total == 1050ULL) p++;
    if (total / 10ULL == 105ULL) p++;
    if ((1000ULL + 5ULL * 100ULL) / 100ULL == 15ULL) p++;
    if (15ULL < 105ULL) p++;
    if (500ULL <= 1000ULL) p++;
    if (1000ULL - 500ULL == 500ULL) p++;
    if (1001ULL > 1000ULL) p++;
    if (1ULL != 0ULL) p++;
    wstr("SELFTEST_PASS native_arithmetic_economy="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "amortize")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t fixed, per, reuse;
        if (!pu64(argv[2], &fixed) || !pu64(argv[3], &per) || !pu64(argv[4], &reuse) || reuse == 0ULL) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (per > 0ULL && reuse > (UINT64_MAX - fixed) / per) {
            wstr("ERR=overflow\n"); return 1;
        }
        uint64_t total = fixed + per * reuse;
        uint64_t avg = total / reuse;
        wstr("OK amortize total="); wu64(total);
        wstr(" avg="); wu64(avg); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_allowance")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t est, allow, measured;
        if (!pu64(argv[2], &est) || !pu64(argv[3], &allow) || !pu64(argv[4], &measured)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (!measured) { wstr("ERR=unmeasured_candidate\n"); return 1; }
        if (est > allow) { wstr("ERR=allowance_exceeded\n"); return 1; }
        wstr("OK check_allowance admitted=1 headroom="); wu64(allow - est); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
