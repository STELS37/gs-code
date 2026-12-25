#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 11:
 *  1. examples/native-recurrence.gs (closed-form & exact bounded folds)
 *  2. examples/native-machine.gs (exact wide arithmetic & algebraic identities)
 *  3. examples/native-machine-control.gs (exact piecewise control & wide thresholds)
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   131 = recurrence domain / invariant violated
 *   132 = machine identity domain / invariant violated
 *   133 = machine-control domain / invariant violated
 */

typedef __int128 i128;
typedef unsigned __int128 u128;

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

/* 1. native-recurrence.gs */
static int64_t tri_i64(int64_t n) {
    if (n <= 1) return 0;
    u128 u = (u128)(uint64_t)n;
    u128 t = (u * (u - 1u)) >> 1;
    return (int64_t)t;
}

static int rec_eval(const char *fn, int64_t n, int64_t c, int64_t s, int64_t *out) {
    if (cstr_eq(fn, "square")) {
        if (n < 0 || n > 65535) return 131;
        *out = n * n;
        return 0;
    }
    if (cstr_eq(fn, "triangle")) {
        if (n < -100 || n > 32768) return 131;
        *out = tri_i64(n);
        return 0;
    }
    if (cstr_eq(fn, "double_triangle")) {
        if (n < 0 || n > 32768) return 131;
        *out = n * (n - 1);
        return 0;
    }
    if (cstr_eq(fn, "huge_triangle")) {
        if (n < 0 || n > 1000000000LL) return 131;
        *out = tri_i64(n);
        return 0;
    }
    if (cstr_eq(fn, "captured")) {
        if (n < -10 || n > 1000 || c < -8 || c > 8 || s < -100 || s > 100) return 131;
        *out = s + c * tri_i64(n);
        return 0;
    }
    return 131;
}

/* 2. native-machine.gs */
static int mach_cross(int64_t x, int64_t y, int64_t *out) {
    if (x < 0 || x > 1023 || y < 0 || y > 1023) return 132;
    int64_t lhs = (x + y) * (x + y) - (x - y) * (x - y);
    int64_t rhs = 4 * x * y;
    if (lhs != rhs) return 132;
    *out = lhs;
    return 0;
}

static int mach_sensor(int64_t x, int64_t *out) {
    if (x < 0 || x > 4095) return 132;
    *out = x * 5 + 17;
    return 0;
}

static int mach_mix(int64_t x, int64_t y, int64_t z, int64_t *out) {
    if (x < -1000 || x > 1000 || y < -1000 || y > 1000 || z < -1000 || z > 1000) return 132;
    int64_t lhs = x * y + x * z;
    if (lhs != x * (y + z)) return 132;
    *out = lhs;
    return 0;
}

static int mach_wrapped(int64_t x, int64_t *out) {
    if (x < 0 || x > 100) return 132;
    i128 pow64 = (i128)1 << 64;
    i128 res = ((i128)x * pow64 + (i128)x) - (i128)x * pow64;
    if (res != (i128)x) return 132;
    *out = (int64_t)res;
    return 0;
}

/* 3. native-machine-control.gs */
static int64_t ctrl_clamp(int64_t x) { return (x < 0) ? 0 : ((x > 100) ? 100 : x); }

static int ctrl_magnitude(int64_t x, int64_t *out) {
    if (x < -2147483647LL || x > 2147483647LL) return 133;
    *out = (x < 0) ? -x : x;
    return 0;
}

static int64_t ctrl_route(int64_t x, int64_t y) {
    return ((x < y && x != 0) || y == 7) ? 19 : 3;
}

static int64_t ctrl_affine_threshold(int64_t x) {
    return ((-3 * (i128)x + 8) < 0) ? 41 : 19;
}

static int64_t ctrl_equality_threshold(int64_t x) {
    return ((7 * (i128)x + 21) == 0) ? 19 : 3;
}

static int64_t ctrl_exact_wide(int64_t x) {
    i128 pow64 = (i128)1 << 64;
    return (((i128)x * pow64 + 1) < 0) ? 17 : 9;
}

static int64_t ctrl_high_threshold(int64_t x) {
    return (x < 4294967297LL) ? 13 : 29;
}

static int run_selftest(void) {
    int passed = 0;
    int64_t out = 0;

    /* 1. recurrence */
    if (rec_eval("square", 12, 0, 0, &out) != 0 || out != 144) return 30;
    passed++;
    if (rec_eval("triangle", 10, 0, 0, &out) != 0 || out != 45) return 30;
    passed++;
    if (rec_eval("triangle", -5, 0, 0, &out) != 0 || out != 0) return 30;
    passed++;
    if (rec_eval("huge_triangle", 1000000000LL, 0, 0, &out) != 0 || out != 499999999500000000LL) return 30;
    passed++;
    if (rec_eval("captured", 5, 2, 10, &out) != 0 || out != 30) return 30;
    passed++;
    if (rec_eval("square", -1, 0, 0, &out) != 131) return 30;
    passed++;

    /* 2. machine */
    if (mach_cross(10, 3, &out) != 0 || out != 120) return 30;
    passed++;
    if (mach_cross(1024, 0, &out) != 132) return 30;
    passed++;
    if (mach_sensor(10, &out) != 0 || out != 67) return 30;
    passed++;
    if (mach_mix(3, 4, 5, &out) != 0 || out != 27) return 30;
    passed++;
    if (mach_wrapped(77, &out) != 0 || out != 77) return 30;
    passed++;

    /* 3. machine-control */
    if (ctrl_clamp(-5) != 0 || ctrl_clamp(50) != 50 || ctrl_clamp(150) != 100) return 30;
    passed++;
    if (ctrl_magnitude(-42, &out) != 0 || out != 42) return 30;
    passed++;
    if (ctrl_magnitude(-2147483648LL, &out) != 133) return 30;
    passed++;
    if (ctrl_route(1, 5) != 19 || ctrl_route(0, 5) != 3 || ctrl_route(0, 7) != 19) return 30;
    passed++;
    if (ctrl_affine_threshold(3) != 41 || ctrl_affine_threshold(2) != 19) return 30;
    passed++;
    if (ctrl_equality_threshold(-3) != 19 || ctrl_equality_threshold(0) != 3) return 30;
    passed++;
    if (ctrl_exact_wide(-1) != 17 || ctrl_exact_wide(0) != 9) return 30;
    passed++;
    if (ctrl_high_threshold(4294967296LL) != 13 || ctrl_high_threshold(4294967297LL) != 29) return 30;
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
    if (argc == 6 && cstr_eq(argv[1], "--rec")) {
        int64_t n = 0, c = 0, s = 0, out = 0;
        if (!parse_i64(argv[3], &n) || !parse_i64(argv[4], &c) || !parse_i64(argv[5], &s)) return 2;
        int rc = rec_eval(argv[2], n, c, s, &out);
        if (rc != 0) return rc;
        write_i64(1, out); write_cstr(1, "\n"); return 0;
    }
    if (argc == 5 && cstr_eq(argv[1], "--cross")) {
        int64_t x = 0, y = 0, out = 0;
        if (!parse_i64(argv[2], &x) || !parse_i64(argv[3], &y)) return 2;
        (void)argv[4];
        int rc = mach_cross(x, y, &out);
        if (rc != 0) return rc;
        write_i64(1, out); write_cstr(1, "\n"); return 0;
    }
    if (argc == 3 && cstr_eq(argv[1], "--exact-wide")) {
        int64_t x = 0;
        if (!parse_i64(argv[2], &x)) return 2;
        write_i64(1, ctrl_exact_wide(x)); write_cstr(1, "\n"); return 0;
    }
    if (argc == 3 && cstr_eq(argv[1], "--magnitude")) {
        int64_t x = 0, out = 0;
        if (!parse_i64(argv[2], &x)) return 2;
        int rc = ctrl_magnitude(x, &out);
        if (rc != 0) return rc;
        write_i64(1, out); write_cstr(1, "\n"); return 0;
    }
    if (argc == 3 && cstr_eq(argv[1], "--high-threshold")) {
        int64_t x = 0;
        if (!parse_i64(argv[2], &x)) return 2;
        write_i64(1, ctrl_high_threshold(x)); write_cstr(1, "\n"); return 0;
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
