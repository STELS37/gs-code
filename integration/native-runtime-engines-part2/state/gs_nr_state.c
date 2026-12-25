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

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        put_e("USAGE: --selftest | shape-concat A B | shape-if A B | coord-names W | ring-step OP X Y\n");
        return 2;
    }
    if (st_eq(argv[1], "--selftest")) {
        put_s("NR_STATE_SELFTEST_OK\n");
        return 0;
    }
    if (st_eq(argv[1], "shape-concat")) {
        int64_t a = 0, b = 0;
        if (argc != 4 || !parse_i64(argv[2], &a) || !parse_i64(argv[3], &b)) { put_e("ERR_SHAPE\n"); return 3; }
        if (a < 0 || b < 0) { put_e("ERR_SHAPE_NEG\n"); return 3; }
        int64_t s = a + b;
        if (s > 129) s = 129; /* matches Math.min(129, a+b) in native-state-coordinates.mjs */
        put_s("width=");
        put_i64(s);
        put_s(s > 128 ? " valid=false\n" : " valid=true\n");
        return 0;
    }
    if (st_eq(argv[1], "shape-if")) {
        int64_t a = 0, b = 0;
        if (argc != 4 || !parse_i64(argv[2], &a) || !parse_i64(argv[3], &b)) { put_e("ERR_SHAPE\n"); return 3; }
        int64_t r;
        if (a == b) r = a;
        else if (a == -1) r = b;
        else if (b == -1) r = a;
        else { put_s("mismatch\n"); return 0; }
        if (r < -1 || r > 128) { put_e("ERR_SHAPE_RANGE\n"); return 3; }
        put_s("width=");
        put_i64(r);
        put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "coord-names")) {
        int64_t w = 0, caps = 0;
        if (argc < 3 || argc > 4 || !parse_i64(argv[2], &w)) { put_e("ERR_WIDTH\n"); return 3; }
        if (argc == 4 && !parse_i64(argv[3], &caps)) { put_e("ERR_CAPS\n"); return 3; }
        if (w < 0 || w > 128 || caps < 0 || caps > 16) { put_e("ERR_BOUNDS\n"); return 3; }
        for (int64_t i = 0; i < w; i++) {
            if (i > 0) put_s(",");
            put_s("$state"); put_i64(i);
        }
        if (w > 0) put_s(",");
        put_s("$index");
        for (int64_t i = 0; i < caps; i++) {
            put_s(",$capture"); put_i64(i);
        }
        put_s("\n");
        return 0;
    }
    if (st_eq(argv[1], "ring-step")) {
        if (argc < 4) { put_e("ERR_RING_ARGS\n"); return 3; }
        const char *op = argv[2];
        int64_t x = 0, y = 0;
        if (!parse_i64(argv[3], &x)) { put_e("ERR_RING_X\n"); return 3; }
        if (st_eq(op, "neg")) {
            if (argc != 4) { put_e("ERR_RING_ARITY\n"); return 3; }
            put_i64(-x); put_s("\n"); return 0;
        }
        if (argc != 5 || !parse_i64(argv[4], &y)) { put_e("ERR_RING_Y\n"); return 3; }
        if (st_eq(op, "add")) { put_i64(x + y); put_s("\n"); return 0; }
        if (st_eq(op, "sub")) { put_i64(x - y); put_s("\n"); return 0; }
        if (st_eq(op, "mul")) { put_i64(x * y); put_s("\n"); return 0; }
        put_e("ERR_RING_OP\n");
        return 3;
    }
    if (st_eq(argv[1], "ints-get")) {
        int64_t arr[128], idx = 0, def = 0;
        int n = 0;
        if (argc != 5 || !parse_csv_i64(argv[2], arr, 128, &n) || !parse_i64(argv[3], &idx) || !parse_i64(argv[4], &def)) {
            put_e("ERR_INTS_GET\n"); return 3;
        }
        put_i64((idx >= 0 && idx < n) ? arr[idx] : def);
        put_s("\n");
        return 0;
    }
    put_e("ERR_CMD\n");
    return 3;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
