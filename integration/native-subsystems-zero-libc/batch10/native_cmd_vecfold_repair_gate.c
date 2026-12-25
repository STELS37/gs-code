#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 10:
 *  1. examples/native-command.gs (answer, identity, clamp)
 *  2. examples/native-vector-fold.gs (packed, accumulated, transform, last)
 *  3. examples/native-visual-repair.gs (increment/reset + overlay repair witness)
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   122 = vector fold overflow / invalid mode
 *   123 = visual repair state overflow / constraint violated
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

/* 1. native-command.gs */
static int64_t cmd_answer(void) { return 42; }
static int64_t cmd_identity(int64_t x) { return x; }
static int64_t cmd_clamp(int64_t x) { return (x < 0) ? 0 : x; }

/* 2. native-vector-fold.gs */
static int vec_fold_eval(int mode, const int64_t *x, int n,
                         int64_t s0, int64_t s1, int64_t k,
                         int64_t *out0, int64_t *out1) {
    /* mode: 0=packed, 1=accumulated, 2=transform, 3=last */
    if (mode < 0 || mode > 3) return 122;
    i128 a0 = s0, a1 = s1;
    for (int i = 0; i < n; i++) {
        i128 v = x[i];
        i128 n0, n1;
        if (mode == 0) {
            n0 = (i128)k * a0 + v;
            n1 = a0 + (i128)k * a1 + (i128)i;
        } else if (mode == 1) {
            n0 = a0 + a1 + 2;
            n1 = a1 + 3;
        } else if (mode == 2) {
            n0 = (v + (i128)k) * a0 + a1 + (i128)i;
            n1 = a0 + (i128)(i + 1) * a1 - v;
        } else {
            n0 = v + (i128)i;
            n1 = -v;
        }
        int64_t t0 = 0, t1 = 0;
        if (!check_i64(n0, &t0) || !check_i64(n1, &t1)) return 122;
        a0 = t0;
        a1 = t1;
    }
    return (check_i64(a0, out0) && check_i64(a1, out1)) ? 0 : 122;
}

/* 3. native-visual-repair.gs */
static int visual_repair_layout(int64_t w1, int64_t w2, int64_t gap, int64_t viewport_w,
                                int *same_row_feasible) {
    if (w1 < 400 || w2 < 400 || gap < 0 || viewport_w <= 0) return 123;
    i128 needed = (i128)w1 + (i128)gap + (i128)w2;
    *same_row_feasible = (needed <= (i128)viewport_w) ? 1 : 0;
    return 0;
}

static int run_selftest(void) {
    int passed = 0;

    /* 1. native-command */
    if (cmd_answer() != 42) return 30;
    passed++;
    if (cmd_identity(-99) != -99) return 30;
    passed++;
    if (cmd_clamp(-5) != 0 || cmd_clamp(7) != 7) return 30;
    passed++;

    /* 2. native-vector-fold */
    const int64_t seq[2] = {2, 3};
    int64_t o0 = 0, o1 = 0;
    /* packed([2,3], [1,4], k=2): i=0 -> [4,9]; i=1 -> [11,23] */
    if (vec_fold_eval(0, seq, 2, 1, 4, 2, &o0, &o1) != 0 || o0 != 11 || o1 != 23) return 30;
    passed++;
    /* accumulated([2,3], [1,4]): i=0 -> [7,7]; i=1 -> [16,10] */
    if (vec_fold_eval(1, seq, 2, 1, 4, 0, &o0, &o1) != 0 || o0 != 16 || o1 != 10) return 30;
    passed++;
    /* transform([2,3], [1,1], k=1): i=0 -> [4,0]; i=1 -> [17,1] */
    if (vec_fold_eval(2, seq, 2, 1, 1, 1, &o0, &o1) != 0 || o0 != 17 || o1 != 1) return 30;
    passed++;
    /* last([2,3], [9,9]): i=0 -> [2,-2]; i=1 -> [4,-3] */
    if (vec_fold_eval(3, seq, 2, 9, 9, 0, &o0, &o1) != 0 || o0 != 4 || o1 != -3) return 30;
    passed++;
    /* overflow trap */
    const int64_t z[1] = {0};
    if (vec_fold_eval(0, z, 1, I64_MAX_VAL, 0, 2, &o0, &o1) != 122) return 30;
    passed++;
    /* invalid mode trap */
    if (vec_fold_eval(9, z, 1, 0, 0, 1, &o0, &o1) != 122) return 30;
    passed++;

    /* 3. native-visual-repair */
    int ok_row = 0;
    if (visual_repair_layout(400, 400, 12, 812, &ok_row) != 0 || !ok_row) return 30;
    passed++;
    if (visual_repair_layout(400, 400, 12, 800, &ok_row) != 0 || ok_row) return 30;
    passed++;
    if (visual_repair_layout(399, 400, 12, 1024, &ok_row) != 123) return 30;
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
    if (argc == 4 && cstr_eq(argv[1], "--cmd")) {
        int64_t x = 0;
        if (!parse_i64(argv[3], &x)) return 2;
        if (cstr_eq(argv[2], "answer")) {
            write_i64(1, cmd_answer()); write_cstr(1, "\n"); return 0;
        }
        if (cstr_eq(argv[2], "identity")) {
            write_i64(1, cmd_identity(x)); write_cstr(1, "\n"); return 0;
        }
        if (cstr_eq(argv[2], "clamp")) {
            write_i64(1, cmd_clamp(x)); write_cstr(1, "\n"); return 0;
        }
        return 2;
    }
    if (argc == 7 && cstr_eq(argv[1], "--vec-fold")) {
        int mode = -1;
        if (cstr_eq(argv[2], "packed")) mode = 0;
        else if (cstr_eq(argv[2], "accumulated")) mode = 1;
        else if (cstr_eq(argv[2], "transform")) mode = 2;
        else if (cstr_eq(argv[2], "last")) mode = 3;
        else return 122;
        int64_t s0 = 0, s1 = 0, k = 0;
        if (!parse_i64(argv[3], &s0) || !parse_i64(argv[4], &s1) || !parse_i64(argv[5], &k)) return 2;
        int64_t arr[64];
        int n = 0;
        if (!parse_csv_i64(argv[6], arr, 64, &n)) return 2;
        int64_t o0 = 0, o1 = 0;
        int rc = vec_fold_eval(mode, arr, n, s0, s1, k, &o0, &o1);
        if (rc != 0) return rc;
        write_cstr(1, "{\"a0\":"); write_i64(1, o0);
        write_cstr(1, ",\"a1\":"); write_i64(1, o1);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 6 && cstr_eq(argv[1], "--repair-layout")) {
        int64_t w1 = 0, w2 = 0, gap = 0, vw = 0;
        if (!parse_i64(argv[2], &w1) || !parse_i64(argv[3], &w2) ||
            !parse_i64(argv[4], &gap) || !parse_i64(argv[5], &vw)) return 2;
        int ok_row = 0;
        int rc = visual_repair_layout(w1, w2, gap, vw, &ok_row);
        if (rc != 0) return rc;
        write_cstr(1, "{\"same_row\":"); write_cstr(1, ok_row ? "true" : "false");
        write_cstr(1, ",\"strategy\":\""); write_cstr(1, ok_row ? "overlay_align" : "vertical_stack");
        write_cstr(1, "\"}\n");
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
