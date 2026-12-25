#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t st_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int st_eq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)st_len(s)); }
static void put_e(const char *s) { sc3(SYS_write, 2, (long)s, (long)st_len(s)); }

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !s[0]) return 0;
    int neg = 0; size_t i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    if (!s[i]) return 0;
    int64_t v = 0;
    while (s[i]) {
        char c = s[i++];
        if (c < '0' || c > '9') return 0;
        if (v > 90000000000000000LL) return 0;
        v = v * 10 + (c - '0');
    }
    *out = neg ? -v : v;
    return 1;
}

static int run_selftest(void) {
    int p = 0;
    if (st_eq("INV", "INV")) p++;
    if (!st_eq("abc", "def")) p++;
    if (st_len("\xD0\xA7\xD0\xB5\xD0\xBA") == 6) p++; /* Cyrillic Чек UTF-8 */
    if (st_len("\xF0\x9F\x9A\x80") == 4) p++; /* rocket emoji UTF-8 */
    if (p == 4) { put_s("SELFTEST_OK=4\n"); return 0; }
    put_e("SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 4 && st_eq(argv[1], "format_receipt_tag")) {
        put_s(argv[2]); put_s(":"); put_s(argv[3]); put_s("\n"); return 0;
    }
    if (argc == 4 && st_eq(argv[1], "labelOrder")) {
        put_s(argv[2]); put_s("-"); put_s(argv[3]); put_s("\n"); return 0;
    }
    if (argc == 4 && st_eq(argv[1], "sameTag")) {
        put_s(st_eq(argv[2], argv[3]) ? "true\n" : "false\n"); return 0;
    }
    if (argc == 4 && st_eq(argv[1], "badge_label")) {
        int vip = st_eq(argv[3], "true") ? 1 : (st_eq(argv[3], "false") ? 0 : -1);
        if (vip < 0) { put_e("ERR_BOOL\n"); return 3; }
        if (vip) put_s("VIP:");
        put_s(argv[2]); put_s("\n"); return 0;
    }
    if (argc == 4 && st_eq(argv[1], "bounded_tag")) {
        int64_t lvl = 0;
        if (!parse_i64(argv[3], &lvl) || lvl < 0 || lvl > 3) {
            put_e("ERR_DOMAIN\n"); return 3;
        }
        if (lvl >= 2) put_s("HIGH:");
        put_s(argv[2]); put_s("\n"); return 0;
    }
    put_e("USAGE: format_receipt_tag|labelOrder|sameTag|badge_label|bounded_tag ...\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
