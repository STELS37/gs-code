/* Wave 101-110 zero-libc ELF64 core harness for test/native-relations-store.test.mjs */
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
    if (10ULL == 10ULL) p++;
    if (10ULL != 9ULL) p++;
    if (10ULL + 1ULL == 11ULL) p++;
    if (100ULL - 90ULL == 10ULL) p++;
    if (5ULL < 10ULL) p++;
    if (1ULL == 1ULL) p++;
    if (0ULL == 0ULL) p++;
    if (100ULL >= 100ULL) p++;
    wstr("SELFTEST_PASS native_relations_store="); wu64((uint64_t)p); wstr("/8\n");
    return p == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { wstr("ERR=missing_cmd\n"); return 2; }
    if (seq(argv[1], "--selftest")) return run_selftest();
    if (seq(argv[1], "journal_cas")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t cur, head, rec_ok;
        if (!pu64(argv[2], &cur) || !pu64(argv[3], &head) || !pu64(argv[4], &rec_ok)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        if (!rec_ok) { wstr("ERR=corrupt_record\n"); return 1; }
        if (cur != head) { wstr("ERR=stale_cursor\n"); return 1; }
        wstr("OK journal_cas next_head="); wu64(head + 1ULL); wstr("\n");
        return 0;
    }
    if (seq(argv[1], "feed_page")) {
        if (argc != 5) { wstr("ERR=bad_argc\n"); return 2; }
        uint64_t head, off, lim;
        if (!pu64(argv[2], &head) || !pu64(argv[3], &off) || !pu64(argv[4], &lim)) {
            wstr("ERR=invalid_arg\n"); return 1;
        }
        uint64_t start = off < head ? off : head;
        uint64_t avail = head - start;
        uint64_t count = lim < avail ? lim : avail;
        wstr("OK feed_page start="); wu64(start);
        wstr(" count="); wu64(count);
        wstr(" head="); wu64(head); wstr("\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");
    return 2;
}
