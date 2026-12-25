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

static void put_hex64(uint64_t v) {
    static const char H[] = "0123456789abcdef";
    char buf[16];
    for (int i = 15; i >= 0; i--) { buf[i] = H[v & 0xfu]; v >>= 4; }
    sc3(SYS_write, 1, (long)buf, 16);
}

static uint64_t fnv1a_str(uint64_t h, const char *s) {
    for (size_t i = 0; s[i]; i++) {
        h ^= (uint64_t)(unsigned char)s[i];
        h *= 1099511628211ULL;
    }
    return h;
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

/* Alpha-canonical structural goal family fingerprint:
 * ignores function name and parameter name, preserves domain, op, literal delta, arity/count.
 */
static int family_fp(const char *domain, const char *op, uint64_t lit, uint64_t guard_kind, uint64_t *out) {
    if (!st_eq(domain, "baseline") && !st_eq(domain, "inputs") && !st_eq(domain, "edge")) return 3;
    if (!st_eq(op, "add") && !st_eq(op, "mul") && !st_eq(op, "sub")) return 3;
    if (guard_kind > 2) return 3;
    uint64_t h = 14695981039346656037ULL;
    h = fnv1a_str(h, domain);
    h = fnv1a_str(h, "|");
    h = fnv1a_str(h, op);
    h = fnv1a_str(h, "|");
    for (int i = 0; i < 8; i++) {
        h ^= (lit >> (i * 8)) & 0xffu;
        h *= 1099511628211ULL;
    }
    h ^= guard_kind;
    h *= 1099511628211ULL;
    *out = h;
    return 0;
}

static int run_selftest(void) {
    uint64_t a = 0, b = 0, c = 0, d = 0;
    int p = 0;
    if (family_fp("baseline", "add", 3, 1, &a) == 0 && family_fp("baseline", "add", 3, 1, &b) == 0 && a == b) p++;
    if (family_fp("inputs", "add", 3, 1, &c) == 0 && c != a) p++;
    if (family_fp("baseline", "add", 4, 1, &d) == 0 && d != a) p++;
    if (family_fp("invalid", "add", 3, 1, &a) == 3) p++;
    if (family_fp("baseline", "xor", 3, 1, &a) == 3) p++;
    if (p == 5) { put_s("SELFTEST_OK=5\n"); return 0; }
    put_e("SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 6 && st_eq(argv[1], "family")) {
        uint64_t lit = 0, g = 0, fp = 0;
        if (!parse_u64(argv[4], &lit) || !parse_u64(argv[5], &g)) { put_e("ERR_PARSE\n"); return 3; }
        if (family_fp(argv[2], argv[3], lit, g, &fp) != 0) { put_e("ERR_DOMAIN\n"); return 3; }
        put_hex64(fp); put_s("\n"); return 0;
    }
    if (argc == 10 && st_eq(argv[1], "equiv")) {
        uint64_t l1 = 0, g1 = 0, l2 = 0, g2 = 0, f1 = 0, f2 = 0;
        if (!parse_u64(argv[4], &l1) || !parse_u64(argv[5], &g1) ||
            !parse_u64(argv[8], &l2) || !parse_u64(argv[9], &g2)) { put_e("ERR_PARSE\n"); return 3; }
        if (family_fp(argv[2], argv[3], l1, g1, &f1) != 0 || family_fp(argv[6], argv[7], l2, g2, &f2) != 0) {
            put_e("ERR_DOMAIN\n"); return 3;
        }
        put_s(f1 == f2 ? "true\n" : "false\n"); return 0;
    }
    put_e("USAGE: family dom op lit guard | equiv d1 o1 l1 g1 d2 o2 l2 g2 | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
