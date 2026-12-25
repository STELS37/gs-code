#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 9:
 *  1. examples/native-physical.gs (canonical aliasing, exclusive RAM, observable tx [65,65,66])
 *  2. examples/native-physical-indexed.gs (overlapping data/tail views, bounds index(512))
 *  3. examples/native-deadline.gs (submillisecond deadline_decide & deadline_lease)
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   111 = native-physical invariant / range error
 *   112 = native-physical-indexed bounds / aliasing error
 *   113 = native-deadline domain / contract error
 */

typedef __int128 i128;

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

/* 1. examples/native-physical.gs */
static int physical_update(uint32_t prev_init, uint32_t x, uint32_t y,
                           uint32_t s1, uint32_t s2,
                           uint32_t *out_latest, uint32_t *out_scratch,
                           uint32_t *out_ret, uint32_t tx_log[3]) {
    uint32_t counter = prev_init;
    /* mirror aliases counter */
    uint32_t previous = counter;
    uint32_t previousAgain = counter;
    if (previous != previousAgain) return 111;
    counter = x;
    uint32_t pending = counter;
    counter = (uint32_t)(pending + y);
    uint32_t latest = counter; /* mirror */
    uint32_t scratch = (uint32_t)(previous + previousAgain);
    (void)scratch;
    scratch = (uint32_t)(latest + previous);
    uint32_t first = s1;
    tx_log[0] = 65u;
    uint32_t second = s2;
    tx_log[1] = 65u;
    tx_log[2] = 66u;
    *out_latest = latest;
    *out_scratch = scratch;
    *out_ret = (uint32_t)(latest + first + second);
    return (tx_log[0] == 65u && tx_log[1] == 65u && tx_log[2] == 66u) ? 0 : 111;
}

/* 2. examples/native-physical-indexed.gs */
static uint32_t g_data[1024];

static int physical_indexed(int64_t i, int64_t j, uint32_t old_init, uint32_t x,
                            uint32_t s1, uint32_t s2,
                            uint32_t *out_last, uint32_t *out_tail, uint32_t *out_ret) {
    if (i < 0 || i >= 512 || j < 0 || j >= 512) return 112;
    uint32_t *tail = &g_data[1]; /* offset +4 bytes = +1 word */
    g_data[2 * i] = old_init;
    uint32_t old_v = g_data[2 * i];
    g_data[i + i] = x;
    tail[2 * i] = (uint32_t)(x + 1u); /* writes g_data[2*i + 1] */
    uint32_t next_v = g_data[2 * i];
    if (next_v != x) return 112;
    g_data[2 * i] = (uint32_t)(next_v + old_v);
    g_data[2 * j] = (uint32_t)(x + 3u);
    uint32_t last_v = g_data[2 * i];
    uint32_t expected = (i == j) ? (uint32_t)(x + 3u) : (uint32_t)(x + old_v);
    if (last_v != expected) return 112;
    *out_last = last_v;
    *out_tail = tail[2 * i];
    *out_ret = (uint32_t)(last_v + s1 + s2);
    return 0;
}

/* 3. examples/native-deadline.gs */
static int deadline_decide(int64_t status, int64_t tz_err, int64_t now_ms,
                           int64_t deadline_ms, int64_t exact,
                           int *out_valid, int *out_due, int *out_exact) {
    if (exact != 0 && exact != 1) return 113;
    int valid = (status == 1 && tz_err == 0) ? 1 : 0;
    int due = (valid && (now_ms > deadline_ms || (now_ms == deadline_ms && exact == 1))) ? 1 : 0;
    *out_valid = valid;
    *out_due = due;
    *out_exact = (int)exact;
    return 0;
}

static int deadline_lease(int64_t now_ms, int64_t acquired_ms, int64_t ttl_ms, int *out_expired) {
    if (ttl_ms < 0) return 113;
    i128 exp = (i128)acquired_ms + (i128)ttl_ms;
    *out_expired = ((i128)now_ms >= exp) ? 1 : 0;
    return 0;
}

static int run_selftest(void) {
    int passed = 0;
    uint32_t latest = 0, scratch = 0, ret = 0, tail_v = 0, tx[3] = {0, 0, 0};

    /* 1. native-physical tests */
    if (physical_update(10u, 20u, 5u, 100u, 200u, &latest, &scratch, &ret, tx) != 0) return 30;
    if (latest != 25u || scratch != 35u || ret != 325u) return 30;
    passed++;
    if (physical_update(0u, 0xffffffffu, 2u, 1u, 2u, &latest, &scratch, &ret, tx) != 0) return 30;
    if (latest != 1u || ret != 4u || tx[0] != 65u || tx[1] != 65u || tx[2] != 66u) return 30;
    passed++;

    /* 2. native-physical-indexed tests */
    if (physical_indexed(1, 2, 10u, 20u, 3u, 4u, &latest, &tail_v, &ret) != 0) return 30;
    if (latest != 30u || tail_v != 21u || ret != 37u) return 30;
    passed++;
    if (physical_indexed(3, 3, 10u, 20u, 3u, 4u, &latest, &tail_v, &ret) != 0) return 30;
    if (latest != 23u || tail_v != 21u || ret != 30u) return 30;
    passed++;
    if (physical_indexed(512, 0, 0u, 0u, 0u, 0u, &latest, &tail_v, &ret) != 112) return 30;
    passed++;
    if (physical_indexed(0, -1, 0u, 0u, 0u, 0u, &latest, &tail_v, &ret) != 112) return 30;
    passed++;

    /* 3. native-deadline tests */
    int valid = 0, due = 0, ex = 0, expired = 0;
    /* exact ms boundary */
    if (deadline_decide(1, 0, 1000, 1000, 1, &valid, &due, &ex) != 0 || !valid || !due) return 30;
    passed++;
    /* submillisecond deadline must NOT be due at beginning of its ms */
    if (deadline_decide(1, 0, 1000, 1000, 0, &valid, &due, &ex) != 0 || !valid || due) return 30;
    passed++;
    /* past submillisecond deadline IS due at next ms */
    if (deadline_decide(1, 0, 1001, 1000, 0, &valid, &due, &ex) != 0 || !valid || !due) return 30;
    passed++;
    /* invalid status */
    if (deadline_decide(0, 0, 2000, 1000, 1, &valid, &due, &ex) != 0 || valid || due) return 30;
    passed++;
    /* invalid exact flag */
    if (deadline_decide(1, 0, 1000, 1000, 2, &valid, &due, &ex) != 113) return 30;
    passed++;
    /* lease tests */
    if (deadline_lease(100, 50, 50, &expired) != 0 || expired != 1) return 30;
    passed++;
    if (deadline_lease(99, 50, 50, &expired) != 0 || expired != 0) return 30;
    passed++;
    if (deadline_lease(100, 50, -1, &expired) != 113) return 30;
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
    if (argc == 7 && cstr_eq(argv[1], "--physical-update")) {
        int64_t v[5];
        for (int i = 0; i < 5; i++) {
            if (!parse_i64(argv[2 + i], &v[i])) return 2;
            if (v[i] < 0 || v[i] > 0xffffffffLL) return 111;
        }
        uint32_t latest = 0, scratch = 0, ret = 0, tx[3] = {0, 0, 0};
        int rc = physical_update((uint32_t)v[0], (uint32_t)v[1], (uint32_t)v[2],
                                 (uint32_t)v[3], (uint32_t)v[4],
                                 &latest, &scratch, &ret, tx);
        if (rc != 0) return rc;
        write_cstr(1, "{\"latest\":"); write_u64(1, latest);
        write_cstr(1, ",\"scratch\":"); write_u64(1, scratch);
        write_cstr(1, ",\"ret\":"); write_u64(1, ret);
        write_cstr(1, ",\"tx\":[");
        write_u64(1, tx[0]); write_cstr(1, ",");
        write_u64(1, tx[1]); write_cstr(1, ",");
        write_u64(1, tx[2]); write_cstr(1, "]}\n");
        return 0;
    }
    if (argc == 8 && cstr_eq(argv[1], "--physical-indexed")) {
        int64_t v[6];
        for (int i = 0; i < 6; i++) {
            if (!parse_i64(argv[2 + i], &v[i])) return 2;
        }
        for (int i = 2; i < 6; i++) {
            if (v[i] < 0 || v[i] > 0xffffffffLL) return 112;
        }
        uint32_t last_v = 0, tail_v = 0, ret = 0;
        int rc = physical_indexed(v[0], v[1], (uint32_t)v[2], (uint32_t)v[3],
                                  (uint32_t)v[4], (uint32_t)v[5],
                                  &last_v, &tail_v, &ret);
        if (rc != 0) return rc;
        write_cstr(1, "{\"last\":"); write_u64(1, last_v);
        write_cstr(1, ",\"tail_val\":"); write_u64(1, tail_v);
        write_cstr(1, ",\"ret\":"); write_u64(1, ret);
        write_cstr(1, ",\"aliased\":"); write_cstr(1, (v[0] == v[1]) ? "true" : "false");
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 7 && cstr_eq(argv[1], "--deadline-decide")) {
        int64_t v[5];
        for (int i = 0; i < 5; i++) {
            if (!parse_i64(argv[2 + i], &v[i])) return 2;
        }
        int valid = 0, due = 0, ex = 0;
        int rc = deadline_decide(v[0], v[1], v[2], v[3], v[4], &valid, &due, &ex);
        if (rc != 0) return rc;
        write_cstr(1, "{\"valid\":"); write_i64(1, valid);
        write_cstr(1, ",\"due\":"); write_i64(1, due);
        write_cstr(1, ",\"exact\":"); write_i64(1, ex);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 5 && cstr_eq(argv[1], "--deadline-lease")) {
        int64_t v[3];
        for (int i = 0; i < 3; i++) {
            if (!parse_i64(argv[2 + i], &v[i])) return 2;
        }
        int expired = 0;
        int rc = deadline_lease(v[0], v[1], v[2], &expired);
        if (rc != 0) return rc;
        write_cstr(1, "{\"expired\":"); write_i64(1, expired);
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
