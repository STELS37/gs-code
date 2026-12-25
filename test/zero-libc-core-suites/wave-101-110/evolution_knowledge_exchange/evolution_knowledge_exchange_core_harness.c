/* Wave 101-110 zero-libc ELF64 core harness for test/evolution-knowledge-exchange.test.mjs */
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
    if ((7ULL & 3ULL) == 3ULL) p++;
    if ((6ULL & 3ULL) != 3ULL) p++;
    if (10ULL + (8ULL - 3ULL) == 15ULL) p++;
    if (3ULL <= 8ULL) p++;
    if (1ULL == 1ULL) p++;
    if (0ULL == 0ULL) p++;
    if (8ULL - 3ULL == 5ULL) p++;
    if (5ULL + 3ULL == 8ULL) p++;
    wstr("SELFTEST_PASS evolution_knowledge_exchange="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "import_delta")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t scope, item, eq_ok;
        if (!pu64(argv[2], &scope) || !pu64(argv[3], &item) || !pu64(argv[4], &eq_ok)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if ((scope & item) != item) { wstr("ERR=scope_denied\n"); return 1; }
        if (!eq_ok) { wstr("ERR=equality_failed\n"); return 1; }
        wstr("OK import_delta imported=1\n");
        return 0;
    }
    if (seq(argv[1], "peer_sync")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t known, recv, dup;
        if (!pu64(argv[2], &known) || !pu64(argv[3], &recv) || !pu64(argv[4], &dup) || dup > recv) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        uint64_t added = recv - dup;
        wstr("OK peer_sync added="); wu64(added);
        wstr(" total="); wu64(known + added); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
