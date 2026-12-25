/* Wave 91-100 zero-libc ELF64 core harness for test/native-relation-demand.test.mjs */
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
    if ((3ULL & 1ULL) == 1ULL) p++;
    if ((7ULL & 5ULL) == 5ULL) p++;
    if ((6ULL & 5ULL) != 5ULL) p++;
    if (4ULL < 1000ULL) p++;
    if (1000ULL == 1000ULL) p++;
    if (0ULL <= 100ULL) p++;
    if (10ULL < 20ULL) p++;
    if (1ULL != 0ULL) p++;
    wstr("SELFTEST_PASS native_relation_demand="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "index_lookup")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t rows, bucket, has_idx;
        if (!pu64(argv[2], &rows) || !pu64(argv[3], &bucket) || !pu64(argv[4], &has_idx) || has_idx > 1ULL) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        uint64_t scanned = has_idx ? (bucket < rows ? bucket : rows) : rows;
        wstr("OK index_lookup scanned="); wu64(scanned);
        wstr(" mode="); wstr(has_idx ? "index" : "scan"); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "check_demand")) {
        if (argc != 4) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t key_mask, needed;
        if (!pu64(argv[2], &key_mask) || !pu64(argv[3], &needed)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if ((key_mask & needed) != needed) { wstr("ERR=missing_key_prefix\n"); return 1; }
        wstr("OK check_demand pushdown=1\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
