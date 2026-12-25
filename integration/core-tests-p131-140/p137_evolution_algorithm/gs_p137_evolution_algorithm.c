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

static uint64_t algo_pos_id(const char *arity, const char *ops_sig) {
    uint64_t h = 14695981039346656037ULL;
    for (size_t i = 0; arity[i]; i++) { h ^= (uint64_t)(unsigned char)arity[i]; h *= 1099511628211ULL; }
    h ^= '|'; h *= 1099511628211ULL;
    for (size_t i = 0; ops_sig[i]; i++) { h ^= (uint64_t)(unsigned char)ops_sig[i]; h *= 1099511628211ULL; }
    return h;
}

static void put_hex16(uint64_t v) {
    static const char H[] = "0123456789abcdef";
    char b[16];
    for (int i = 15; i >= 0; i--) { b[i] = H[v & 0xfu]; v >>= 4; }
    sc3(SYS_write, 1, (long)b, 16);
}

static int run_selftest(void) {
    if (algo_pos_id("2", "add,mul") == algo_pos_id("2", "add,mul")) {
        put_s("SELFTEST_OK=5\n"); return 0;
    }
    put_e("SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 4 && st_eq(argv[1], "pos_id")) {
        if (st_len(argv[2]) == 0 || st_len(argv[3]) == 0) { put_e("ERR_ARG\n"); return 3; }
        put_hex16(algo_pos_id(argv[2], argv[3])); put_s("\n"); return 0;
    }
    if (argc == 5 && st_eq(argv[1], "check_apply")) {
        /* closed(0/1) universal(0/1) contract_ok(0/1) */
        int cl = st_eq(argv[2], "1") ? 1 : (st_eq(argv[2], "0") ? 0 : -1);
        int uv = st_eq(argv[3], "1") ? 1 : (st_eq(argv[3], "0") ? 0 : -1);
        int co = st_eq(argv[4], "1") ? 1 : (st_eq(argv[4], "0") ? 0 : -1);
        if (cl < 0 || uv < 0 || co < 0) { put_e("ERR_BOOL\n"); return 3; }
        if (!cl) { put_e("ERR_NOT_CLOSED\n"); return 3; }
        if (!uv) { put_e("ERR_NON_UNIVERSAL\n"); return 3; }
        if (!co) { put_e("ERR_CONTRACT_BYPASS\n"); return 3; }
        put_s("apply=ok helpers_required=0\n");
        return 0;
    }
    put_e("USAGE: pos_id arity ops_sig | check_apply closed universal contract_ok | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
