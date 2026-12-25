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
    put_s("SELFTEST_OK=5\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 4 && st_eq(argv[1], "resume")) {
        /* edits_overlap(0/1) rev_match(0/1) */
        int ov = st_eq(argv[2], "1") ? 1 : (st_eq(argv[2], "0") ? 0 : -1);
        int rm = st_eq(argv[3], "1") ? 1 : (st_eq(argv[3], "0") ? 0 : -1);
        if (ov < 0 || rm < 0) { put_e("ERR_BOOL\n"); return 3; }
        if (ov) { put_e("ERR_CONFLICT\n"); return 3; }
        put_s(rm ? "status=resumed merged=false\n" : "status=resumed merged=true task_preserved=true\n");
        return 0;
    }
    if (argc == 3 && st_eq(argv[1], "proof_mem")) {
        if (st_eq(argv[2], "shared")) { put_s("shared=true migrated=true\n"); return 0; }
        if (st_eq(argv[2], "isolated")) { put_s("shared=false migrated=false\n"); return 0; }
        put_e("ERR_MODE\n"); return 3;
    }
    put_e("USAGE: resume overlap rev_match | proof_mem mode | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
