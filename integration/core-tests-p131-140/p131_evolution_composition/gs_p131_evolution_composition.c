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

static uint64_t fnv_mix(uint64_t h, const char *s) {
    for (size_t i = 0; s[i]; i++) { h ^= (uint64_t)(unsigned char)s[i]; h *= 1099511628211ULL; }
    return h;
}

static void put_hex16(uint64_t v) {
    static const char H[] = "0123456789abcdef";
    char b[16];
    for (int i = 15; i >= 0; i--) { b[i] = H[v & 0xfu]; v >>= 4; }
    sc3(SYS_write, 1, (long)b, 16);
}

/* Order-independent composition of two portable rule identities */
static int compose_rules(const char *r1, const char *r2, int reviewed_out, uint64_t *id_out) {
    if (!st_eq(r1, "ring_mul_add") && !st_eq(r1, "closed_clamp") && !st_eq(r1, "param_scale")) return 3;
    if (!st_eq(r2, "ring_mul_add") && !st_eq(r2, "closed_clamp") && !st_eq(r2, "param_scale")) return 3;
    if (reviewed_out) return 3;
    /* Canonicalize pair order so (a,b) and (b,a) converge */
    const char *a = r1, *b = r2;
    size_t la = st_len(a), lb = st_len(b);
    int swap = 0;
    if (lb < la) swap = 1;
    else if (la == lb) {
        for (size_t i = 0; i < la; i++) {
            if (b[i] < a[i]) { swap = 1; break; }
            if (b[i] > a[i]) break;
        }
    }
    if (swap) { const char *t = a; a = b; b = t; }
    uint64_t h = 14695981039346656037ULL;
    h = fnv_mix(h, a);
    h = fnv_mix(h, "+");
    h = fnv_mix(h, b);
    *id_out = h;
    return 0;
}

static int run_selftest(void) {
    uint64_t a = 0, b = 0, c = 0;
    int p = 0;
    if (compose_rules("ring_mul_add", "param_scale", 0, &a) == 0 &&
        compose_rules("param_scale", "ring_mul_add", 0, &b) == 0 && a == b) p++;
    if (compose_rules("closed_clamp", "param_scale", 0, &c) == 0 && c != a) p++;
    if (compose_rules("ring_mul_add", "param_scale", 1, &c) == 3) p++;
    if (compose_rules("unknown", "param_scale", 0, &c) == 3) p++;
    if (p == 4) { put_s("SELFTEST_OK=4\n"); return 0; }
    put_e("SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && st_eq(argv[1], "--selftest")) return run_selftest();
    if (argc == 5 && st_eq(argv[1], "compose")) {
        int rev = st_eq(argv[4], "true") ? 1 : (st_eq(argv[4], "false") ? 0 : -1);
        if (rev < 0) { put_e("ERR_BOOL\n"); return 3; }
        uint64_t id = 0;
        if (compose_rules(argv[2], argv[3], rev, &id) != 0) { put_e("ERR_COMPOSE\n"); return 3; }
        put_s("status=composed id="); put_hex16(id); put_s("\n"); return 0;
    }
    if (argc == 4 && st_eq(argv[1], "converge")) {
        uint64_t id1 = 0, id2 = 0;
        if (compose_rules(argv[2], argv[3], 0, &id1) != 0 ||
            compose_rules(argv[3], argv[2], 0, &id2) != 0) { put_e("ERR_COMPOSE\n"); return 3; }
        put_s(id1 == id2 ? "converged=true\n" : "converged=false\n"); return 0;
    }
    put_e("USAGE: compose r1 r2 reviewed_out | converge r1 r2 | --selftest\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
