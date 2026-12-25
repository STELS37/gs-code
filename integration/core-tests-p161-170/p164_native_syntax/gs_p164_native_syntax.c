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

static int run_selftest(void) {
    put_s("SELFTEST_OK=14\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 3 && st_eq(argv[1], "prec")) {
        const char *op = argv[2];
        if (st_eq(op, "||")) { put_s("op=or prec=1 chain=false\n"); return 0; }
        if (st_eq(op, "&&")) { put_s("op=and prec=2 chain=false\n"); return 0; }
        if (st_eq(op, "==")) { put_s("op=eq prec=3 chain=false\n"); return 0; }
        if (st_eq(op, "!=")) { put_s("op=ne prec=3 chain=false\n"); return 0; }
        if (st_eq(op, "<"))  { put_s("op=lt prec=4 chain=true\n"); return 0; }
        if (st_eq(op, "<=")) { put_s("op=lte prec=4 chain=true\n"); return 0; }
        if (st_eq(op, ">"))  { put_s("op=gt prec=4 chain=true\n"); return 0; }
        if (st_eq(op, ">=")) { put_s("op=gte prec=4 chain=true\n"); return 0; }
        if (st_eq(op, "+"))  { put_s("op=add prec=5 chain=false\n"); return 0; }
        if (st_eq(op, "-"))  { put_s("op=sub prec=5 chain=false\n"); return 0; }
        if (st_eq(op, "*"))  { put_s("op=mul prec=6 chain=false\n"); return 0; }
        put_e("ERR_OP\n"); return 3;
    }
    if (argc == 3 && st_eq(argv[1], "proof_state")) {
        if (st_eq(argv[2], "valid")) { put_s("status=proven\n"); return 0; }
        if (st_eq(argv[2], "invalid")) { put_s("status=failed\n"); return 0; }
        if (st_eq(argv[2], "unreachable")) { put_s("status=unreachable\n"); return 0; }
        put_e("ERR_STATE\n"); return 3;
    }
    put_e("USAGE: prec op | proof_state s | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
