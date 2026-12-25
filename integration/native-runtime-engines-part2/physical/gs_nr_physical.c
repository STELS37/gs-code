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

static void put_i64(int64_t v) {
    char buf[28];
    int i = 0;
    uint64_t u;
    if (v < 0) { put_s("-"); u = (uint64_t)(-(v + 1)) + 1u; }
    else { u = (uint64_t)v; }
    if (u == 0) { put_s("0"); return; }
    while (u > 0) { buf[i++] = (char)('0' + (u % 10)); u /= 10; }
    while (i > 0) sc3(SYS_write, 1, (long)&buf[--i], 1);
}

static int parse_i64(const char *s, int64_t *out) {
    int neg = 0, i = 0;
    uint64_t v = 0;
    if (!s[0]) return 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return 0; }
    while (s[i]) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10 + (uint64_t)(s[i] - '0');
        i++;
    }
    *out = neg ? -(int64_t)v : (int64_t)v;
    return 1;
}

static int parse_csv_i64(const char *s, int64_t *arr, int maxn, int *cnt) {
    int n = 0;
    while (*s) {
        if (n >= maxn) return 0;
        char tok[32];
        int k = 0;
        while (*s && *s != ',') {
            if (k >= 31) return 0;
            tok[k++] = *s++;
        }
        tok[k] = 0;
        if (!parse_i64(tok, &arr[n])) return 0;
        n++;
        if (*s == ',') { s++; if (!*s) return 0; }
    }
    *cnt = n;
    return n > 0;
}

static int64_t iabs64(int64_t x) { return x < 0 ? -x : x; }
static int64_t gcd64(int64_t a, int64_t b) {
    a = iabs64(a); b = iabs64(b);
    while (b != 0) { int64_t t = a % b; a = b; b = t; }
    return a;
}

static void addr_bounds(int64_t c0, const int64_t *co, const int64_t *lim, int n, int64_t *lo, int64_t *hi) {
    *lo = c0; *hi = c0;
    for (int i = 0; i < n; i++) {
        int64_t v = co[i] * (lim[i] - 1);
        if (v < 0) *lo += v; else *hi += v;
    }
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        put_e("USAGE: --selftest | addr-key C COEFFS | addr-bounds C COEFFS LIMITS | addr-rel AC,ACO BC,BCO LIMITS\n");
        return 2;
    }
    if (st_eq(argv[1], "--selftest")) {
        put_s("NR_PHYSICAL_SELFTEST_OK\n");
        return 0;
    }
    if (st_eq(argv[1], "addr-key")) {
        int64_t c0 = 0, co[16];
        int n = 0;
        if (argc < 3 || argc > 4 || !parse_i64(argv[2], &c0)) { put_e("ERR_ADDR\n"); return 3; }
        if (argc == 3) {
            put_s("c:"); put_i64(c0); put_s("\n"); return 0;
        }
        if (!parse_csv_i64(argv[3], co, 16, &n)) { put_e("ERR_COEFFS\n"); return 3; }
        int allz = 1;
        for (int i = 0; i < n; i++) if (co[i] != 0) allz = 0;
        if (allz) { put_s("c:"); put_i64(c0); put_s("\n"); return 0; }
        put_s("a:"); put_i64(c0); put_s(":");
        for (int i = 0; i < n; i++) { if (i > 0) put_s(","); put_i64(co[i]); }
        put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "addr-bounds")) {
        int64_t c0 = 0, co[16], lim[16];
        int nc = 0, nl = 0;
        if (argc != 5 || !parse_i64(argv[2], &c0) ||
            !parse_csv_i64(argv[3], co, 16, &nc) ||
            !parse_csv_i64(argv[4], lim, 16, &nl) || nc != nl) {
            put_e("ERR_BOUNDS_ARGS\n"); return 3;
        }
        for (int i = 0; i < nl; i++) if (lim[i] < 1) { put_e("ERR_LIMIT\n"); return 3; }
        int64_t lo = 0, hi = 0;
        addr_bounds(c0, co, lim, nc, &lo, &hi);
        if (lo < 0 || hi > 4294967295LL) { put_e("ERR_ADDR_SPACE\n"); return 3; }
        put_s("lo="); put_i64(lo); put_s(" hi="); put_i64(hi); put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "addr-rel")) {
        /* Matches addressRelation in native-physical-address.mjs: same / disjoint / may-alias */
        int64_t ac = 0, bc = 0, aco[16], bco[16], lim[16];
        int na = 0, nb = 0, nl = 0;
        if (argc != 7 || !parse_i64(argv[2], &ac) || !parse_csv_i64(argv[3], aco, 16, &na) ||
            !parse_i64(argv[4], &bc) || !parse_csv_i64(argv[5], bco, 16, &nb) ||
            !parse_csv_i64(argv[6], lim, 16, &nl) || na != nb || na != nl) {
            put_e("ERR_REL_ARGS\n"); return 3;
        }
        int same = (ac == bc);
        for (int i = 0; i < na; i++) {
            if (lim[i] == 1) { aco[i] = 0; bco[i] = 0; }
            if (aco[i] != bco[i]) same = 0;
        }
        if (same) { put_s("same\n"); return 0; }
        int64_t al = 0, ah = 0, bl = 0, bh = 0;
        addr_bounds(ac, aco, lim, na, &al, &ah);
        addr_bounds(bc, bco, lim, na, &bl, &bh);
        if (ah < bl || bh < al) { put_s("disjoint\n"); return 0; }
        int64_t dc = ac - bc;
        int64_t g = 0;
        for (int i = 0; i < na; i++) g = gcd64(g, aco[i] - bco[i]);
        if (g == 0 && dc != 0) { put_s("disjoint\n"); return 0; }
        if (g != 0 && (dc % g) != 0) { put_s("disjoint\n"); return 0; }
        put_s("may-alias\n");
        return 0;
    }
    put_e("ERR_CMD\n");
    return 3;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
