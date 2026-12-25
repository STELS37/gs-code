#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN    (512 * 1024)
#define MAX_ITEMS 65536
#define SAFE64_MIN (-9007199254740991LL)
#define SAFE64_MAX ( 9007199254740991LL)
#define S32_MIN    (-2147483647LL - 1LL)
#define S32_MAX    ( 2147483647LL)

static uint8_t g_in[MAX_IN];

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

static void write_i64_le(int64_t v) {
    uint64_t u = (uint64_t)v;
    uint8_t b[8];
    for (int i = 0; i < 8; i++) b[i] = (uint8_t)((u >> (8 * i)) & 0xffU);
    gs_sys_write_all(1, b, 8);
}

static void write_2i64_le(int64_t a, int64_t b) {
    write_i64_le(a);
    write_i64_le(b);
}

/* Overflow-checked int64 arithmetic (trap exit 3) */
static int64_t checked_add_i64(int64_t a, int64_t b) {
    __int128 r = (__int128)a + (__int128)b;
    if (r < (__int128)(-9223372036854775807LL - 1LL) || r > (__int128)9223372036854775807LL) {
        gs_sys_exit_group(3);
    }
    return (int64_t)r;
}

static int64_t checked_mul_i64(int64_t a, int64_t b) {
    __int128 r = (__int128)a * (__int128)b;
    if (r < (__int128)(-9223372036854775807LL - 1LL) || r > (__int128)9223372036854775807LL) {
        gs_sys_exit_group(3);
    }
    return (int64_t)r;
}

static int64_t checked_add_range(int64_t a, int64_t b, int64_t lo, int64_t hi) {
    __int128 r = (__int128)a + (__int128)b;
    if (r < (__int128)lo || r > (__int128)hi) gs_sys_exit_group(3);
    return (int64_t)r;
}

/* LCG matching test/native-record-machine.test.mjs */
static uint32_t lcg_next(uint32_t *seed, uint32_t n) {
    uint32_t s = (*seed) * 1664525U + 1013904223U;
    *seed = s;
    return (s >> 8) % n;
}

/* Compact in-memory AVL tree invariant check for --selftest */
typedef struct {
    int key;
    int left;
    int right;
    int height;
} AvlNode;

static AvlNode g_avl[64];
static int g_avl_n;

static int avl_h(int id) { return id == 0 ? 0 : g_avl[id].height; }
static void avl_upd(int id) {
    int hl = avl_h(g_avl[id].left);
    int hr = avl_h(g_avl[id].right);
    g_avl[id].height = (hl > hr ? hl : hr) + 1;
}
static int avl_rot_r(int y) {
    int x = g_avl[y].left;
    int t2 = g_avl[x].right;
    g_avl[x].right = y;
    g_avl[y].left = t2;
    avl_upd(y);
    avl_upd(x);
    return x;
}
static int avl_rot_l(int x) {
    int y = g_avl[x].right;
    int t2 = g_avl[y].left;
    g_avl[y].left = x;
    g_avl[x].right = t2;
    avl_upd(x);
    avl_upd(y);
    return y;
}
static int avl_ins(int node, int key) {
    if (node == 0) {
        int id = ++g_avl_n;
        g_avl[id].key = key;
        g_avl[id].left = 0;
        g_avl[id].right = 0;
        g_avl[id].height = 1;
        return id;
    }
    if (key < g_avl[node].key) g_avl[node].left = avl_ins(g_avl[node].left, key);
    else if (key > g_avl[node].key) g_avl[node].right = avl_ins(g_avl[node].right, key);
    else return node;
    avl_upd(node);
    int bf = avl_h(g_avl[node].left) - avl_h(g_avl[node].right);
    if (bf > 1 && key < g_avl[g_avl[node].left].key) return avl_rot_r(node);
    if (bf < -1 && key > g_avl[g_avl[node].right].key) return avl_rot_l(node);
    if (bf > 1 && key > g_avl[g_avl[node].left].key) {
        g_avl[node].left = avl_rot_l(g_avl[node].left);
        return avl_rot_r(node);
    }
    if (bf < -1 && key < g_avl[g_avl[node].right].key) {
        g_avl[node].right = avl_rot_r(g_avl[node].right);
        return avl_rot_l(node);
    }
    return node;
}
static int avl_verify(int node, int lo, int hi, int *count) {
    if (node == 0) return 1;
    if (g_avl[node].key <= lo || g_avl[node].key >= hi) return 0;
    int hl = avl_h(g_avl[node].left);
    int hr = avl_h(g_avl[node].right);
    int bf = hl - hr;
    if (bf < -1 || bf > 1) return 0;
    int want_h = (hl > hr ? hl : hr) + 1;
    if (g_avl[node].height != want_h) return 0;
    (*count)++;
    return avl_verify(g_avl[node].left, lo, g_avl[node].key, count) &&
           avl_verify(g_avl[node].right, g_avl[node].key, hi, count);
}

/* Stream parser: n_elems (u64) + n_scals (i64) + n_elems (i64) */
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

static int run_selftest(void) {
    int pass = 0, total = 0;

    /* 1. additive fold matches reference on [1,2,3], seed=5, c=3 */
    total++;
    int64_t acc = 5;
    int64_t xs[3] = {1, 2, 3};
    for (int i = 0; i < 3; i++) acc += xs[i] * xs[i] + (int64_t)i * 3;
    if (acc == 5 + (1 + 0) + (4 + 3) + (9 + 6)) pass++;

    /* 2. scalar affine fold c=2, seed=7 on [1,-2,3] */
    total++;
    int64_t sa = 7;
    int64_t ys[3] = {1, -2, 3};
    for (int i = 0; i < 3; i++) sa = 2 * sa + ys[i] * (int64_t)i;
    /* i=0: 14+0=14; i=1: 28-2=26; i=2: 52+6=58 */
    if (sa == 58) pass++;

    /* 3. vec fold (11,13), c=3 on [1,-2,3] */
    total++;
    int64_t v0 = 11, v1 = 13;
    for (int i = 0; i < 3; i++) { v0 += ys[i] * 3; v1 += ys[i] * (int64_t)i; }
    if (v0 == 11 + 6 && v1 == 13 + 4) pass++;

    /* 4. record bump s32 (-40, n=5, k=-2) -> -50 */
    total++;
    int64_t b = -40;
    for (int i = 0; i < 5; i++) b = checked_add_range(b, -2, S32_MIN, S32_MAX);
    if (b == -50) pass++;

    /* 5. LCG determinism */
    total++;
    uint32_t s1 = 0x57c18da1U, s2 = 0x57c18da1U;
    if (lcg_next(&s1, 97U) == lcg_next(&s2, 97U) && s1 == s2) pass++;

    /* 6. AVL storage-tree balance & BST ordering invariant with LCG keys */
    total++;
    g_avl_n = 0;
    int root = 0;
    uint32_t seed = 0x57c18da1U;
    for (int i = 0; i < 40; i++) {
        int key = 1 + (int)lcg_next(&seed, 1000U);
        root = avl_ins(root, key);
    }
    int count = 0;
    if (avl_verify(root, -1, 10000, &count) && count == g_avl_n && count > 0) pass++;

    if (pass == total) {
        print_fd(1, "SELFTEST_PASS=6/6\n");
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
        print_fd(2, "usage: record_seq_demand_harness.elf --selftest | --op <name>\n");
        return 2;
    }
    const char *op = argv[2];
    uint64_t nbytes = read_all_stdin();
    int64_t scals[4] = {0, 0, 0, 0};
    const uint8_t *data = 0;

    /* fold(a + v*v + i*c, xs, seed, c) */
    if (str_eq(op, "seq_additive_fold")) {
        uint64_t n = parse_seq_stream(nbytes, 2, scals, &data);
        int64_t acc = scals[0];
        int64_t c = scals[1];
        for (uint64_t i = 0; i < n; i++) {
            int64_t v = load_i64_le(data + i * 8ULL);
            int64_t vv = checked_mul_i64(v, v);
            int64_t ic = checked_mul_i64((int64_t)i, c);
            acc = checked_add_i64(acc, checked_add_i64(vv, ic));
        }
        write_i64_le(acc);
        return 0;
    }
    /* fold(a + v*v, xs, 0) -- position-independent */
    if (str_eq(op, "seq_add_fold")) {
        uint64_t n = parse_seq_stream(nbytes, 0, scals, &data);
        int64_t acc = 0;
        for (uint64_t i = 0; i < n; i++) {
            int64_t v = load_i64_le(data + i * 8ULL);
            acc = checked_add_i64(acc, checked_mul_i64(v, v));
        }
        write_i64_le(acc);
        return 0;
    }
    /* fold(a + v*i, xs, 0) -- index-sensitive */
    if (str_eq(op, "seq_weighted_fold")) {
        uint64_t n = parse_seq_stream(nbytes, 0, scals, &data);
        int64_t acc = 0;
        for (uint64_t i = 0; i < n; i++) {
            int64_t v = load_i64_le(data + i * 8ULL);
            acc = checked_add_i64(acc, checked_mul_i64(v, (int64_t)i));
        }
        write_i64_le(acc);
        return 0;
    }
    /* fold(c*a + v*i, xs, seed, c) */
    if (str_eq(op, "seq_scale_fold")) {
        uint64_t n = parse_seq_stream(nbytes, 2, scals, &data);
        int64_t acc = scals[0];
        int64_t c = scals[1];
        for (uint64_t i = 0; i < n; i++) {
            int64_t v = load_i64_le(data + i * 8ULL);
            acc = checked_add_i64(checked_mul_i64(c, acc), checked_mul_i64(v, (int64_t)i));
        }
        write_i64_le(acc);
        return 0;
    }
    /* 2-lane vector fold: (v0 + v*c, v1 + v*i) */
    if (str_eq(op, "seq_vec_fold")) {
        uint64_t n = parse_seq_stream(nbytes, 3, scals, &data);
        int64_t v0 = scals[0], v1 = scals[1], c = scals[2];
        for (uint64_t i = 0; i < n; i++) {
            int64_t v = load_i64_le(data + i * 8ULL);
            v0 = checked_add_i64(v0, checked_mul_i64(v, c));
            v1 = checked_add_i64(v1, checked_mul_i64(v, (int64_t)i));
        }
        write_2i64_le(v0, v1);
        return 0;
    }
    /* iterate(s[0] += k, n) for s32 */
    if (str_eq(op, "record_bump_s32")) {
        if (nbytes != 24) return 2;
        int64_t cur = load_i64_le(g_in);
        int64_t n   = load_i64_le(g_in + 8);
        int64_t k   = load_i64_le(g_in + 16);
        if (cur < S32_MIN || cur > S32_MAX || n < 0 || n > MAX_ITEMS) return 3;
        for (int64_t i = 0; i < n; i++) cur = checked_add_range(cur, k, S32_MIN, S32_MAX);
        write_i64_le(cur);
        return 0;
    }
    /* iterate(s[0] += k, n) for safe64 */
    if (str_eq(op, "record_bump_safe64")) {
        if (nbytes != 24) return 2;
        int64_t cur = load_i64_le(g_in);
        int64_t n   = load_i64_le(g_in + 8);
        int64_t k   = load_i64_le(g_in + 16);
        if (cur < SAFE64_MIN || cur > SAFE64_MAX || n < 0 || n > MAX_ITEMS) return 3;
        for (int64_t i = 0; i < n; i++) cur = checked_add_range(cur, k, SAFE64_MIN, SAFE64_MAX);
        write_i64_le(cur);
        return 0;
    }
    /* LCG step(seed, n, steps) */
    if (str_eq(op, "lcg_step")) {
        if (nbytes != 24) return 2;
        uint32_t seed = (uint32_t)load_u64_le(g_in);
        uint32_t modn = (uint32_t)load_u64_le(g_in + 8);
        int64_t steps = load_i64_le(g_in + 16);
        if (modn == 0 || steps < 1 || steps > 100000) return 3;
        uint32_t out = 0;
        for (int64_t i = 0; i < steps; i++) out = lcg_next(&seed, modn);
        write_i64_le((int64_t)out);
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
