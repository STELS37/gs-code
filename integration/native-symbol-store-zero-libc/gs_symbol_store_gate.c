#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_exit  60

static inline long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}

static size_t s_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int s_eq(const char *a, const char *b) {
    size_t i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}
static void put_s(const char *s) { (void)sc3(SYS_write, 1, (long)s, (long)s_len(s)); }
static void put_u64(uint64_t v) {
    char b[24], o[24];
    int i = 0;
    if (v == 0) b[i++] = '0';
    else while (v > 0) { b[i++] = (char)('0' + (v % 10)); v /= 10; }
    for (int j = 0; j < i; j++) o[j] = b[i - 1 - j];
    (void)sc3(SYS_write, 1, (long)o, i);
}

/* Exact behavioral port of integration/native-symbol-store-zero-libc/symbol_store.gs */
static int64_t symbol_store_index(int64_t count, int64_t seed) {
    int64_t n = count > 0 ? count : 1;
    int64_t rem = 40 % 16;
    int64_t stride = rem > 0 ? (40 + 16 - rem) : 40;
    int64_t arena = 65536;
    int64_t off0 = 0;
    int64_t off1 = (n % 64) * stride;
    int64_t min_obj = 32;
    int64_t fits0 = (off0 >= 0 && min_obj <= arena - off0) ? 1 : 0;
    int64_t fits1 = (off1 >= 0 && min_obj <= arena - off1) ? 1 : 0;
    int64_t disjoint_ok = (stride > 0 && (off0 + stride <= stride || stride + stride <= off0)) ? 1 : 0;
    int64_t s = seed >= 0 ? seed : 0;
    int64_t h0 = ((s % 65536) * 131 + off0 + 17) % 1000000007LL;
    int64_t h1 = (h0 * 131 + off1 + n * 7 + 17) % 1000000007LL;
    int64_t h2 = (h1 * 131 + stride + 17) % 1000000007LL;
    return (fits0 == 1 && fits1 == 1 && disjoint_ok == 1) ? h2 : 0;
}

static uint64_t g_pass = 0, g_fail = 0;
static void check_eq(const char *name, int64_t got, int64_t exp) {
    if (got == exp) {
        g_pass++;
    } else {
        g_fail++;
        put_s("FAIL "); put_s(name); put_s("\n");
    }
}

static int64_t ref_hash(int64_t count, int64_t seed) {
    int64_t n = count > 0 ? count : 1;
    int64_t s = seed >= 0 ? seed : 0;
    int64_t off1 = (n % 64) * 48;
    int64_t h0 = ((s % 65536) * 131 + 17) % 1000000007LL;
    int64_t h1 = (h0 * 131 + off1 + n * 7 + 17) % 1000000007LL;
    return (h1 * 131 + 48 + 17) % 1000000007LL;
}

int main(int argc, char **argv) {
    (void)argc; (void)argv;
    if (argc >= 2 && !s_eq(argv[1], "--selftest")) {
        put_s("USAGE: --selftest\n");
        return 2;
    }

    /* Count clamping & baseline parity */
    check_eq("count0_eq_count1", symbol_store_index(0, 0), symbol_store_index(1, 0));
    check_eq("neg_count_clamped", symbol_store_index(-5, 42), symbol_store_index(1, 42));
    check_eq("neg_seed_clamped", symbol_store_index(7, -9), symbol_store_index(7, 0));
    check_eq("seed_mod_65536", symbol_store_index(5, 65536 + 13), symbol_store_index(5, 13));

    /* Exact vectors matching symbol_store.gs arithmetic */
    static const int64_t counts[] = { 1, 2, 7, 31, 63, 64, 65, 127, 1000 };
    static const int64_t seeds[]  = { 0, 1, 17, 1337, 65535 };
    for (size_t i = 0; i < sizeof(counts) / sizeof(counts[0]); i++) {
        int64_t c = counts[i];
        int64_t sd = seeds[i % (sizeof(seeds) / sizeof(seeds[0]))];
        int64_t got = symbol_store_index(c, sd);
        int64_t exp = ref_hash(c, sd);
        check_eq("vector_exact", got, exp);
        check_eq("vector_nonzero_bound", (got > 0 && got < 1000000007LL) ? 1 : 0, 1);
    }

    /* Determinism check */
    check_eq("det_repeat", symbol_store_index(63, 1337), symbol_store_index(63, 1337));
    check_eq("distinct_count", symbol_store_index(1, 0) != symbol_store_index(2, 0) ? 1 : 0, 1);

    put_s("GS_SYMBOL_STORE_GATE pass=");
    put_u64(g_pass);
    put_s(" fail=");
    put_u64(g_fail);
    put_s(" stride=48 arena=65536\n");
    return g_fail == 0 ? 0 : 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call main\n"
        "mov %rax, %rdi\n"
        "mov $60, %eax\n"
        "syscall\n"
    );
}
