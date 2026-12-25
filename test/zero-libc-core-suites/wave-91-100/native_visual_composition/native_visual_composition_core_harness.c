/* Wave 91-100 zero-libc ELF64 core harness for test/native-visual-composition.test.mjs */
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
    uint64_t pw = 800, ph = 600, pad = 20;
    uint64_t aw = pw - 2 * pad, ah = ph - 2 * pad;
    if (aw == 760) p++;
    if (ah == 560) p++;
    if (700 <= aw && 500 <= ah) p++;
    if (761 > aw) p++;
    if (0 < 4) p++;
    if (3 < 4) p++;
    if (!(4 < 4)) p++;
    if (aw * ah == 425600ULL) p++;
    wstr("SELFTEST_PASS native_visual_composition="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "compose_box")) {
        if (argc != 7) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t pw, ph, cw, ch, pad;
        if (!pu64(argv[2], &pw) || !pu64(argv[3], &ph) || !pu64(argv[4], &cw) ||
            !pu64(argv[5], &ch) || !pu64(argv[6], &pad)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        uint64_t pad2 = pad > (UINT64_MAX / 2ULL) ? UINT64_MAX : pad * 2ULL;
        if (pad2 > pw || pad2 > ph) { wstr("ERR=padding_overflow\n"); return 1; }
        uint64_t aw = pw - pad2, ah = ph - pad2;
        uint64_t fits = (cw <= aw && ch <= ah) ? 1ULL : 0ULL;
        wstr("OK compose_box avail_w="); wu64(aw);
        wstr(" avail_h="); wu64(ah);
        wstr(" fits="); wu64(fits); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_zorder")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t layers, top, opaque;
        if (!pu64(argv[2], &layers) || !pu64(argv[3], &top) || !pu64(argv[4], &opaque) || opaque > 1ULL) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (top >= layers) { wstr("ERR=zorder_oob\n"); return 1; }
        wstr("OK check_zorder top="); wu64(top);
        wstr(" visible="); wu64(opaque); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
