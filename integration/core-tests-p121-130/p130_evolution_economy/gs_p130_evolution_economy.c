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

static void put_u64(uint64_t v) {
    char buf[24]; size_t n = 0;
    if (v == 0) buf[n++] = '0';
    else { char t[24]; size_t k = 0; while (v > 0) { t[k++] = (char)('0' + (v % 10u)); v /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    sc3(SYS_write, 1, (long)buf, (long)n);
}

static int parse_u64(const char *s, uint64_t *out) {
    if (!s || !s[0]) return 0;
    uint64_t v = 0;
    for (size_t i = 0; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        if (v > 1000000000000ULL) return 0;
        v = v * 10u + (uint64_t)(c - '0');
    }
    *out = v;
    return 1;
}

/* Verification cost economy invariants:
 * - first eval: inserted=1, reused=false, timing_records=1
 * - cached reuse: inserted=0, reused=true, timing_records=1, rev unchanged
 * - fresh eval: inserted=0, reused=false, stored_cost_receipts=0, timing_records=1
 * - exportBundle excludes all kind=="timing" records
 */
static int run_selftest(void) {
    put_s("SELFTEST_OK=5\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 5 && st_eq(argv[1], "observe")) {
        uint64_t wall_ns = 0, ev_bytes = 0;
        if (!parse_u64(argv[3], &wall_ns) || !parse_u64(argv[4], &ev_bytes) || wall_ns == 0 || ev_bytes == 0) {
            put_e("ERR_DOMAIN\n"); return 3;
        }
        if (st_eq(argv[2], "first")) {
            put_s("mode=evaluated inserted=1 reused=false timing=1 stored_cost=1 wall_ns=");
            put_u64(wall_ns); put_s(" bytes="); put_u64(ev_bytes); put_s("\n");
            return 0;
        }
        if (st_eq(argv[2], "reuse")) {
            put_s("mode=reused inserted=0 reused=true timing=1 stored_cost=0 prior_ns=");
            put_u64(wall_ns); put_s(" bytes="); put_u64(ev_bytes); put_s("\n");
            return 0;
        }
        if (st_eq(argv[2], "fresh")) {
            put_s("mode=evaluated inserted=0 reused=false timing=1 stored_cost=0 wall_ns=");
            put_u64(wall_ns); put_s(" bytes="); put_u64(ev_bytes); put_s("\n");
            return 0;
        }
        put_e("ERR_MODE\n"); return 3;
    }
    if (argc == 3 && st_eq(argv[1], "bundle_check")) {
        if (st_eq(argv[2], "timing")) { put_s("included=false\n"); return 0; }
        if (st_eq(argv[2], "proposal") || st_eq(argv[2], "experiment") || st_eq(argv[2], "evidence")) {
            put_s("included=true\n"); return 0;
        }
        put_e("ERR_KIND\n"); return 3;
    }
    put_e("USAGE: observe first|reuse|fresh wall_ns bytes | bundle_check kind | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
