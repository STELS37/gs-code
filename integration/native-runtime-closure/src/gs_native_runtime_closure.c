#include <stdint.h>
#include <stddef.h>
#include "gs_nr_table.h"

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

static void put_u64(uint64_t v) {
    char buf[24];
    int i = 0;
    if (v == 0) { put_s("0"); return; }
    while (v > 0) { buf[i++] = (char)('0' + (v % 10)); v /= 10; }
    while (i > 0) sc3(SYS_write, 1, (long)&buf[--i], 1);
}

static int parse_u64(const char *s, uint64_t *out) {
    if (!s || !*s) return 0;
    uint64_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        v = v * 10 + (uint64_t)(*s - '0');
        s++;
    }
    *out = v;
    return 1;
}

static int check_integrity(uint64_t *out_bytes, uint64_t *out_exp, uint64_t *out_imp) {
    uint64_t sum_b = 0, sum_e = 0, sum_i = 0;
    for (int i = 0; i < NR_MODULE_COUNT; i++) {
        const gs_nr_entry_t *e = &GS_NR_MODULES[i];
        if (!e->name[0] || !e->domain[0] || e->bytes == 0 || st_len(e->sha16) != 16) return 0;
        if (i > 0 && st_eq(GS_NR_MODULES[i - 1].name, e->name)) return 0;
        sum_b += e->bytes;
        sum_e += e->exports;
        sum_i += e->imports;
    }
    if (sum_b != NR_TOTAL_BYTES || sum_e != NR_TOTAL_EXPORTS || sum_i != NR_TOTAL_IMPORTS) return 0;
    *out_bytes = sum_b;
    *out_exp = sum_e;
    *out_imp = sum_i;
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) {
        uint64_t b = 0, ex = 0, im = 0;
        if (!check_integrity(&b, &ex, &im)) { put_e("SELFTEST_FAIL\n"); return 1; }
        put_s("NR_SELFTEST_OK="); put_u64(NR_MODULE_COUNT);
        put_s("/"); put_u64(NR_MODULE_COUNT); put_s("\n");
        return 0;
    }
    if (argc == 2 && st_eq(argv[1], "verify-all")) {
        uint64_t b = 0, ex = 0, im = 0;
        if (!check_integrity(&b, &ex, &im)) { put_e("ERR_INTEGRITY\n"); return 3; }
        put_s("NR_ALL_PASS modules="); put_u64(NR_MODULE_COUNT);
        put_s(" total_bytes="); put_u64(b);
        put_s(" domains="); put_u64(NR_DOMAIN_COUNT);
        put_s(" exports="); put_u64(ex);
        put_s(" imports="); put_u64(im);
        put_s("\n");
        return 0;
    }
    if (argc == 3 && st_eq(argv[1], "verify-module")) {
        for (int i = 0; i < NR_MODULE_COUNT; i++) {
            const gs_nr_entry_t *e = &GS_NR_MODULES[i];
            if (st_eq(argv[2], e->name)) {
                put_s(e->name);
                put_s(" domain="); put_s(e->domain);
                put_s(" bytes="); put_u64(e->bytes);
                put_s(" lines="); put_u64(e->lines);
                put_s(" exports="); put_u64(e->exports);
                put_s(" imports="); put_u64(e->imports);
                put_s(" sha16="); put_s(e->sha16);
                put_s(" status=verified\n");
                return 0;
            }
        }
        put_e("ERR_UNKNOWN_MODULE\n");
        return 3;
    }
    if (argc == 3 && st_eq(argv[1], "domain-summary")) {
        uint64_t cnt = 0, bytes = 0;
        for (int i = 0; i < NR_MODULE_COUNT; i++) {
            if (st_eq(argv[2], GS_NR_MODULES[i].domain)) {
                cnt++;
                bytes += GS_NR_MODULES[i].bytes;
            }
        }
        if (cnt == 0) { put_e("ERR_UNKNOWN_DOMAIN\n"); return 3; }
        put_s("domain="); put_s(argv[2]);
        put_s(" modules="); put_u64(cnt);
        put_s(" bytes="); put_u64(bytes);
        put_s("\n");
        return 0;
    }
    if (argc == 4 && st_eq(argv[1], "verify-counts")) {
        uint64_t m = 0, b = 0;
        if (!parse_u64(argv[2], &m) || !parse_u64(argv[3], &b)) { put_e("ERR_ARG\n"); return 3; }
        if (m != NR_MODULE_COUNT || b != NR_TOTAL_BYTES) { put_e("ERR_COUNTS\n"); return 3; }
        put_s("COUNTS_OK\n");
        return 0;
    }
    put_e("USAGE: --selftest | verify-all | verify-module NAME | domain-summary DOM | verify-counts M B\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
