#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for:
 *  1. integration/native-constructive-linear/verify-diophantine-evolution.mjs
 *  2. integration/native-constructive-linear/verify-v17-evolution.mjs
 *  3. integration/native-app/viewport.mjs
 *
 * All arithmetic uses exact __int128 so 10^30+1 witnesses never overflow.
 * Exit codes:
 *   0  = PASS
 *   2  = usage / parse error
 *   21 = diophantine infeasible (gcd(a,b) does not divide t)
 *   22 = route-v17 precondition violated (s < 2*lo + 1)
 *   23 = verify-route witness rejected
 *   24 = viewport invariant violated
 *   30 = selftest failure
 */

typedef __int128 i128;
typedef unsigned __int128 u128;

static void write_cstr(int64_t fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) {
        (void)gs_sys_write_all(fd, s, n);
    }
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static int parse_i128(const char *s, i128 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    uint64_t i = 0;
    if (s[0] == '-') {
        neg = 1;
        i = 1;
    } else if (s[0] == '+') {
        i = 1;
    }
    if (!s[i]) return 0;
    u128 acc = 0;
    /* Guard against overflow past ~10^37 (well above 10^30 test range). */
    u128 max_div10 = ((u128)1 << 126) / 10;
    for (; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        if (acc > max_div10) return 0;
        acc = acc * 10 + (u128)(c - '0');
    }
    *out = neg ? -(i128)acc : (i128)acc;
    return 1;
}

static void fmt_i128(i128 v, char buf[64], uint64_t *len) {
    char tmp[64];
    uint64_t k = 0;
    int neg = (v < 0);
    u128 u = neg ? (u128)(-v) : (u128)v;
    if (u == 0) {
        buf[0] = '0';
        buf[1] = '\0';
        *len = 1;
        return;
    }
    while (u > 0) {
        /* __udivti3 is avoided by keeping u128 decimal conversion 64-bit safe via shift/sub or builtin.
         * Use simple binary long division by 10 to stay 100% libgcc-free (-nostdlib). */
        u128 q = 0;
        u128 r = 0;
        for (int b = 127; b >= 0; b--) {
            r = (r << 1) | ((u >> b) & 1u);
            if (r >= 10u) {
                r -= 10u;
                q |= ((u128)1 << b);
            }
        }
        tmp[k++] = (char)('0' + (int)r);
        u = q;
    }
    uint64_t out = 0;
    if (neg) buf[out++] = '-';
    while (k > 0) buf[out++] = tmp[--k];
    buf[out] = '\0';
    *len = out;
}

static void write_i128(int64_t fd, i128 v) {
    char buf[64];
    uint64_t len = 0;
    fmt_i128(v, buf, &len);
    (void)gs_sys_write_all(fd, buf, len);
}

/* Libgcc-free unsigned 128-bit division/modulo (avoids __udivti3 / __umodti3). */
static void u128_divmod(u128 n, u128 d, u128 *q_out, u128 *r_out) {
    u128 q = 0;
    u128 r = 0;
    for (int b = 127; b >= 0; b--) {
        r = (r << 1) | ((n >> b) & 1u);
        if (r >= d) {
            r -= d;
            q |= ((u128)1 << b);
        }
    }
    *q_out = q;
    *r_out = r;
}

static i128 i128_abs(i128 v) { return v < 0 ? -v : v; }

static i128 i128_div_trunc(i128 n, i128 d) {
    int neg = ((n < 0) ^ (d < 0)) ? 1 : 0;
    u128 q = 0, r = 0;
    u128_divmod((u128)i128_abs(n), (u128)i128_abs(d), &q, &r);
    return neg ? -(i128)q : (i128)q;
}

/* Extended Euclidean algorithm: returns g = gcd(|a|, |b|), with a*sx + b*sy = g. */
static i128 ext_gcd(i128 a, i128 b, i128 *sx, i128 *sy) {
    i128 old_r = i128_abs(a), r = i128_abs(b);
    i128 old_s = 1, s = 0;
    i128 old_t = 0, t = 1;
    while (r != 0) {
        u128 q_u = 0, rem_u = 0;
        u128_divmod((u128)old_r, (u128)r, &q_u, &rem_u);
        i128 q = (i128)q_u;
        old_r = r;
        r = (i128)rem_u;
        i128 ns = old_s - q * s;
        old_s = s;
        s = ns;
        i128 nt = old_t - q * t;
        old_t = t;
        t = nt;
    }
    *sx = (a < 0) ? -old_s : old_s;
    *sy = (b < 0) ? -old_t : old_t;
    return old_r;
}

/* 1. Diophantine solver: preserves baseline when !enforced or already satisfied. */
static int solve_diophantine(i128 a, i128 b, i128 x0, i128 y0, i128 t, int enforced,
                             i128 *rx, i128 *ry) {
    if (!enforced || (a * x0 + b * y0 == t)) {
        *rx = x0;
        *ry = y0;
        return 0;
    }
    if (a == 0 && b == 0) {
        return 21;
    }
    i128 sx = 0, sy = 0;
    i128 g = ext_gcd(a, b, &sx, &sy);
    u128 q_u = 0, rem_u = 0;
    u128_divmod((u128)i128_abs(t), (u128)g, &q_u, &rem_u);
    if (rem_u != 0) {
        return 21;
    }
    i128 scale = i128_div_trunc(t, g);
    i128 x = sx * scale;
    i128 y = sy * scale;
    if (a * x + b * y != t) {
        return 21;
    }
    *rx = x;
    *ry = y;
    return 0;
}

/* 2. Route-v17 guarded choice record witness. */
static int eval_route_v17(i128 s, i128 lo, int enforced,
                          int *is_ok, i128 *out_a, i128 *out_b) {
    if (s < 2 * lo + 1) {
        return 22;
    }
    if (!enforced) {
        *is_ok = 0;
        *out_a = 0;
        *out_b = 0;
        return 0;
    }
    if (s < 0) {
        *is_ok = 0;
        *out_a = s;
        *out_b = 0;
        return 0;
    }
    i128 a = lo;
    i128 b = s - lo;
    if (!(a >= lo && b >= lo && a + b == s && a != b)) {
        return 23;
    }
    *is_ok = 1;
    *out_a = a;
    *out_b = b;
    return 0;
}

static int verify_route_witness(i128 s, i128 lo, i128 a, i128 b) {
    if (s < 2 * lo + 1) return 23;
    if (s < 0) return 23;
    if (a < lo || b < lo) return 23;
    if (a + b != s) return 23;
    if (a == b) return 23;
    return 0;
}

/* 3. Bounded viewport invariants from integration/native-app/viewport.mjs. */
static int verify_viewport(i128 mounted, i128 canvases, i128 physical_height,
                           i128 logical_top, i128 origin, i128 start, i128 end) {
    if (mounted <= 0 || mounted >= 25) return 24;
    if (canvases != mounted) return 24;
    if (physical_height <= 0 || physical_height > 1048576) return 24;
    if (logical_top < 0 || origin < 0) return 24;
    if (start < 0 || end < start) return 24;
    return 0;
}

static int run_selftest(void) {
    int passed = 0;
    i128 rx = 0, ry = 0, a = 0, b = 0;
    int is_ok = 0;

    /* Diophantine positive cases from verify-diophantine-evolution.mjs */
    if (solve_diophantine(2, 3, 1, 1, 5, 1, &rx, &ry) == 0 && rx == 1 && ry == 1) passed++; else return 30;
    if (solve_diophantine(2, 3, 0, 0, 5, 1, &rx, &ry) == 0 && 2 * rx + 3 * ry == 5) passed++; else return 30;
    if (solve_diophantine(2, 3, -4, 3, 1, 1, &rx, &ry) == 0 && rx == -4 && ry == 3) passed++; else return 30;
    if (solve_diophantine(2, 3, 0, 0, 5, 0, &rx, &ry) == 0 && rx == 0 && ry == 0) passed++; else return 30;
    if (solve_diophantine(6, 10, 0, 0, 14, 1, &rx, &ry) == 0 && 6 * rx + 10 * ry == 14) passed++; else return 30;

    /* Diophantine negative (fail-closed) cases */
    if (solve_diophantine(2, 4, 0, 0, 5, 1, &rx, &ry) == 21) passed++; else return 30;
    if (solve_diophantine(6, 10, 0, 0, 7, 1, &rx, &ry) == 21) passed++; else return 30;
    if (solve_diophantine(0, 0, 0, 0, 1, 1, &rx, &ry) == 21) passed++; else return 30;

    /* Route-v17 positive cases incl. 10^30+1 from verify-v17-evolution.mjs */
    if (eval_route_v17(11, 5, 1, &is_ok, &a, &b) == 0 && is_ok == 1 && a == 5 && b == 6) passed++; else return 30;
    if (eval_route_v17(-5, -5, 1, &is_ok, &a, &b) == 0 && is_ok == 0 && a == -5) passed++; else return 30;
    if (eval_route_v17(11, 5, 0, &is_ok, &a, &b) == 0 && is_ok == 0 && a == 0) passed++; else return 30;
    i128 big = 1;
    for (int i = 0; i < 30; i++) big *= 10;
    big += 1;
    if (eval_route_v17(big, 0, 1, &is_ok, &a, &b) == 0 && is_ok == 1 && a == 0 && b == big && a != b) passed++; else return 30;

    /* Route-v17 negative (fail-closed) cases */
    if (eval_route_v17(10, 5, 1, &is_ok, &a, &b) == 22) passed++; else return 30;
    if (verify_route_witness(10, 5, 5, 5) == 23) passed++; else return 30;
    if (verify_route_witness(12, 5, 6, 6) == 23) passed++; else return 30;
    if (verify_route_witness(11, 5, 4, 7) == 23) passed++; else return 30;
    if (verify_route_witness(11, 5, 5, 7) == 23) passed++; else return 30;

    /* Viewport positive & negative cases from integration/native-app/viewport.mjs */
    if (verify_viewport(12, 12, 1048576, 20000001, 1000001, 100, 111) == 0) passed++; else return 30;
    if (verify_viewport(0, 0, 800, 0, 0, 0, 0) == 24) passed++; else return 30;
    if (verify_viewport(25, 25, 800, 0, 0, 0, 24) == 24) passed++; else return 30;
    if (verify_viewport(12, 11, 800, 0, 0, 0, 11) == 24) passed++; else return 30;
    if (verify_viewport(12, 12, 1048577, 0, 0, 0, 11) == 24) passed++; else return 30;

    write_cstr(1, "{\"ok\":true,\"passed\":");
    write_i128(1, passed);
    write_cstr(1, ",\"failed\":0}\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && cstr_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 8 && cstr_eq(argv[1], "--diophantine")) {
        i128 a, b, x0, y0, t, enf;
        if (!parse_i128(argv[2], &a) || !parse_i128(argv[3], &b) ||
            !parse_i128(argv[4], &x0) || !parse_i128(argv[5], &y0) ||
            !parse_i128(argv[6], &t) || !parse_i128(argv[7], &enf)) {
            return 2;
        }
        i128 rx = 0, ry = 0;
        int rc = solve_diophantine(a, b, x0, y0, t, enf != 0, &rx, &ry);
        if (rc != 0) return rc;
        write_cstr(1, "{\"ok\":true,\"x\":\"");
        write_i128(1, rx);
        write_cstr(1, "\",\"y\":\"");
        write_i128(1, ry);
        write_cstr(1, "\",\"tag\":11}\n");
        return 0;
    }
    if (argc == 5 && cstr_eq(argv[1], "--route-v17")) {
        i128 s, lo, enf;
        if (!parse_i128(argv[2], &s) || !parse_i128(argv[3], &lo) ||
            !parse_i128(argv[4], &enf)) {
            return 2;
        }
        int is_ok = 0;
        i128 a = 0, b = 0;
        int rc = eval_route_v17(s, lo, enf != 0, &is_ok, &a, &b);
        if (rc != 0) return rc;
        if (is_ok) {
            write_cstr(1, "{\"tag\":\"Ok\",\"a\":\"");
            write_i128(1, a);
            write_cstr(1, "\",\"b\":\"");
            write_i128(1, b);
            write_cstr(1, "\",\"caller\":0}\n");
        } else {
            write_cstr(1, "{\"tag\":\"Err\",\"value\":\"");
            write_i128(1, a);
            write_cstr(1, "\",\"caller\":0}\n");
        }
        return 0;
    }
    if (argc == 6 && cstr_eq(argv[1], "--verify-route")) {
        i128 s, lo, a, b;
        if (!parse_i128(argv[2], &s) || !parse_i128(argv[3], &lo) ||
            !parse_i128(argv[4], &a) || !parse_i128(argv[5], &b)) {
            return 2;
        }
        int rc = verify_route_witness(s, lo, a, b);
        if (rc != 0) return rc;
        write_cstr(1, "{\"ok\":true}\n");
        return 0;
    }
    if (argc == 9 && cstr_eq(argv[1], "--viewport")) {
        i128 mounted, canvases, phys_h, log_top, origin, start, end;
        if (!parse_i128(argv[2], &mounted) || !parse_i128(argv[3], &canvases) ||
            !parse_i128(argv[4], &phys_h) || !parse_i128(argv[5], &log_top) ||
            !parse_i128(argv[6], &origin) || !parse_i128(argv[7], &start) ||
            !parse_i128(argv[8], &end)) {
            return 2;
        }
        int rc = verify_viewport(mounted, canvases, phys_h, log_top, origin, start, end);
        if (rc != 0) return rc;
        write_cstr(1, "{\"ok\":true}\n");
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
