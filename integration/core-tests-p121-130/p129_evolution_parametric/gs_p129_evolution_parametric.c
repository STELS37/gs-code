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

static uint64_t param_identity(const char *root_op, const char *inner_op) {
    uint64_t h = 14695981039346656037ULL;
    const char *s1 = root_op;
    for (size_t i = 0; s1[i]; i++) { h ^= (uint64_t)(unsigned char)s1[i]; h *= 1099511628211ULL; }
    h ^= '|'; h *= 1099511628211ULL;
    const char *s2 = inner_op;
    for (size_t i = 0; s2[i]; i++) { h ^= (uint64_t)(unsigned char)s2[i]; h *= 1099511628211ULL; }
    return h;
}

static int verify_transition(const char *root_op, const char *inner_op, const char *p1, const char *p2) {
    if (!st_eq(root_op, "mul") || !st_eq(inner_op, "add")) return 0;
    /* Both repeated subgraph occurrences must bind identically */
    return st_eq(p1, p2) ? 1 : 0;
}

static int run_selftest(void) {
    int p = 0;
    if (param_identity("mul", "add") == param_identity("mul", "add")) p++;
    if (verify_transition("mul", "add", "3", "3") == 1) p++;
    if (verify_transition("mul", "add", "7", "7") == 1) p++;
    if (verify_transition("mul", "add", "fee*2", "fee*2") == 1) p++;
    if (verify_transition("mul", "add", "fee*2", "7") == 0) p++;
    if (verify_transition("add", "add", "3", "3") == 0) p++;
    if (p == 6) { put_s("SELFTEST_OK=6\n"); return 0; }
    put_e("SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 6 && st_eq(argv[1], "instantiate")) {
        const char *rop = argv[2], *iop = argv[3], *p1 = argv[4], *p2 = argv[5];
        if (!st_eq(rop, "mul") && !st_eq(rop, "add")) { put_e("ERR_OP\n"); return 3; }
        if (!st_eq(iop, "add") && !st_eq(iop, "sub")) { put_e("ERR_OP\n"); return 3; }
        if (verify_transition(rop, iop, p1, p2)) {
            put_s("match=true params=1 identity=canonical_mul_add\n");
        } else {
            put_s("match=false\n");
        }
        return 0;
    }
    if (argc == 4 && st_eq(argv[1], "verify_forged")) {
        if (verify_transition(argv[2], argv[3], "x", "x")) put_s("valid=true\n");
        else put_s("valid=false\n");
        return 0;
    }
    put_e("USAGE: instantiate rootOp innerOp p1 p2 | verify_forged rootOp innerOp | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
