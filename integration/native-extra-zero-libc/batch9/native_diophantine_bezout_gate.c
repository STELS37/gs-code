/*
 * native_diophantine_bezout_gate.c
 *
 * Standalone zero-libc ELF64 gate replacing the core pure-logic witness &
 * soundness checks from:
 *   integration/native-constructive-linear/verify-diophantine-evolution.mjs
 *
 * Theorems verified:
 *   1. 2-variable linear Diophantine equality: a*x + b*y == t
 *      Exact unimodular Bezout-Hermite reduction (division-free in Z after gcd)
 *      with __int128 verification and fail-closed rejection when gcd(a,b) !| t.
 *   2. 3-variable linear Diophantine equality: a*x + b*y + c*z == t
 *      (including 6*x + 10*y + 15*z == t).
 *   3. One-sided unbounded scaled inequality witness: a*v >= E (a >= 1)
 *      via v = max(E, 0), verified in __int128.
 *
 * Links only selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s (no libc).
 */

typedef long long i64;
typedef unsigned long long u64;
typedef unsigned long usize;
typedef __int128 i128;

#define I64_MIN (-9223372036854775807LL - 1LL)
#define I64_MAX (9223372036854775807LL)

/* Minimal syscall wrappers (Linux x86-64) */
static inline i64 sys_write(i64 fd, const char *buf, usize len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(1LL), "D"(fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static inline __attribute__((noreturn)) void sys_exit(i64 code) {
    __asm__ volatile(
        "syscall"
        :
        : "a"(60LL), "D"(code)
        : "rcx", "r11", "memory"
    );
    __builtin_unreachable();
}

static usize str_len(const char *s) {
    usize n = 0;
    while (s[n] != '\0') n++;
    return n;
}

static int str_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(i64 fd, const char *s) {
    (void)sys_write(fd, s, str_len(s));
}

static void write_i64(i64 fd, i64 v) {
    char buf[32];
    int i = 0;
    u64 mag;
    if (v < 0) {
        buf[i++] = '-';
        mag = (u64)(-(v + 1)) + 1ULL;
    } else {
        mag = (u64)v;
    }
    char rev[24];
    int r = 0;
    if (mag == 0) {
        rev[r++] = '0';
    } else {
        while (mag > 0) {
            rev[r++] = (char)('0' + (mag % 10ULL));
            mag /= 10ULL;
        }
    }
    while (r > 0) buf[i++] = rev[--r];
    (void)sys_write(fd, buf, (usize)i);
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    usize i = 0;
    if (s[0] == '-') {
        neg = 1;
        i = 1;
    } else if (s[0] == '+') {
        i = 1;
    }
    if (s[i] == '\0') return 0;
    u64 limit = neg ? ((u64)I64_MAX + 1ULL) : (u64)I64_MAX;
    u64 acc = 0;
    for (; s[i] != '\0'; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (acc > (limit - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
    }
    if (neg) {
        if (acc == (u64)I64_MAX + 1ULL) {
            *out = I64_MIN;
        } else {
            *out = -(i64)acc;
        }
    } else {
        *out = (i64)acc;
    }
    return 1;
}

static i64 abs_i64_safe(i64 x, int *ok) {
    if (x == I64_MIN) {
        *ok = 0;
        return 0;
    }
    *ok = 1;
    return x < 0 ? -x : x;
}

/* Extended Euclidean algorithm: returns g >= 0 such that a*x + b*y == g */
static int egcd_i64(i64 a, i64 b, i64 *g_out, i64 *x_out, i64 *y_out) {
    int ok_a = 0, ok_b = 0;
    i64 old_r = abs_i64_safe(a, &ok_a);
    i64 r = abs_i64_safe(b, &ok_b);
    if (!ok_a || !ok_b) return 0;

    i64 old_s = 1, s = 0;
    i64 old_t = 0, t = 1;

    while (r != 0) {
        i64 q = old_r / r;
        i64 tmp_r = old_r - q * r;
        old_r = r;
        r = tmp_r;

        i128 ns = (i128)old_s - (i128)q * (i128)s;
        i128 nt = (i128)old_t - (i128)q * (i128)t;
        if (ns < (i128)I64_MIN || ns > (i128)I64_MAX) return 0;
        if (nt < (i128)I64_MIN || nt > (i128)I64_MAX) return 0;
        old_s = s;
        s = (i64)ns;
        old_t = t;
        t = (i64)nt;
    }

    i64 x = a < 0 ? -old_s : old_s;
    i64 y = b < 0 ? -old_t : old_t;
    /* Verify unimodular Bezout identity */
    if ((i128)a * (i128)x + (i128)b * (i128)y != (i128)old_r) return 0;

    *g_out = old_r;
    *x_out = x;
    *y_out = y;
    return 1;
}

/* Solve a*x + b*y == t. Returns 1 if feasible, 0 if infeasible/overflow. */
static int solve_diophantine2(i64 a, i64 b, i64 t, i64 *x_out, i64 *y_out, i64 *g_out) {
    if (a == 0 && b == 0) {
        if (t == 0) {
            *x_out = 0;
            *y_out = 0;
            *g_out = 0;
            return 1;
        }
        return 0;
    }
    i64 g = 0, ux = 0, uy = 0;
    if (!egcd_i64(a, b, &g, &ux, &uy)) return 0;
    if (g == 0) return 0;
    if (t % g != 0) return 0;
    i64 k = t / g;
    i128 x = (i128)ux * (i128)k;
    i128 y = (i128)uy * (i128)k;
    if (x < (i128)I64_MIN || x > (i128)I64_MAX) return 0;
    if (y < (i128)I64_MIN || y > (i128)I64_MAX) return 0;
    if ((i128)a * x + (i128)b * y != (i128)t) return 0;
    *x_out = (i64)x;
    *y_out = (i64)y;
    *g_out = g;
    return 1;
}

/* Solve a*x + b*y + c*z == t. Returns 1 if feasible, 0 if infeasible/overflow. */
static int solve_diophantine3(i64 a, i64 b, i64 c, i64 t, i64 *x_out, i64 *y_out, i64 *z_out, i64 *g_out) {
    i64 g1 = 0, u1 = 0, v1 = 0;
    if (!egcd_i64(a, b, &g1, &u1, &v1)) return 0;
    i64 g = 0, w = 0, z0 = 0;
    if (!solve_diophantine2(g1, c, t, &w, &z0, &g)) return 0;
    i128 x = (i128)u1 * (i128)w;
    i128 y = (i128)v1 * (i128)w;
    if (x < (i128)I64_MIN || x > (i128)I64_MAX) return 0;
    if (y < (i128)I64_MIN || y > (i128)I64_MAX) return 0;
    if ((i128)a * x + (i128)b * y + (i128)c * (i128)z0 != (i128)t) return 0;
    *x_out = (i64)x;
    *y_out = (i64)y;
    *z_out = z0;
    *g_out = g;
    return 1;
}

/* One-sided unbounded scaled witness theorem: for a >= 1, v = max(e, 0) => a*v >= e */
static int solve_scaled_ge(i64 a, i64 e, i64 *v_out) {
    if (a < 1) return 0;
    i64 v = e > 0 ? e : 0;
    if ((i128)a * (i128)v < (i128)e) return 0;
    *v_out = v;
    return 1;
}

static int run_selftest(int json_mode) {
    int d2_ok = 0;
    int d3_ok = 0;
    int sc_ok = 0;
    int rej_ok = 0;

    /* 1. 2-var Diophantine: 2*x + 3*y == t for t in -20..20 */
    for (i64 t = -20; t <= 20; t++) {
        i64 x = 0, y = 0, g = 0;
        if (!solve_diophantine2(2, 3, t, &x, &y, &g)) return 3;
        if (g != 1 || (i128)2 * x + (i128)3 * y != (i128)t) return 3;
        d2_ok++;
    }
    /* Additional coprime & non-coprime feasible cases */
    {
        i64 x = 0, y = 0, g = 0;
        if (!solve_diophantine2(6, 10, 14, &x, &y, &g) || g != 2) return 3;
        d2_ok++;
        if (!solve_diophantine2(-7, 11, -3, &x, &y, &g) || g != 1) return 3;
        d2_ok++;
        if (!solve_diophantine2(0, 5, -15, &x, &y, &g) || g != 5) return 3;
        d2_ok++;
    }

    /* 2. 3-var Diophantine: 6*x + 10*y + 15*z == t for t in -12..12 */
    for (i64 t = -12; t <= 12; t++) {
        i64 x = 0, y = 0, z = 0, g = 0;
        if (!solve_diophantine3(6, 10, 15, t, &x, &y, &z, &g)) return 3;
        if (g != 1 || (i128)6 * x + (i128)10 * y + (i128)15 * z != (i128)t) return 3;
        d3_ok++;
    }

    /* 3. One-sided scaled inequality: a*v >= E */
    for (i64 a = 1; a <= 5; a++) {
        for (i64 e = -3; e <= 3; e++) {
            i64 v = 0;
            if (!solve_scaled_ge(a, e, &v)) return 3;
            sc_ok++;
        }
    }

    /* 4. Negative / parity-infeasible rejections */
    {
        i64 x = 0, y = 0, z = 0, g = 0, v = 0;
        if (solve_diophantine2(2, 4, 3, &x, &y, &g)) return 3;
        rej_ok++;
        if (solve_diophantine2(6, 9, 10, &x, &y, &g)) return 3;
        rej_ok++;
        if (solve_diophantine2(0, 0, 1, &x, &y, &g)) return 3;
        rej_ok++;
        if (solve_diophantine3(6, 10, 14, 15, &x, &y, &z, &g)) return 3;
        rej_ok++;
        if (solve_scaled_ge(0, 5, &v)) return 3;
        rej_ok++;
        if (solve_scaled_ge(-2, 5, &v)) return 3;
        rej_ok++;
    }

    if (json_mode) {
        write_str(1, "{\"ok\":true,\"diophantine2_cases\":");
        write_i64(1, d2_ok);
        write_str(1, ",\"diophantine3_cases\":");
        write_i64(1, d3_ok);
        write_str(1, ",\"scaled_cases\":");
        write_i64(1, sc_ok);
        write_str(1, ",\"infeasible_rejected\":");
        write_i64(1, rej_ok);
        write_str(1, ",\"unimodular_verified\":true}\n");
    } else {
        write_str(1, "PASS diophantine2=");
        write_i64(1, d2_ok);
        write_str(1, " diophantine3=");
        write_i64(1, d3_ok);
        write_str(1, " scaled=");
        write_i64(1, sc_ok);
        write_str(1, " rejected=");
        write_i64(1, rej_ok);
        write_str(1, "\n");
    }
    return 0;
}

int c_main(int argc, char **argv) {
    if (argc == 1) {
        return run_selftest(0);
    }
    if (argc == 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest(0);
    }
    if (argc == 2 && str_eq(argv[1], "--json")) {
        return run_selftest(1);
    }
    if (argc == 5 && str_eq(argv[1], "--solve2")) {
        i64 a = 0, b = 0, t = 0, x = 0, y = 0, g = 0;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b) || !parse_i64(argv[4], &t)) {
            write_str(2, "ERR_PARSE\n");
            return 2;
        }
        if (!solve_diophantine2(a, b, t, &x, &y, &g)) {
            write_str(1, "INFEASIBLE\n");
            return 3;
        }
        write_str(1, "OK x=");
        write_i64(1, x);
        write_str(1, " y=");
        write_i64(1, y);
        write_str(1, " g=");
        write_i64(1, g);
        write_str(1, "\n");
        return 0;
    }
    if (argc == 6 && str_eq(argv[1], "--solve3")) {
        i64 a = 0, b = 0, c = 0, t = 0, x = 0, y = 0, z = 0, g = 0;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b) ||
            !parse_i64(argv[4], &c) || !parse_i64(argv[5], &t)) {
            write_str(2, "ERR_PARSE\n");
            return 2;
        }
        if (!solve_diophantine3(a, b, c, t, &x, &y, &z, &g)) {
            write_str(1, "INFEASIBLE\n");
            return 3;
        }
        write_str(1, "OK x=");
        write_i64(1, x);
        write_str(1, " y=");
        write_i64(1, y);
        write_str(1, " z=");
        write_i64(1, z);
        write_str(1, " g=");
        write_i64(1, g);
        write_str(1, "\n");
        return 0;
    }
    if (argc == 4 && str_eq(argv[1], "--scaled")) {
        i64 a = 0, e = 0, v = 0;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &e)) {
            write_str(2, "ERR_PARSE\n");
            return 2;
        }
        if (!solve_scaled_ge(a, e, &v)) {
            write_str(1, "INVALID\n");
            return 3;
        }
        write_str(1, "OK v=");
        write_i64(1, v);
        write_str(1, "\n");
        return 0;
    }
    write_str(2, "ERR_USAGE\n");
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
