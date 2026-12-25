#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);
extern void     gs_mem_copy(uint8_t *dst, const uint8_t *src, uint64_t len);

#define MAX_IN     (512 * 1024)
#define MAX_ITEMS  65536
#define S32_MIN    (-2147483647LL - 1LL)
#define S32_MAX    ( 2147483647LL)
#define U32_MAX    ( 4294967295LL)
#define SAFE64_MIN (-9007199254740991LL)
#define SAFE64_MAX ( 9007199254740991LL)

/* Format codes matching test/native-owned-sequence.test.mjs */
#define FMT_S32       0
#define FMT_U32       1
#define FMT_SAFE64    2
#define FMT_FALLBACK  3

static uint8_t g_in[MAX_IN];
static int64_t g_work[MAX_ITEMS];

static void print_fd(int fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) gs_sys_write_all(fd, s, n);
}

static int str_eq(const char *a, const char *b) {
    uint64_t i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static uint64_t read_all_stdin(void) {
    uint64_t total = 0;
    for (;;) {
        if (total >= MAX_IN) gs_sys_exit_group(3);
        int64_t r = gs_sys_read(0, g_in + total, MAX_IN - total);
        if (r < 0) gs_sys_exit_group(2);
        if (r == 0) break;
        total += (uint64_t)r;
    }
    return total;
}

static uint64_t load_u64_le(const uint8_t *p) {
    uint64_t v = 0;
    for (int i = 0; i < 8; i++) v |= ((uint64_t)p[i]) << (8 * i);
    return v;
}

static int64_t load_i64_le(const uint8_t *p) {
    return (int64_t)load_u64_le(p);
}

static void store_i64_le(uint8_t *p, int64_t v) {
    uint64_t u = (uint64_t)v;
    for (int i = 0; i < 8; i++) p[i] = (uint8_t)((u >> (8 * i)) & 0xffU);
}

static void write_i64_le(int64_t v) {
    uint8_t b[8];
    store_i64_le(b, v);
    gs_sys_write_all(1, b, 8);
}

static int64_t checked_add_i64(int64_t a, int64_t b) {
    __int128 r = (__int128)a + (__int128)b;
    if (r < (__int128)(-9223372036854775807LL - 1LL) || r > (__int128)9223372036854775807LL) {
        gs_sys_exit_group(3);
    }
    return (int64_t)r;
}

static int64_t checked_sub_i64(int64_t a, int64_t b) {
    __int128 r = (__int128)a - (__int128)b;
    if (r < (__int128)(-9223372036854775807LL - 1LL) || r > (__int128)9223372036854775807LL) {
        gs_sys_exit_group(3);
    }
    return (int64_t)r;
}

static uint64_t parse_seq_stream(uint64_t nbytes, int nscal, int64_t *scals, const uint8_t **data_ptr) {
    uint64_t base_hdr = (uint64_t)(1 + nscal) * 8ULL;
    if (nbytes < base_hdr) gs_sys_exit_group(2);
    uint64_t len = load_u64_le(g_in);
    if (len > MAX_ITEMS) gs_sys_exit_group(3);
    uint64_t need = base_hdr + len * 8ULL;
    if (nbytes != need) gs_sys_exit_group(2);
    for (int i = 0; i < nscal; i++) scals[i] = load_i64_le(g_in + (uint64_t)(1 + i) * 8ULL);
    *data_ptr = g_in + base_hdr;
    return len;
}

static void apply_pair_pass(int64_t *buf, uint64_t len, int64_t n, int64_t k) {
    for (int64_t i = 0; i < n; i++) {
        if (i >= 0 && (uint64_t)i < len) {
            int64_t old = buf[i];
            buf[i] = checked_add_i64(old, k);
            if ((uint64_t)(i + 1) < len) {
                buf[i + 1] = checked_sub_i64(old, k);
            }
        }
    }
}

static int64_t select_format(int64_t value, int64_t n, int64_t k) {
    if (n < 0) gs_sys_exit_group(3);
    __int128 delta = (__int128)n * (__int128)k;
    __int128 end_v = (__int128)value + delta;
    __int128 lo = value < end_v ? (__int128)value : end_v;
    __int128 hi = value > end_v ? (__int128)value : end_v;
    if (lo >= (__int128)S32_MIN && hi <= (__int128)S32_MAX) return FMT_S32;
    if (value > S32_MAX && lo >= 0 && hi <= (__int128)U32_MAX) return FMT_U32;
    if (lo >= (__int128)SAFE64_MIN && hi <= (__int128)SAFE64_MAX) return FMT_SAFE64;
    return FMT_FALLBACK;
}

static int run_selftest(void) {
    int pass = 0, total = 0;

    /* 1. single-pass pair matches hand trace [10, 20, 30], n=2, k=-3 */
    total++;
    int64_t b1[3] = {10, 20, 30};
    apply_pair_pass(b1, 3, 2, -3);
    /* i=0: old=10 -> b[0]=7, b[1]=13; i=1: old=13 -> b[1]=10, b[2]=16 */
    if (b1[0] == 7 && b1[1] == 10 && b1[2] == 16) pass++;

    /* 2. two-pass pair_run preserves old-state logic */
    total++;
    apply_pair_pass(b1, 3, 2, -3);
    /* i=0: old=7 -> b[0]=4, b[1]=10; i=1: old=10 -> b[1]=7, b[2]=13 */
    if (b1[0] == 4 && b1[1] == 7 && b1[2] == 13) pass++;

    /* 3. format selection matches test/native-owned-sequence.test.mjs */
    total++;
    if (select_format(S32_MIN, 4, 1) == FMT_S32 &&
        select_format(S32_MAX, 4, 1) == FMT_SAFE64 &&
        select_format(U32_MAX, 4, -1) == FMT_U32 &&
        select_format(U32_MAX, 4, 1) == FMT_SAFE64 &&
        select_format(S32_MIN, 4, -1) == FMT_SAFE64 &&
        select_format(SAFE64_MAX, 4, 1) == FMT_FALLBACK) pass++;

    /* 4. demand_report & demand_old */
    total++;
    int64_t orig0 = 10;
    int64_t b2[3] = {10, 20, 30};
    apply_pair_pass(b2, 3, 2, 3);
    /* i=0: old=10 -> b[0]=13, b[1]=7; i=1: old=7 -> b[1]=10, b[2]=4 */
    if ((b2[0] + b2[1] + b2[2]) == 27 && (b2[0] + b2[1] + orig0) == 33) pass++;

    if (pass == total) {
        print_fd(1, "SELFTEST_PASS=4/4\n");
        return 0;
    }
    print_fd(2, "SELFTEST_FAIL\n");
    return 1;
}

int c_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc != 3 || !str_eq(argv[1], "--op")) {
        print_fd(2, "usage: owned_sequence_core_harness.elf --selftest | --op <name>\n");
        return 2;
    }
    const char *op = argv[2];
    uint64_t nbytes = read_all_stdin();
    int64_t scals[4] = {0, 0, 0, 0};
    const uint8_t *data = 0;

    if (str_eq(op, "select_format")) {
        if (nbytes != 24) return 2;
        int64_t val = load_i64_le(g_in);
        int64_t n   = load_i64_le(g_in + 8);
        int64_t k   = load_i64_le(g_in + 16);
        write_i64_le(select_format(val, n, k));
        return 0;
    }

    if (str_eq(op, "pair_stage") || str_eq(op, "pair_run")) {
        uint64_t len = parse_seq_stream(nbytes, 2, scals, &data);
        int64_t n = scals[0], k = scals[1];
        if (n < 0 || n > MAX_ITEMS) return 3;
        for (uint64_t i = 0; i < len; i++) g_work[i] = load_i64_le(data + i * 8ULL);
        apply_pair_pass(g_work, len, n, k);
        if (str_eq(op, "pair_run")) apply_pair_pass(g_work, len, n, k);
        for (uint64_t i = 0; i < len; i++) write_i64_le(g_work[i]);
        return 0;
    }

    if (str_eq(op, "demand_report")) {
        uint64_t len = parse_seq_stream(nbytes, 2, scals, &data);
        int64_t n = scals[0], k = scals[1];
        if (n < 0 || n > MAX_ITEMS) return 3;
        for (uint64_t i = 0; i < len; i++) g_work[i] = load_i64_le(data + i * 8ULL);
        apply_pair_pass(g_work, len, n, k);
        int64_t g0 = len > 0 ? g_work[0] : 0;
        int64_t g1 = len > 1 ? g_work[1] : 0;
        int64_t gn = (n >= 0 && (uint64_t)n < len) ? g_work[n] : 0;
        write_i64_le(checked_add_i64(checked_add_i64(g0, g1), gn));
        return 0;
    }

    if (str_eq(op, "demand_old")) {
        uint64_t len = parse_seq_stream(nbytes, 2, scals, &data);
        int64_t n = scals[0], k = scals[1];
        if (n < 0 || n > MAX_ITEMS) return 3;
        int64_t orig0 = len > 0 ? load_i64_le(data) : 0;
        for (uint64_t i = 0; i < len; i++) g_work[i] = load_i64_le(data + i * 8ULL);
        apply_pair_pass(g_work, len, n, k);
        int64_t g0 = len > 0 ? g_work[0] : 0;
        int64_t g1 = len > 1 ? g_work[1] : 0;
        write_i64_le(checked_add_i64(checked_add_i64(g0, g1), orig0));
        return 0;
    }

    if (str_eq(op, "demand_read")) {
        uint64_t len = parse_seq_stream(nbytes, 3, scals, &data);
        int64_t n = scals[0], k = scals[1], j = scals[2];
        if (n < 0 || n > MAX_ITEMS) return 3;
        for (uint64_t i = 0; i < len; i++) g_work[i] = load_i64_le(data + i * 8ULL);
        apply_pair_pass(g_work, len, n, k);
        if (j < 0 || (uint64_t)j >= len) write_i64_le(-77);
        else write_i64_le(g_work[j]);
        return 0;
    }

    if (str_eq(op, "demand_positive")) {
        uint64_t len = parse_seq_stream(nbytes, 3, scals, &data);
        int64_t n = scals[0], k = scals[1], j = scals[2];
        if (n < 0 || n > MAX_ITEMS) return 3;
        for (uint64_t i = 0; i < len; i++) g_work[i] = load_i64_le(data + i * 8ULL);
        apply_pair_pass(g_work, len, n, k);
        int64_t v = (j >= 0 && (uint64_t)j < len) ? g_work[j] : 0;
        write_i64_le(v > 0 ? 1 : 0);
        return 0;
    }

    if (str_eq(op, "demand_both")) {
        uint64_t len = parse_seq_stream(nbytes, 3, scals, &data);
        int64_t n = scals[0], k = scals[1], b = scals[2];
        if (n < 0 || n > MAX_ITEMS || (b != 0 && b != 1)) return 3;
        for (uint64_t i = 0; i < len; i++) g_work[i] = load_i64_le(data + i * 8ULL);
        apply_pair_pass(g_work, len, n, k);
        if (b) {
            int64_t g0 = len > 0 ? g_work[0] : 0;
            int64_t g1 = len > 1 ? g_work[1] : 0;
            write_i64_le(checked_add_i64(g0, g1));
        } else {
            int64_t gn = (n >= 0 && (uint64_t)n < len) ? g_work[n] : 0;
            write_i64_le(gn);
        }
        return 0;
    }

    print_fd(2, "unknown --op\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call c_main\n"
        "mov %rax, %rdi\n"
        "mov $60, %rax\n"
        "syscall\n"
    );
}
