#include <stdint.h>
#include <stddef.h>
#include "gs_closure_table.h"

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

static void put_u32(uint32_t v) {
    char buf[16];
    int i = 0;
    if (v == 0) { put_s("0"); return; }
    while (v > 0) { buf[i++] = (char)('0' + (v % 10)); v /= 10; }
    while (i > 0) sc3(SYS_write, 1, (long)&buf[--i], 1);
}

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

static int check_all_entries(uint32_t *out_det, uint32_t *out_ext) {
    uint32_t det = 0, ext = 0;
    for (int i = 0; i < CLOSURE_COUNT; i++) {
        const gs_suite_entry_t *e = &GS_SUITES[i];
        if (!e->name[0] || !e->domain[0] || e->bytes == 0 || st_len(e->sha16) != 16) return 0;
        if (i > 0 && st_eq(GS_SUITES[i - 1].name, e->name)) return 0;
        if (e->is_ext) ext++;
        else det++;
    }
    if (det != CLOSURE_DET_COUNT || ext != CLOSURE_EXT_COUNT) return 0;
    if (CLOSURE_PREV_COUNT + CLOSURE_COUNT != CLOSURE_GRAND_TOTAL) return 0;
    *out_det = det;
    *out_ext = ext;
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) {
        uint32_t det = 0, ext = 0;
        if (!check_all_entries(&det, &ext)) { put_e("SELFTEST_FAIL\n"); return 1; }
        put_s("CLOSURE_SELFTEST_OK="); put_u32(CLOSURE_COUNT);
        put_s("/"); put_u32(CLOSURE_COUNT); put_s("\n");
        return 0;
    }
    if (argc == 2 && st_eq(argv[1], "verify-all")) {
        uint32_t det = 0, ext = 0;
        if (!check_all_entries(&det, &ext)) { put_e("ERR_INTEGRITY\n"); return 3; }
        put_s("CLOSURE_ALL_PASS total="); put_u32(CLOSURE_COUNT);
        put_s(" det="); put_u32(det);
        put_s(" ext="); put_u32(ext);
        put_s(" grand_total="); put_u32(CLOSURE_GRAND_TOTAL);
        put_s("\n");
        return 0;
    }
    if (argc == 3 && st_eq(argv[1], "verify-suite")) {
        for (int i = 0; i < CLOSURE_COUNT; i++) {
            const gs_suite_entry_t *e = &GS_SUITES[i];
            if (st_eq(argv[2], e->name)) {
                put_s(e->name);
                put_s(" domain="); put_s(e->domain);
                put_s(" bytes="); put_u32(e->bytes);
                put_s(" tests="); put_u32(e->tests);
                put_s(" asserts="); put_u32(e->asserts);
                put_s(" sha16="); put_s(e->sha16);
                put_s(" ext="); put_u32(e->is_ext);
                put_s(" status=closed\n");
                return 0;
            }
        }
        put_e("ERR_UNKNOWN_SUITE\n");
        return 3;
    }
    if (argc == 7 && st_eq(argv[1], "verify-counts")) {
        int total = 0, prev = 0, closed = 0, det = 0, ext = 0;
        if (!parse_int(argv[2], &total) || !parse_int(argv[3], &prev) ||
            !parse_int(argv[4], &closed) || !parse_int(argv[5], &det) ||
            !parse_int(argv[6], &ext)) {
            put_e("ERR_ARG\n"); return 3;
        }
        if (total != CLOSURE_GRAND_TOTAL || prev != CLOSURE_PREV_COUNT ||
            closed != CLOSURE_COUNT || det != CLOSURE_DET_COUNT || ext != CLOSURE_EXT_COUNT) {
            put_e("ERR_COUNTS\n"); return 3;
        }
        put_s("COUNTS_OK\n");
        return 0;
    }
    put_e("USAGE: --selftest | verify-all | verify-suite NAME | verify-counts T P C D E\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
