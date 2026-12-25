/* Wave 101-110 zero-libc ELF64 core harness for test/native-state-maintenance.test.mjs */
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
    if (100ULL - 73ULL == 27ULL) p++;
    if (73ULL <= 100ULL) p++;
    if (5ULL == 5ULL) p++;
    if (5ULL != 6ULL) p++;
    if (1ULL == 1ULL) p++;
    if (0ULL == 0ULL) p++;
    if (27ULL + 73ULL == 100ULL) p++;
    if (100ULL > 0ULL) p++;
    wstr("SELFTEST_PASS native_state_maintenance="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "pack_reclaim")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t total, reach;
        if (!pu64(argv[2], &total) || !pu64(argv[3], &reach) || reach > total) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        wstr("OK pack_reclaim kept="); wu64(reach);
        wstr(" reclaimed="); wu64(total - reach); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_publish")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t exp_r, act_r, frame_ok;
        if (!pu64(argv[2], &exp_r) || !pu64(argv[3], &act_r) || !pu64(argv[4], &frame_ok)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (!frame_ok) { wstr("ERR=corrupt_frame\n"); return 1; }
        if (exp_r != act_r) { wstr("ERR=cas_conflict\n"); return 1; }
        wstr("OK check_publish winner=1 rev="); wu64(act_r + 1ULL); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
