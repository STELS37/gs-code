/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-ledger-bounds.mjs
 * Mirrors purchase_money.ts + sqlite_rowid.ts
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define MAX_SAFE_INT 9007199254740991ULL
#define MAX_SQLITE_I64 9223372036854775807ULL

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t my_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int my_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }

/* Parse strict signed decimal integer of arbitrary length for range checks */
static int is_purchase_money_bigint_str(const char *s) {
    if (!s || !*s || *s == '-') return 0;
    while (*s == '0' && s[1] != '\0') s++;
    if (*s == '0') return 0;
    size_t len = 0;
    for (const char *p = s; *p; p++) {
        if (*p < '0' || *p > '9') return 0;
        len++;
    }
    if (len < 19) return 1;
    if (len > 19) return 0;
    const char *max_s = "9223372036854775807";
    for (size_t i = 0; i < 19; i++) {
        if (s[i] < max_s[i]) return 1;
        if (s[i] > max_s[i]) return 0;
    }
    return 1;
}

static int safe_positive_sqlite_rowid_str(const char *s, const char **out_canon) {
    if (!s || !*s || *s == '-') return 0;
    while (*s == '0' && s[1] != '\0') s++;
    if (*s == '0') return 0;
    size_t len = 0;
    for (const char *p = s; *p; p++) {
        if (*p < '0' || *p > '9') return 0;
        len++;
    }
    if (len > 16) return 0;
    if (len == 16) {
        const char *max_s = "9007199254740991";
        for (size_t i = 0; i < 16; i++) {
            if (s[i] < max_s[i]) break;
            if (s[i] > max_s[i]) return 0;
        }
    }
    if (out_canon) *out_canon = s;
    return 1;
}

static int run_selftest(void) {
    int ok = 0;
    if (is_purchase_money_bigint_str("1") == 1) ok++;
    if (is_purchase_money_bigint_str("9223372036854775807") == 1) ok++;
    if (is_purchase_money_bigint_str("9223372036854775808") == 0) ok++;
    if (is_purchase_money_bigint_str("0") == 0 && is_purchase_money_bigint_str("-1") == 0) ok++;
    const char *c = NULL;
    if (safe_positive_sqlite_rowid_str("9007199254740991", &c) == 1 && my_streq(c, "9007199254740991")) ok++;
    if (safe_positive_sqlite_rowid_str("9007199254740992", &c) == 0) ok++;
    if (safe_positive_sqlite_rowid_str("0", &c) == 0 && safe_positive_sqlite_rowid_str("1.5", &c) == 0) ok++;
    if (ok == 7) { write_str(1, "SELFTEST_OK=7/7\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--money-bigint")) {
        if (argc != 3) return 2;
        write_str(1, is_purchase_money_bigint_str(argv[2]) ? "1\n" : "0\n");
        return 0;
    }
    if (my_streq(argv[1], "--money-other")) {
        if (argc != 3) return 2;
        (void)argv[2];
        write_str(1, "0\n");
        return 0;
    }
    if (my_streq(argv[1], "--rowid")) {
        if (argc != 3) return 2;
        const char *c = NULL;
        if (safe_positive_sqlite_rowid_str(argv[2], &c)) {
            write_str(1, "OK:"); write_str(1, c); write_str(1, "\n");
        } else {
            write_str(1, "ERR\n");
        }
        return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
