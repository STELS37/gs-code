#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 7:
 *  1. examples/native-accumulator-component.gs (accumulate nonlinear recurrence)
 *  2. examples/native-order-component.gs (book order conservation & invariants)
 *  3. examples/native-affine-fold.gs (pack, transform, power non-commutative folds)
 *
 * Exit codes:
 *   0  = PASS
 *   2  = usage / parse error
 *   30 = selftest failure
 *   91 = accumulator precondition / overflow violated
 *   92 = order booking precondition / conservation violated
 *   93 = affine fold overflow / invalid mode
 */

typedef __int128 i128;

#define I64_MAX_VAL ((int64_t)(((uint64_t)1 << 63) - 1u))
#define I64_MIN_VAL (-(I64_MAX_VAL) - 1)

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

static int parse_csv_i64(const char *s, int64_t *arr, int max_n, int *out_n) {
    if (!s) return 0;
    if (*s == '\0') { *out_n = 0; return 1; }
    int count = 0;
    char buf[32];
    int bi = 0;
    for (uint64_t i = 0; ; i++) {
        char c = s[i];
        if (c == ',' || c == '\0') {
            if (bi == 0 || count >= max_n) return 0;
            buf[bi] = '\0';
            if (!parse_i64(buf, &arr[count++])) return 0;
            bi = 0;
            if (c == '\0') break;
        } else {
            if (bi >= 31) return 0;
            buf[bi++] = c;
        }
    }
    *out_n = count;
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

static int check_i64(i128 v, int64_t *out) {
    if (v > (i128)I64_MAX_VAL || v < (i128)I64_MIN_VAL) return 0;
    *out = (int64_t)v;
    return 1;
}

/* 1. Accumulator component: nonlinear recurrence total += index*index, index++ */
static int accum_run(int64_t steps, int64_t *out_total, int64_t *out_index) {
    if (steps < 0) return 91;
    i128 total = 0;
    i128 index = 1;
    for (int64_t i = 0; i < steps; i++) {
        i128 sq = index * index;
        total += sq;
        index += 1;
        if (total > (i128)I64_MAX_VAL || index > (i128)I64_MAX_VAL) return 91;
    }
    /* Cross-check against closed form 6*total == n*(n+1)*(2n+1) (libgcc-free) */
    i128 n = (i128)steps;
    if ((i128)6 * total != n * (n + 1) * (2 * n + 1)) return 91;
    *out_total = (int64_t)total;
    *out_index = (int64_t)index;
    return 0;
}

/* 2. Order booking component: book(amount) */
static int order_book(int64_t avail, int64_t booked, int64_t amount,
                      int64_t *new_avail, int64_t *new_booked) {
    if (avail < 0 || booked < 0 || amount < 0) return 92;
    if (avail < amount) return 92;
    i128 nb = (i128)booked + (i128)amount;
    i128 na = (i128)avail - (i128)amount;
    if (!check_i64(nb, new_booked) || !check_i64(na, new_avail)) return 92;
    if ((i128)*new_booked != (i128)booked + (i128)amount) return 92;
    if ((i128)*new_avail + (i128)*new_booked != (i128)avail + (i128)booked) return 92;
    return 0;
}

/* 3. Affine fold kernels: pack, transform, power */
static int affine_fold_eval(int mode, const int64_t *x, int n, int64_t k, int64_t s, int64_t *out) {
    /* mode: 0 = pack (digit, init=3), 1 = transform (variable, init=s), 2 = power (scale, init=s) */
    if (mode < 0 || mode > 2) return 93;
    i128 acc = (mode == 0) ? (i128)3 : (i128)s;
    for (int i = 0; i < n; i++) {
        i128 v = (i128)x[i];
        i128 next;
        if (mode == 0) {
            next = (i128)k * acc + v + (i128)i;
        } else if (mode == 1) {
            next = (v + (i128)k) * acc + (i128)i - v;
        } else {
            next = (i128)k * acc;
        }
        int64_t tmp = 0;
        if (!check_i64(next, &tmp)) return 93;
        acc = (i128)tmp;
    }
    return check_i64(acc, out) ? 0 : 93;
}

static int run_selftest(void) {
    int passed = 0;
    int64_t total = 0, idx = 0;

    /* Accumulator tests */
    if (accum_run(0, &total, &idx) != 0 || total != 0 || idx != 1) return 30;
    passed++;
    if (accum_run(1, &total, &idx) != 0 || total != 1 || idx != 2) return 30;
    passed++;
    if (accum_run(5, &total, &idx) != 0 || total != 55 || idx != 6) return 30;
    passed++;
    if (accum_run(10, &total, &idx) != 0 || total != 385 || idx != 11) return 30;
    passed++;
    if (accum_run(-1, &total, &idx) != 91) return 30;
    passed++;

    /* Order booking tests */
    int64_t na = 0, nb = 0;
    if (order_book(120000, 0, 25000, &na, &nb) != 0 || na != 95000 || nb != 25000) return 30;
    passed++;
    if (order_book(100, 50, 100, &na, &nb) != 0 || na != 0 || nb != 150) return 30;
    passed++;
    if (order_book(50, 0, 51, &na, &nb) != 92) return 30;
    passed++;
    if (order_book(100, 0, -5, &na, &nb) != 92) return 30;
    passed++;
    if (order_book(10, I64_MAX_VAL, 1, &na, &nb) != 92) return 30;
    passed++;

    /* Affine fold tests */
    const int64_t seq[3] = {2, 5, 1};
    int64_t out = 0;
    /* pack([2,5,1], k=10): 3 -> 10*3+2+0=32 -> 10*32+5+1=326 -> 10*326+1+2=3263 */
    if (affine_fold_eval(0, seq, 3, 10, 0, &out) != 0 || out != 3263) return 30;
    passed++;
    /* transform([2,5,1], k=2, s=1): 1 -> 4*1+0-2=2 -> 7*2+1-5=10 -> 3*10+2-1=31 */
    if (affine_fold_eval(1, seq, 3, 2, 1, &out) != 0 || out != 31) return 30;
    passed++;
    /* power([2,5,1], k=3, s=2): 2 -> 6 -> 18 -> 54 */
    if (affine_fold_eval(2, seq, 3, 3, 2, &out) != 0 || out != 54) return 30;
    passed++;
    /* empty fold */
    if (affine_fold_eval(0, seq, 0, 10, 0, &out) != 0 || out != 3) return 30;
    passed++;
    /* overflow trap */
    const int64_t big[1] = {0};
    if (affine_fold_eval(2, big, 1, 2, I64_MAX_VAL, &out) != 93) return 30;
    passed++;
    /* invalid mode trap */
    if (affine_fold_eval(9, big, 1, 2, 1, &out) != 93) return 30;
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
    if (argc == 3 && cstr_eq(argv[1], "--accum")) {
        int64_t steps = 0, total = 0, idx = 0;
        if (!parse_i64(argv[2], &steps)) return 2;
        int rc = accum_run(steps, &total, &idx);
        if (rc != 0) return rc;
        write_cstr(1, "{\"total\":");
        write_i64(1, total);
        write_cstr(1, ",\"index\":");
        write_i64(1, idx);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 5 && cstr_eq(argv[1], "--order-book")) {
        int64_t avail = 0, booked = 0, amt = 0, na = 0, nb = 0;
        if (!parse_i64(argv[2], &avail) || !parse_i64(argv[3], &booked) || !parse_i64(argv[4], &amt)) return 2;
        int rc = order_book(avail, booked, amt, &na, &nb);
        if (rc != 0) return rc;
        write_cstr(1, "{\"available\":");
        write_i64(1, na);
        write_cstr(1, ",\"booked\":");
        write_i64(1, nb);
        write_cstr(1, ",\"order_value\":");
        write_i64(1, nb);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 6 && cstr_eq(argv[1], "--affine-fold")) {
        int mode = -1;
        if (cstr_eq(argv[2], "pack")) mode = 0;
        else if (cstr_eq(argv[2], "transform")) mode = 1;
        else if (cstr_eq(argv[2], "power")) mode = 2;
        else return 93;
        int64_t k = 0, s = 0;
        if (!parse_i64(argv[3], &k) || !parse_i64(argv[4], &s)) return 2;
        int64_t arr[64];
        int n = 0;
        if (!parse_csv_i64(argv[5], arr, 64, &n)) return 2;
        int64_t out = 0;
        int rc = affine_fold_eval(mode, arr, n, k, s, &out);
        if (rc != 0) return rc;
        write_cstr(1, "{\"mode\":\"");
        write_cstr(1, argv[2]);
        write_cstr(1, "\",\"out\":");
        write_i64(1, out);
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
