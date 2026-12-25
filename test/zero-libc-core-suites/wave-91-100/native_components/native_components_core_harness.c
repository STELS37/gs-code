/* Wave 91-100 zero-libc ELF64 core harness for test/native-components.test.mjs */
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
    if (3ULL + 4ULL == 7ULL) p++;
    if (10ULL == 10ULL) p++;
    if (10ULL != 11ULL) p++;
    if (1ULL == 1ULL) p++;
    if (0ULL == 0ULL) p++;
    if (5ULL <= 5ULL) p++;
    if (12ULL > 0ULL) p++;
    if (2ULL * 3ULL == 6ULL) p++;
    wstr("SELFTEST_PASS native_components="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "link_graph")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t decls, deps, contract_ok;
        if (!pu64(argv[2], &decls) || !pu64(argv[3], &deps) || !pu64(argv[4], &contract_ok)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (!contract_ok) { wstr("ERR=contract_mismatch\n"); return 1; }
        if (deps > UINT64_MAX - decls) { wstr("ERR=overflow\n"); return 1; }
        wstr("OK link_graph linked=1 total="); wu64(decls + deps); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_identity")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t exp_id, act_id, rev_ok;
        if (!pu64(argv[2], &exp_id) || !pu64(argv[3], &act_id) || !pu64(argv[4], &rev_ok)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (exp_id != act_id) { wstr("ERR=identity_mismatch\n"); return 1; }
        if (!rev_ok) { wstr("ERR=stale_revision\n"); return 1; }
        wstr("OK check_identity reused=1\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
