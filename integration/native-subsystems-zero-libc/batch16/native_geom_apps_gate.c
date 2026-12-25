#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 16:
 *  1. examples/native-affine-app.gs (reach >= 20, direction, affine transform)
 *  2. examples/native-vector-app.gs (level >= 0, fill_end, marker bounds)
 *  3. examples/native-path-app.gs (bend >= 32, evenodd contour shift)
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   153 = affine-app domain / invariant violated
 *   154 = vector-app domain / invariant violated
 *   155 = path-app domain / invariant violated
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

/* 1. native-affine-app.gs */
static int affine_state(int64_t reach, int64_t reflected, int64_t shift,
                        int64_t *out_dir, int64_t *out_tx, int64_t *out_ty) {
    if (reach < 20 || reach > 1000000) return 153;
    if (shift < -1000000 || shift > 1000000) return 153;
    int64_t dir = (reflected != 0) ? -1024 : 1024;
    /* transform 0 -1024 1024 0 shift 0 applied to (reach, 40) scaled by 1024 */
    *out_dir = dir;
    *out_tx = (-40) + shift;
    *out_ty = reach;
    return 0;
}

/* 2. native-vector-app.gs */
static int vector_signal(int64_t level, int64_t *out_end, int64_t *out_l, int64_t *out_r) {
    if (level < 0 || level > 1000000) return 154;
    int64_t end = level * 3;
    *out_end = end;
    *out_l = end - 6;
    *out_r = end + 6;
    return 0;
}

/* 3. native-path-app.gs */
static int path_curve(int64_t bend, int64_t shift, int64_t *out_bx, int64_t *out_mx) {
    if (bend < 32 || bend > 1000000) return 155;
    if (shift < -1000000 || shift > 1000000) return 155;
    *out_bx = bend + shift;
    *out_mx = 16 + shift;
    return 0;
}

static int run_selftest(void) {
    int passed = 0;
    int64_t a = 0, b = 0, c = 0;

    /* 1. affine-app */
    if (affine_state(50, 0, 10, &a, &b, &c) != 0 || a != 1024 || b != -30 || c != 50) return 30;
    passed++;
    if (affine_state(50, 1, 0, &a, &b, &c) != 0 || a != -1024 || b != -40 || c != 50) return 30;
    passed++;
    if (affine_state(19, 0, 0, &a, &b, &c) != 153) return 30;
    passed++;

    /* 2. vector-app */
    if (vector_signal(40, &a, &b, &c) != 0 || a != 120 || b != 114 || c != 126) return 30;
    passed++;
    if (vector_signal(0, &a, &b, &c) != 0 || a != 0 || b != -6 || c != 6) return 30;
    passed++;
    if (vector_signal(-1, &a, &b, &c) != 154) return 30;
    passed++;

    /* 3. path-app */
    if (path_curve(64, 12, &a, &b) != 0 || a != 76 || b != 28) return 30;
    passed++;
    if (path_curve(31, 0, &a, &b) != 155) return 30;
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
    if (argc == 5 && cstr_eq(argv[1], "--affine")) {
        int64_t r = 0, ref = 0, sh = 0, dir = 0, tx = 0, ty = 0;
        if (!parse_i64(argv[2], &r) || !parse_i64(argv[3], &ref) || !parse_i64(argv[4], &sh)) return 2;
        int rc = affine_state(r, ref, sh, &dir, &tx, &ty);
        if (rc != 0) return rc;
        write_cstr(1, "{\"dir\":"); write_i64(1, dir);
        write_cstr(1, ",\"tx\":"); write_i64(1, tx);
        write_cstr(1, ",\"ty\":"); write_i64(1, ty);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 3 && cstr_eq(argv[1], "--vector")) {
        int64_t lvl = 0, end = 0, l = 0, r = 0;
        if (!parse_i64(argv[2], &lvl)) return 2;
        int rc = vector_signal(lvl, &end, &l, &r);
        if (rc != 0) return rc;
        write_cstr(1, "{\"end\":"); write_i64(1, end);
        write_cstr(1, ",\"left\":"); write_i64(1, l);
        write_cstr(1, ",\"right\":"); write_i64(1, r);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 4 && cstr_eq(argv[1], "--path")) {
        int64_t bend = 0, sh = 0, bx = 0, mx = 0;
        if (!parse_i64(argv[2], &bend) || !parse_i64(argv[3], &sh)) return 2;
        int rc = path_curve(bend, sh, &bx, &mx);
        if (rc != 0) return rc;
        write_cstr(1, "{\"bx\":"); write_i64(1, bx);
        write_cstr(1, ",\"mx\":"); write_i64(1, mx);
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
