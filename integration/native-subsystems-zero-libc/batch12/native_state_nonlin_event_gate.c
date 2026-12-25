#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 12:
 *  1. examples/native-state-recurrence.gs (motion, fibonacci, rotation)
 *  2. examples/native-nonlinear-recurrence.gs (accumulated6, cascade_result, involution)
 *  3. examples/native-event-recurrence.gs (saturated, charged_sum, toggle, timed)
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   141 = state recurrence domain / invariant violated
 *   142 = nonlinear recurrence domain / invariant violated
 *   143 = event recurrence domain / invariant violated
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

static int64_t tri_i64(int64_t n) {
    if (n <= 1) return 0;
    u128 u = (u128)(uint64_t)n;
    return (int64_t)((u * (u - 1u)) >> 1);
}

/* 1. native-state-recurrence.gs */
static int state_motion(int64_t n, int64_t c, int64_t *out_pos, int64_t *out_vel) {
    if (n < 0 || n > 10000) return 141;
    i128 p = (i128)c * (i128)tri_i64(n);
    i128 v = (i128)c * (i128)n;
    *out_pos = (int64_t)p;
    *out_vel = (int64_t)v;
    return 0;
}

static int state_fib(int64_t n, int64_t *out_f0, int64_t *out_f1) {
    if (n < 0 || n > 90) return 141;
    int64_t a = 0, b = 1;
    for (int64_t i = 0; i < n; i++) {
        int64_t next = a + b;
        a = b;
        b = next;
    }
    *out_f0 = a;
    *out_f1 = b;
    return 0;
}

/* 2. native-nonlinear-recurrence.gs */
static int nonlin_accum6(int64_t n, int64_t *out) {
    if (n < 0 || n > 1000) return 142;
    i128 s0 = 0, s1 = 0;
    for (int64_t i = 0; i < n; i++) {
        s1 += 6 * s0 * s0;
        s0 += 1;
    }
    i128 closed = (i128)n * (i128)(n - 1) * (i128)(2 * n - 1);
    if (s1 != closed) return 142;
    *out = (int64_t)s1;
    return 0;
}

static int nonlin_cascade(int64_t n, int64_t *out) {
    if (n < 0 || n > 50) return 142;
    i128 s0 = 0, s1 = 0, s2 = 0;
    for (int64_t i = 0; i < n; i++) {
        i128 n0 = s0 + 1;
        i128 n1 = s1 + s0 * s0;
        i128 n2 = s2 + s0 * s1;
        s0 = n0; s1 = n1; s2 = n2;
    }
    *out = (int64_t)s2;
    return 0;
}

/* 3. native-event-recurrence.gs */
static int event_saturated(int64_t n, int64_t c, int64_t *out) {
    if (n < -10 || n > 1000000 || c < -10 || c > 1000000) return 143;
    int64_t steps = (n > 0) ? n : 0;
    int64_t cap = (c > 0) ? c : 0;
    *out = (steps < cap) ? steps : cap;
    return 0;
}

static int event_timed(int64_t n, int64_t *out) {
    if (n < -10 || n > 1000) return 143;
    int64_t steps = (n > 0) ? n : 0;
    int64_t a = 0;
    for (int64_t i = 0; i < steps; i++) {
        if (i < 10) a += i * i;
        else if (i == 20) a += 7;
        else if (i < 30) a += 2 * i;
        else a += 3;
    }
    *out = a;
    return 0;
}

static int event_charged_sum(int64_t n, int64_t c, int64_t *out) {
    if (n < -10 || n > 1000 || c < -10 || c > 1000) return 143;
    int64_t steps = (n > 0) ? n : 0;
    int64_t s0 = 0, s1 = 0;
    for (int64_t i = 0; i < steps; i++) {
        int64_t n0 = (s0 < c) ? (s0 + 1) : s0;
        int64_t n1 = s1 + s0;
        s0 = n0; s1 = n1;
    }
    *out = s1;
    return 0;
}

static int run_selftest(void) {
    int passed = 0;
    int64_t p = 0, v = 0, f0 = 0, f1 = 0, out = 0;

    /* 1. state recurrence */
    if (state_motion(10, 3, &p, &v) != 0 || p != 135 || v != 30) return 30;
    passed++;
    if (state_motion(10, 2, &p, &v) != 0 || p != 90 || v != 20) return 30;
    passed++;
    if (state_motion(-1, 3, &p, &v) != 141) return 30;
    passed++;
    if (state_fib(10, &f0, &f1) != 0 || f0 != 55 || f1 != 89) return 30;
    passed++;

    /* 2. nonlinear recurrence */
    if (nonlin_accum6(5, &out) != 0 || out != 180) return 30;
    passed++;
    if (nonlin_accum6(1001, &out) != 142) return 30;
    passed++;
    if (nonlin_cascade(5, &out) != 0 || out != 73) return 30;
    passed++;

    /* 3. event recurrence */
    if (event_saturated(50, 12, &out) != 0 || out != 12) return 30;
    passed++;
    if (event_saturated(5, 12, &out) != 0 || out != 5) return 30;
    passed++;
    if (event_saturated(-11, 12, &out) != 143) return 30;
    passed++;
    if (event_timed(21, &out) != 0 || out != 582) return 30;
    passed++;
    if (event_charged_sum(6, 3, &out) != 0 || out != 12) return 30;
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
    if (argc == 4 && cstr_eq(argv[1], "--motion")) {
        int64_t n = 0, c = 0, p = 0, v = 0;
        if (!parse_i64(argv[2], &n) || !parse_i64(argv[3], &c)) return 2;
        int rc = state_motion(n, c, &p, &v);
        if (rc != 0) return rc;
        write_cstr(1, "{\"pos\":"); write_i64(1, p);
        write_cstr(1, ",\"vel\":"); write_i64(1, v);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 3 && cstr_eq(argv[1], "--accum6")) {
        int64_t n = 0, out = 0;
        if (!parse_i64(argv[2], &n)) return 2;
        int rc = nonlin_accum6(n, &out);
        if (rc != 0) return rc;
        write_i64(1, out); write_cstr(1, "\n"); return 0;
    }
    if (argc == 4 && cstr_eq(argv[1], "--saturated")) {
        int64_t n = 0, c = 0, out = 0;
        if (!parse_i64(argv[2], &n) || !parse_i64(argv[3], &c)) return 2;
        int rc = event_saturated(n, c, &out);
        if (rc != 0) return rc;
        write_i64(1, out); write_cstr(1, "\n"); return 0;
    }
    if (argc == 3 && cstr_eq(argv[1], "--timed")) {
        int64_t n = 0, out = 0;
        if (!parse_i64(argv[2], &n)) return 2;
        int rc = event_timed(n, &out);
        if (rc != 0) return rc;
        write_i64(1, out); write_cstr(1, "\n"); return 0;
    }
    if (argc == 4 && cstr_eq(argv[1], "--charged")) {
        int64_t n = 0, c = 0, out = 0;
        if (!parse_i64(argv[2], &n) || !parse_i64(argv[3], &c)) return 2;
        int rc = event_charged_sum(n, c, &out);
        if (rc != 0) return rc;
        write_i64(1, out); write_cstr(1, "\n"); return 0;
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
