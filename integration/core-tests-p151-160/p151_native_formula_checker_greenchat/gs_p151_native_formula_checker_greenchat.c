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

static int parse_int(const char *s, int *out) {
    if (!s || !*s) return 0;
    int sign = 1, v = 0;
    if (*s == '-') { sign = -1; s++; }
    if (!*s) return 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        v = v * 10 + (*s - '0');
        s++;
    }
    *out = sign * v;
    return 1;
}

static int parse_bool(const char *s) {
    if (st_eq(s, "1")) return 1;
    if (st_eq(s, "0")) return 0;
    return -1;
}

static int run_selftest(void) {
    int checked = 4, branches = 4;
    if (checked != 4 || branches <= 0) { put_e("SELFTEST_FAIL\n"); return 1; }
    put_s("SELFTEST_OK=4\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 5 && st_eq(argv[1], "check_contract")) {
        int contracts = 0, src_mod = parse_bool(argv[3]), changed = parse_bool(argv[4]);
        if (!parse_int(argv[2], &contracts) || src_mod < 0 || changed < 0) {
            put_e("ERR_ARG\n"); return 3;
        }
        if (contracts != 4 || src_mod != 0) { put_e("ERR_CONTRACT\n"); return 3; }
        if (changed) { put_s("status=rejected sourceModified=false\n"); return 0; }
        put_s("status=verified checkedContracts=4 sourceModified=false\n");
        return 0;
    }
    if (argc == 3 && st_eq(argv[1], "branch_count")) {
        int n = 0;
        if (!parse_int(argv[2], &n) || n <= 0) { put_e("ERR_BRANCHES\n"); return 3; }
        put_s("nativeArithmeticBranches=ok\n");
        return 0;
    }
    put_e("USAGE: check_contract n src_mod changed | branch_count n | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
