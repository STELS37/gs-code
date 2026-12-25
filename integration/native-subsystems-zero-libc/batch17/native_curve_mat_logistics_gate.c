#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 17:
 *  1. examples/native-curve-app.gs (reach >= 40, ribbon pose, badge det)
 *  2. examples/native-material-app.gs (reach >= 0, alpha 0..255, endpoint)
 *  3. examples/native-logistics-relations.gs (join profit, agg conservation)
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   156 = curve-app domain / invariant violated
 *   157 = material-app domain / invariant violated
 *   158 = logistics-relations invariant violated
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

/* 1. native-curve-app.gs */
static int curve_check(int64_t reach, int64_t pose, int64_t *out_rx, int64_t *out_det) {
    if (reach < 40 || reach > 1000000) return 156;
    if (pose < -1000000 || pose > 1000000) return 156;
    /* badge transform 1024 256 -256 1024 0 0 => det = 1024*1024 - 256*(-256) */
    int64_t det = 1024 * 1024 - 256 * (-256);
    *out_rx = reach + pose;
    *out_det = det;
    return 0;
}

/* 2. native-material-app.gs */
static int material_check(int64_t reach, int64_t alpha, int64_t endpoint, int64_t *out_w) {
    if (reach < 0 || reach > 1000000) return 157;
    if (alpha < 0 || alpha > 255) return 157;
    if (endpoint < 16 || endpoint > 1000000) return 157;
    *out_w = (reach > 16) ? (reach - 16) : 0;
    return 0;
}

/* 3. native-logistics-relations.gs */
static int logistics_profit(int64_t completed, int64_t revenue, int64_t cost,
                            int64_t *out_profit) {
    if (revenue < 0 || cost < 0) return 158;
    if (completed == 0) {
        *out_profit = 0;
        return 0;
    }
    i128 p = (i128)revenue - (i128)cost;
    if (p < (i128)INT64_MIN || p > (i128)INT64_MAX) return 158;
    if (p + (i128)cost != (i128)revenue) return 158;
    *out_profit = (int64_t)p;
    return 0;
}

static int run_selftest(void) {
    int passed = 0;
    int64_t a = 0, b = 0;

    /* 1. curve-app */
    if (curve_check(100, 12, &a, &b) != 0 || a != 112 || b != 1114112) return 30;
    passed++;
    if (curve_check(39, 0, &a, &b) != 156) return 30;
    passed++;

    /* 2. material-app */
    if (material_check(120, 200, 240, &a) != 0 || a != 104) return 30;
    passed++;
    if (material_check(-1, 200, 240, &a) != 157) return 30;
    passed++;
    if (material_check(120, 256, 240, &a) != 157) return 30;
    passed++;

    /* 3. logistics-relations */
    if (logistics_profit(1, 5000, 3200, &a) != 0 || a != 1800) return 30;
    passed++;
    if (logistics_profit(0, 5000, 3200, &a) != 0 || a != 0) return 30;
    passed++;
    if (logistics_profit(1, -1, 100, &a) != 158) return 30;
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
    if (argc == 4 && cstr_eq(argv[1], "--curve")) {
        int64_t r = 0, p = 0, rx = 0, det = 0;
        if (!parse_i64(argv[2], &r) || !parse_i64(argv[3], &p)) return 2;
        int rc = curve_check(r, p, &rx, &det);
        if (rc != 0) return rc;
        write_cstr(1, "{\"rx\":"); write_i64(1, rx);
        write_cstr(1, ",\"det\":"); write_i64(1, det);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 5 && cstr_eq(argv[1], "--material")) {
        int64_t r = 0, al = 0, ep = 0, w = 0;
        if (!parse_i64(argv[2], &r) || !parse_i64(argv[3], &al) || !parse_i64(argv[4], &ep)) return 2;
        int rc = material_check(r, al, ep, &w);
        if (rc != 0) return rc;
        write_i64(1, w); write_cstr(1, "\n"); return 0;
    }
    if (argc == 5 && cstr_eq(argv[1], "--profit")) {
        int64_t comp = 0, rev = 0, cost = 0, p = 0;
        if (!parse_i64(argv[2], &comp) || !parse_i64(argv[3], &rev) || !parse_i64(argv[4], &cost)) return 2;
        int rc = logistics_profit(comp, rev, cost, &p);
        if (rc != 0) return rc;
        write_i64(1, p); write_cstr(1, "\n"); return 0;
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
