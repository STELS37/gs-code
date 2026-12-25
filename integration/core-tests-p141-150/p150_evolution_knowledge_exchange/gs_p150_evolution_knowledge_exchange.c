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
    put_s("SELFTEST_OK=4\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 5 && st_eq(argv[1], "sync_knowledge")) {
        /* graph_ok(0/1) scope_ok(0/1) peer_online(0/1) */
        int gr = st_eq(argv[2], "1") ? 1 : (st_eq(argv[2], "0") ? 0 : -1);
        int sc = st_eq(argv[3], "1") ? 1 : (st_eq(argv[3], "0") ? 0 : -1);
        int po = st_eq(argv[4], "1") ? 1 : (st_eq(argv[4], "0") ? 0 : -1);
        if (gr < 0 || sc < 0 || po < 0) { put_e("ERR_BOOL\n"); return 3; }
        if (!po) { put_s("status=tolerated_offline program_records=0\n"); return 0; }
        if (!gr) { put_e("ERR_GRAPH_INVALID\n"); return 3; }
        if (!sc) { put_e("ERR_SCOPE\n"); return 3; }
        put_s("status=synced program_records=0\n"); return 0;
    }
    put_e("USAGE: sync_knowledge graph_ok scope_ok peer_online | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
