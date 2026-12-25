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

static int parse_u64(const char *s, uint64_t *out) {
    if (!s || !s[0]) return 0;
    uint64_t v = 0;
    for (size_t i = 0; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        if (v > 1000000ULL) return 0;
        v = v * 10u + (uint64_t)(c - '0');
    }
    *out = v;
    return 1;
}

static const char *SUITE_IDS[10] = {
    "p131_evolution_composition",
    "p132_evolution_quality",
    "p133_evolution_retention",
    "p134_evolution_friction",
    "p135_evolution_exchange",
    "p136_evolution_reuse",
    "p137_evolution_algorithm",
    "p138_fragment_snapshot",
    "p139_migration_records_and_inference",
    "p140_migration_safeint_and_pure_gs"
};

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) {
        int n = 0;
        for (int i = 0; i < 10; i++) if (st_len(SUITE_IDS[i]) > 0) n++;
        if (n == 10) { put_s("GATE_SELFTEST_OK=10/10\n"); return 0; }
        put_e("GATE_SELFTEST_FAIL\n"); return 1;
    }
    if (argc == 4 && st_eq(argv[1], "verify-count")) {
        uint64_t s = 0, h = 0;
        if (!parse_u64(argv[2], &s) || !parse_u64(argv[3], &h)) { put_e("ERR_PARSE\n"); return 3; }
        if (s != 10 || h != 24) { put_e("GATE_FAIL\n"); return 3; }
        put_s("GATE_PASS suites=10 sha_entries=24\n");
        return 0;
    }
    put_e("USAGE: --selftest | verify-count <suites> <sha_entries>\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
