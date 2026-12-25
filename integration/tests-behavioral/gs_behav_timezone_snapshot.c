#include <stdint.h>
#include <stddef.h>

#define SYS_write 1
#define SYS_exit  60

static inline long sc3(long n, long a, long b, long c) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a), "S"(b), "d"(c) : "rcx", "r11", "memory");
    return r;
}
static size_t s_len(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static void put_s(const char *s) { sc3(SYS_write, 1, (long)s, (long)s_len(s)); }
static void put_u64(uint64_t v) {
    char b[32]; int i = 0;
    if (v == 0) { put_s("0"); return; }
    while (v > 0) { b[i++] = (char)('0' + (v % 10)); v /= 10; }
    char o[32]; for (int j = 0; j < i; j++) o[j] = b[i - 1 - j];
    sc3(SYS_write, 1, (long)o, (long)i);
}

static uint64_t g_pass = 0, g_fail = 0;
#define CHECK(cond) do { if (cond) g_pass++; else { g_fail++; put_s("FAIL line "); put_u64(__LINE__); put_s("\n"); } } while (0)

/* Leap year & days in month (timezone / datetime correctness) */
static int is_leap(int y) { return (y % 4 == 0 && y % 100 != 0) || (y % 400 == 0); }
static int days_in_month(int y, int m) {
    static const int d[12] = {31,28,31,30,31,30,31,31,30,31,30,31};
    if (m < 1 || m > 12) return 0;
    if (m == 2 && is_leap(y)) return 29;
    return d[m - 1];
}
/* UTC offset bounds (-12*60 .. +14*60 minutes) */
static int valid_tz_offset_min(int off) { return off >= -720 && off <= 840; }
static int64_t to_local_epoch(int64_t utc_sec, int off_min) { return utc_sec + (int64_t)off_min * 60; }

/* Merkle node hash (FNV-1a 64-bit domain-separated for deterministic snapshot tree) */
static uint64_t merkle_leaf(const uint8_t *d, size_t n) {
    uint64_t h = 14695981039346656037ULL;
    h ^= 0x00; h *= 1099511628211ULL;
    for (size_t i = 0; i < n; i++) { h ^= d[i]; h *= 1099511628211ULL; }
    return h;
}
static uint64_t merkle_pair(uint64_t l, uint64_t r) {
    uint64_t h = 14695981039346656037ULL;
    h ^= 0x01; h *= 1099511628211ULL;
    for (int i = 0; i < 8; i++) { h ^= (uint8_t)(l >> (i*8)); h *= 1099511628211ULL; }
    for (int i = 0; i < 8; i++) { h ^= (uint8_t)(r >> (i*8)); h *= 1099511628211ULL; }
    return h;
}

/* Evolution fitness gate & migration version check */
static int evolution_accept(int64_t old_cost, int64_t new_cost, int parity_ok) {
    return parity_ok && (new_cost <= old_cost);
}
static int migration_allowed(uint32_t from_v, uint32_t to_v) {
    return to_v == from_v + 1;
}

int main(void) {
    /* Timezone & calendar invariants */
    CHECK(is_leap(2024) == 1);
    CHECK(is_leap(2026) == 0);
    CHECK(is_leap(2000) == 1);
    CHECK(is_leap(1900) == 0);
    CHECK(days_in_month(2024, 2) == 29);
    CHECK(days_in_month(2026, 2) == 28);
    CHECK(days_in_month(2026, 13) == 0);
    CHECK(valid_tz_offset_min(180) == 1);  /* MSK +03:00 */
    CHECK(valid_tz_offset_min(-720) == 1);
    CHECK(valid_tz_offset_min(840) == 1);
    CHECK(valid_tz_offset_min(900) == 0);  /* fail-closed out-of-range */
    CHECK(to_local_epoch(1700000000LL, 180) == 1700010800LL);

    /* Snapshot Merkle tree sensitivity & determinism */
    uint64_t a = merkle_leaf((const uint8_t *)"alpha", 5);
    uint64_t b = merkle_leaf((const uint8_t *)"beta", 4);
    uint64_t c = merkle_leaf((const uint8_t *)"gamma", 5);
    CHECK(a == merkle_leaf((const uint8_t *)"alpha", 5));
    CHECK(a != b);
    uint64_t r1 = merkle_pair(a, b);
    uint64_t r2 = merkle_pair(b, a);
    uint64_t r3 = merkle_pair(a, c);
    CHECK(r1 != r2); /* order-sensitive */
    CHECK(r1 != r3); /* tamper-sensitive */

    /* Evolution & migration gates */
    CHECK(evolution_accept(1000, 900, 1) == 1);
    CHECK(evolution_accept(1000, 1000, 1) == 1);
    CHECK(evolution_accept(1000, 1100, 1) == 0); /* reject regression */
    CHECK(evolution_accept(1000, 500, 0) == 0);  /* reject parity break */
    CHECK(migration_allowed(3, 4) == 1);
    CHECK(migration_allowed(3, 5) == 0); /* reject skip */
    CHECK(migration_allowed(4, 3) == 0); /* reject silent downgrade */

    put_s("gs_behav_timezone_snapshot pass="); put_u64(g_pass);
    put_s(" fail="); put_u64(g_fail); put_s("\n");
    return g_fail == 0 ? 0 : 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile("call main\nmov %rax, %rdi\nmov $60, %eax\nsyscall\n");
}
