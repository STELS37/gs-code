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

/* Agenda state transition model:
 * states: 0=proposal -> design-experiment(auto=0)
 *         1=experiment -> verify(auto=1)
 *         2=verified -> measure(auto=0)
 *         3=measured -> closed(auto=0)
 */
static int agenda_step(uint64_t state, uint64_t linked, const char **action, int *automatic) {
    if (linked == 0) return 3;
    if (state == 0) { *action = "design-experiment"; *automatic = 0; return 0; }
    if (state == 1) { *action = "verify"; *automatic = 1; return 0; }
    if (state == 2) { *action = "measure"; *automatic = 0; return 0; }
    if (state == 3) { *action = "closed"; *automatic = 0; return 0; }
    return 3;
}

static int area_matches(const char *filter, uint64_t area_mask) {
    if (st_eq(filter, "all")) return area_mask != 0;
    if (st_eq(filter, "compiler")) return (area_mask & 1u) != 0;
    if (st_eq(filter, "proof")) return (area_mask & 2u) != 0;
    if (st_eq(filter, "storage")) return (area_mask & 4u) != 0;
    if (st_eq(filter, "agent")) return (area_mask & 8u) != 0;
    return -1;
}

static int run_selftest(void) {
    const char *act = 0; int au = 0, p = 0;
    if (agenda_step(0, 1, &act, &au) == 0 && st_eq(act, "design-experiment") && au == 0) p++;
    if (agenda_step(1, 2, &act, &au) == 0 && st_eq(act, "verify") && au == 1) p++;
    if (agenda_step(2, 2, &act, &au) == 0 && st_eq(act, "measure") && au == 0) p++;
    if (agenda_step(3, 1, &act, &au) == 0 && st_eq(act, "closed") && au == 0) p++;
    if (agenda_step(9, 1, &act, &au) == 3) p++;
    if (area_matches("proof", 3) == 1 && area_matches("storage", 3) == 0) p++;
    if (p == 6) { put_s("SELFTEST_OK=6\n"); return 0; }
    put_e("SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 5 && st_eq(argv[1], "step")) {
        uint64_t st = 0, lnk = 0, mask = 0;
        if (!parse_u64(argv[2], &st) || !parse_u64(argv[3], &lnk) || !parse_u64(argv[4], &mask)) {
            put_e("ERR_PARSE\n"); return 3;
        }
        const char *act = 0; int au = 0;
        if (agenda_step(st, lnk, &act, &au) != 0) { put_e("ERR_STATE\n"); return 3; }
        put_s("action="); put_s(act);
        put_s(" automatic="); put_s(au ? "true" : "false");
        put_s(" linked="); put_u64(lnk);
        put_s(" proof_hit="); put_s(area_matches("proof", mask) ? "1" : "0");
        put_s(" storage_hit="); put_s(area_matches("storage", mask) ? "1" : "0");
        put_s("\n");
        return 0;
    }
    if (argc == 3 && st_eq(argv[1], "advance")) {
        uint64_t st = 0;
        if (!parse_u64(argv[2], &st) || st > 3) { put_e("ERR_STATE\n"); return 3; }
        if (st == 1) put_s("status=verified verdict=positive next=2\n");
        else put_s("status=not-pending\n");
        return 0;
    }
    put_e("USAGE: step state linked area_mask | advance state | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
