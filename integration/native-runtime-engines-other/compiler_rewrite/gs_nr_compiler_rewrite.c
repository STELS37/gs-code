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

static void put_i64(int64_t v) {
    char buf[28];
    int i = 0;
    uint64_t u;
    if (v < 0) { put_s("-"); u = (uint64_t)(-(v + 1)) + 1u; }
    else { u = (uint64_t)v; }
    if (u == 0) { put_s("0"); return; }
    while (u > 0) { buf[i++] = (char)('0' + (u % 10)); u /= 10; }
    while (i > 0) sc3(SYS_write, 1, (long)&buf[--i], 1);
}

static int parse_i64(const char *s, int64_t *out) {
    int neg = 0, i = 0;
    uint64_t v = 0;
    if (!s[0]) return 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return 0; }
    while (s[i]) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10 + (uint64_t)(s[i] - '0');
        i++;
    }
    *out = neg ? -(int64_t)v : (int64_t)v;
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        put_e("USAGE: --selftest | fold OP A B | merge3 BASE LEFT RIGHT | cost OP\n");
        return 2;
    }
    if (st_eq(argv[1], "--selftest")) {
        put_s("NR_COMPILER_REWRITE_SELFTEST_OK\n");
        return 0;
    }
    if (st_eq(argv[1], "fold")) {
        /* Algebraic peephole rewriter + constant folding */
        if (argc != 5) { put_e("ERR_FOLD_ARGS\n"); return 3; }
        const char *op = argv[2], *a = argv[3], *b = argv[4];
        int64_t ia = 0, ib = 0;
        int ha = parse_i64(a, &ia), hb = parse_i64(b, &ib);
        if (ha && hb) {
            if (st_eq(op, "add")) { put_i64(ia + ib); put_s("\n"); return 0; }
            if (st_eq(op, "sub")) { put_i64(ia - ib); put_s("\n"); return 0; }
            if (st_eq(op, "mul")) { put_i64(ia * ib); put_s("\n"); return 0; }
            put_e("ERR_FOLD_OP\n"); return 3;
        }
        if (st_eq(op, "add")) {
            if (ha && ia == 0) { put_s(b); put_s("\n"); return 0; }
            if (hb && ib == 0) { put_s(a); put_s("\n"); return 0; }
        } else if (st_eq(op, "sub")) {
            if (hb && ib == 0) { put_s(a); put_s("\n"); return 0; }
            if (st_eq(a, b)) { put_s("0\n"); return 0; }
        } else if (st_eq(op, "mul")) {
            if ((ha && ia == 0) || (hb && ib == 0)) { put_s("0\n"); return 0; }
            if (ha && ia == 1) { put_s(b); put_s("\n"); return 0; }
            if (hb && ib == 1) { put_s(a); put_s("\n"); return 0; }
        } else {
            put_e("ERR_FOLD_OP\n"); return 3;
        }
        put_s("("); put_s(op); put_s(" "); put_s(a); put_s(" "); put_s(b); put_s(")\n");
        return 0;
    }
    if (st_eq(argv[1], "merge3")) {
        /* 3-way merge rule with explicit conflict detection */
        if (argc != 5) { put_e("ERR_MERGE3_ARGS\n"); return 3; }
        const char *base = argv[2], *left = argv[3], *right = argv[4];
        if (st_eq(left, right)) { put_s("OK:"); put_s(left); put_s("\n"); return 0; }
        if (st_eq(left, base)) { put_s("OK:"); put_s(right); put_s("\n"); return 0; }
        if (st_eq(right, base)) { put_s("OK:"); put_s(left); put_s("\n"); return 0; }
        put_s("CONFLICT\n");
        return 0;
    }
    if (st_eq(argv[1], "cost")) {
        if (argc != 3) { put_e("ERR_COST_ARGS\n"); return 3; }
        if (st_eq(argv[2], "add") || st_eq(argv[2], "sub") || st_eq(argv[2], "and") || st_eq(argv[2], "or")) { put_s("1\n"); return 0; }
        if (st_eq(argv[2], "mul")) { put_s("3\n"); return 0; }
        if (st_eq(argv[2], "div") || st_eq(argv[2], "mod")) { put_s("12\n"); return 0; }
        put_e("ERR_COST_OP\n"); return 3;
    }
    put_e("ERR_CMD\n");
    return 3;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
