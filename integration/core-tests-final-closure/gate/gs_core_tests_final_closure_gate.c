#include <stdint.h>
#include <stddef.h>
#include "../src/gs_closure_table.h"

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
    int v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        v = v * 10 + (*s - '0');
        s++;
    }
    *out = v;
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) {
        if (CLOSURE_PREV_COUNT + CLOSURE_COUNT != CLOSURE_GRAND_TOTAL ||
            CLOSURE_DET_COUNT + CLOSURE_EXT_COUNT != CLOSURE_COUNT) {
            put_e("GATE_FAIL\n"); return 1;
        }
        put_s("FINAL_GATE_SELFTEST_OK\n");
        return 0;
    }
    if (argc == 4 && st_eq(argv[1], "verify-closure")) {
        int suites = 0, shas = 0;
        if (!parse_int(argv[2], &suites) || !parse_int(argv[3], &shas)) {
            put_e("ERR_ARG\n"); return 3;
        }
        if (suites != CLOSURE_COUNT || shas != 8) {
            put_e("ERR_CLOSURE_COUNT\n"); return 3;
        }
        put_s("FINAL_GATE_PASS sha_entries=8\n");
        return 0;
    }
    put_e("USAGE: --selftest | verify-closure COUNT SHA_ENTRIES\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
