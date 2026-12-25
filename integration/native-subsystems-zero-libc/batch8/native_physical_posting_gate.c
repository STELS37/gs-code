#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 8:
 *  1. examples/native-physical-batch.gs (increment cell kernel, count=1024)
 *  2. examples/native-physical-lifetime.gs (reuse shared arena, count=2048, aliasing)
 *  3. examples/native-posting.gs (can_post preconditions & postconditions)
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   101 = physical batch cell index / invariant violated
 *   102 = physical lifetime index / aliasing invariant violated
 *   103 = posting precondition / postcondition violated
 */

static void write_cstr(int64_t fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) (void)gs_sys_write_all(fd, s, n);
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    uint64_t i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    else if (s[0] == '+') { i = 1; }
    if (!s[i]) return 0;
    uint64_t acc = 0;
    uint64_t limit = neg ? ((uint64_t)1 << 63) : (((uint64_t)1 << 63) - 1u);
    for (; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (acc > (limit - d) / 10u) return 0;
        acc = acc * 10u + d;
    }
    *out = neg ? ((acc == ((uint64_t)1 << 63)) ? (int64_t)acc : -(int64_t)acc) : (int64_t)acc;
    return 1;
}

static void write_u64(int64_t fd, uint64_t u) {
    char tmp[32], out[32];
    uint64_t k = 0, o = 0;
    if (u == 0) { out[o++] = '0'; (void)gs_sys_write_all(fd, out, o); return; }
    while (u > 0) { tmp[k++] = (char)('0' + (int)(u % 10u)); u /= 10u; }
    while (k > 0) out[o++] = tmp[--k];
    (void)gs_sys_write_all(fd, out, o);
}

static void write_i64(int64_t fd, int64_t v) {
    if (v < 0) {
        write_cstr(fd, "-");
        write_u64(fd, (uint64_t)(-(v + 1)) + 1u);
    } else {
        write_u64(fd, (uint64_t)v);
    }
}

/* 1. Physical batch kernel: increment(i:index(1024), delta)->word32 */
#define CELL_COUNT 1024
static uint32_t g_counters[CELL_COUNT];

static int physical_increment(int64_t idx, uint32_t delta, uint32_t *out_old, uint32_t *out_next) {
    if (idx < 0 || idx >= CELL_COUNT) return 101;
    uint32_t old_v = g_counters[idx];
    uint32_t next_v = (uint32_t)(old_v + delta);
    g_counters[idx] = next_v;
    if (out_old) *out_old = old_v;
    if (out_next) *out_next = next_v;
    return (g_counters[idx] == next_v) ? 0 : 101;
}

/* 2. Physical lifetime kernel: reuse(i, j, x) over shared arena[2048] */
static uint32_t g_arena[CELL_COUNT * 2];

static int physical_reuse(int64_t i, int64_t j, uint32_t x, uint32_t *out_w) {
    if (i < 0 || i >= CELL_COUNT || j < 0 || j >= CELL_COUNT) return 102;
    uint32_t *first = &g_arena[0];
    uint32_t *second = &g_arena[CELL_COUNT];
    first[i] = x;
    first[j] = (uint32_t)(x + 1u);
    uint32_t v = first[i];
    second[i] = v;
    second[j] = (uint32_t)(v + 2u);
    uint32_t w = second[i];
    uint32_t expected = (i == j) ? (uint32_t)(x + 3u) : x;
    if (w != expected) return 102;
    if (out_w) *out_w = w;
    return 0;
}

/* 3. Posting contract: can_post(confirmed, bid, offer) */
static int posting_can_post(int64_t confirmed, int64_t bid, int64_t offer, int *out_result) {
    if ((confirmed != 0 && confirmed != 1) || bid < 0 || offer <= 0) return 103;
    int res = (confirmed || (bid > 0 && bid < offer)) ? 1 : 0;
    /* ensures !confirmed || result */
    if (confirmed && !res) return 103;
    /* ensures !result || confirmed || (bid > 0 && bid < offer) */
    if (res && !confirmed && !(bid > 0 && bid < offer)) return 103;
    if (out_result) *out_result = res;
    return 0;
}

static int run_selftest(void) {
    int passed = 0;
    uint32_t old_v = 0, next_v = 0, w = 0;
    int res = 0;

    /* 1. Physical batch tests */
    for (int k = 0; k < CELL_COUNT; k++) g_counters[k] = 0;
    if (physical_increment(0, 42u, &old_v, &next_v) != 0 || old_v != 0u || next_v != 42u) return 30;
    passed++;
    if (physical_increment(0, 8u, &old_v, &next_v) != 0 || old_v != 42u || next_v != 50u) return 30;
    passed++;
    g_counters[1023] = 0xffffffffu;
    if (physical_increment(1023, 1u, &old_v, &next_v) != 0 || next_v != 0u) return 30;
    passed++;
    if (physical_increment(-1, 1u, &old_v, &next_v) != 101) return 30;
    passed++;
    if (physical_increment(1024, 1u, &old_v, &next_v) != 101) return 30;
    passed++;

    /* 2. Physical lifetime tests (disjoint & aliased & wrapping) */
    if (physical_reuse(1, 2, 10u, &w) != 0 || w != 10u) return 30;
    passed++;
    if (physical_reuse(5, 5, 10u, &w) != 0 || w != 13u) return 30;
    passed++;
    if (physical_reuse(1023, 1023, 0xffffffffu, &w) != 0 || w != 2u) return 30;
    passed++;
    if (physical_reuse(0, 1024, 1u, &w) != 102) return 30;
    passed++;
    if (physical_reuse(-1, 0, 1u, &w) != 102) return 30;
    passed++;

    /* 3. Posting contract tests */
    if (posting_can_post(1, 0, 100, &res) != 0 || res != 1) return 30;
    passed++;
    if (posting_can_post(0, 50, 100, &res) != 0 || res != 1) return 30;
    passed++;
    if (posting_can_post(0, 0, 100, &res) != 0 || res != 0) return 30;
    passed++;
    if (posting_can_post(0, 100, 100, &res) != 0 || res != 0) return 30;
    passed++;
    if (posting_can_post(0, -1, 100, &res) != 103) return 30;
    passed++;
    if (posting_can_post(0, 10, 0, &res) != 103) return 30;
    passed++;
    if (posting_can_post(2, 10, 100, &res) != 103) return 30;
    passed++;

    write_cstr(1, "SELFTEST_OK cases=");
    write_i64(1, passed);
    write_cstr(1, "\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && cstr_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 5 && cstr_eq(argv[1], "--increment")) {
        int64_t idx = 0, init_v = 0, delta = 0;
        if (!parse_i64(argv[2], &idx) || !parse_i64(argv[3], &init_v) || !parse_i64(argv[4], &delta)) return 2;
        if (init_v < 0 || init_v > 0xffffffffLL || delta < 0 || delta > 0xffffffffLL) return 101;
        if (idx >= 0 && idx < CELL_COUNT) g_counters[idx] = (uint32_t)init_v;
        uint32_t old_v = 0, next_v = 0;
        int rc = physical_increment(idx, (uint32_t)delta, &old_v, &next_v);
        if (rc != 0) return rc;
        write_cstr(1, "{\"i\":");
        write_i64(1, idx);
        write_cstr(1, ",\"old\":");
        write_u64(1, old_v);
        write_cstr(1, ",\"next\":");
        write_u64(1, next_v);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 5 && cstr_eq(argv[1], "--reuse")) {
        int64_t i = 0, j = 0, x = 0;
        if (!parse_i64(argv[2], &i) || !parse_i64(argv[3], &j) || !parse_i64(argv[4], &x)) return 2;
        if (x < 0 || x > 0xffffffffLL) return 102;
        uint32_t w = 0;
        int rc = physical_reuse(i, j, (uint32_t)x, &w);
        if (rc != 0) return rc;
        write_cstr(1, "{\"i\":");
        write_i64(1, i);
        write_cstr(1, ",\"j\":");
        write_i64(1, j);
        write_cstr(1, ",\"w\":");
        write_u64(1, w);
        write_cstr(1, ",\"aliased\":");
        write_cstr(1, (i == j) ? "true" : "false");
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 5 && cstr_eq(argv[1], "--can-post")) {
        int64_t confirmed = 0, bid = 0, offer = 0;
        if (!parse_i64(argv[2], &confirmed) || !parse_i64(argv[3], &bid) || !parse_i64(argv[4], &offer)) return 2;
        int res = 0;
        int rc = posting_can_post(confirmed, bid, offer, &res);
        if (rc != 0) return rc;
        write_cstr(1, "{\"can_post\":");
        write_cstr(1, res ? "true" : "false");
        write_cstr(1, "}\n");
        return 0;
    }
    return 2;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %eax\n"
    "  syscall\n"
);
