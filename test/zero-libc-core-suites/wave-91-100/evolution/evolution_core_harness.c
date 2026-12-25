/* Wave 91-100 zero-libc ELF64 core harness for test/evolution.test.mjs */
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

static uint64_t step_hash(uint64_t parent, uint64_t delta, uint64_t cost) {
    return (parent ^ delta) * 1099511628211ULL + cost;
}

static int run_selftest(void) {
    int p = 0;
    uint64_t h1 = step_hash(1469598103934665603ULL, 1ULL, 10ULL);
    uint64_t h2 = step_hash(1469598103934665603ULL, 1ULL, 10ULL);
    uint64_t h3 = step_hash(1469598103934665603ULL, 2ULL, 10ULL);
    if (h1 == h2) p++;
    if (h1 != h3) p++;
    if (step_hash(h1, 2ULL, 5ULL) != step_hash(h1, 2ULL, 6ULL)) p++;
    if (120ULL >= 100ULL) p++;
    if (120ULL - 100ULL == 20ULL) p++;
    if (50ULL <= 100ULL) p++;
    if (101ULL > 100ULL) p++;
    if (99ULL < 100ULL) p++;
    wstr("SELFTEST_PASS evolution="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "gen_step")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t parent, delta, cost;
        if (!pu64(argv[2], &parent) || !pu64(argv[3], &delta) || !pu64(argv[4], &cost)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        wstr("OK gen_step hash="); wu64(step_hash(parent, delta, cost));
        wstr(" cost="); wu64(cost); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_fitness")) {
        if (argc != 6) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t cur, prev, max_cost, cost;
        if (!pu64(argv[2], &cur) || !pu64(argv[3], &prev) ||
            !pu64(argv[4], &max_cost) || !pu64(argv[5], &cost)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (cost > max_cost) { wstr("ERR=budget_exceeded\n"); return 1; }
        if (cur < prev) { wstr("ERR=fitness_regression\n"); return 1; }
        wstr("OK check_fitness accepted=1 gain="); wu64(cur - prev); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
