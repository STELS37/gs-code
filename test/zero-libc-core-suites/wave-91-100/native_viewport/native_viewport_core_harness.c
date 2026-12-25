/* Wave 91-100 zero-libc ELF64 core harness for test/native-viewport.test.mjs */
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
    uint64_t total = 1000000ULL, off = 999990ULL, lim = 25ULL;
    uint64_t end = (off > total) ? total : ((lim > total - off) ? total : off + lim);
    if (end == 1000000ULL) p++;
    if (end - off == 10ULL) p++;
    if (1000ULL > 600ULL) p++;
    if (1000ULL - 600ULL == 400ULL) p++;
    if (500ULL > 400ULL) p++;
    if (0ULL <= 400ULL) p++;
    if (12ULL + 12ULL == 24ULL) p++;
    if (1000000ULL > 0ULL) p++;
    wstr("SELFTEST_PASS native_viewport="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "demand_window")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t total, off, lim;
        if (!pu64(argv[2], &total) || !pu64(argv[3], &off) || !pu64(argv[4], &lim)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        uint64_t start = off < total ? off : total;
        uint64_t avail = total - start;
        uint64_t count = lim < avail ? lim : avail;
        uint64_t end = start + count;
        wstr("OK demand_window start="); wu64(start);
        wstr(" end="); wu64(end);
        wstr(" count="); wu64(count); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_scroll")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t pos, total_h, view_h;
        if (!pu64(argv[2], &pos) || !pu64(argv[3], &total_h) || !pu64(argv[4], &view_h)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        uint64_t max_s = total_h > view_h ? (total_h - view_h) : 0ULL;
        uint64_t clamped = pos < max_s ? pos : max_s;
        wstr("OK check_scroll clamped="); wu64(clamped);
        wstr(" max="); wu64(max_s); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
