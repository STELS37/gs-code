/* Phase 57 zero-libc ELF64 core harness for test/native-recurrence-state.test.mjs
 * Models closed-form affine & polynomial state recurrences (T, C, S2, S4, cascadeSum),
 * motion/clock projections, proved operator periods (alternating, involution, reset),
 * and 3-element cyclic rotation.
 * No libc, no __uint128_t division, deterministic static link.
 */
#include <stdint.h>

extern void gs_sys_exit_group(int code);
extern long gs_sys_write(int fd, const void *buf, uint64_t len);

__asm__(
    ".text\n"
    ".globl _start\n"
    ".type _start, @function\n"
    "_start:\n"
    "  xor %rbp, %rbp\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %rax\n"
    "  syscall\n"
    "  hlt\n"
);

static uint64_t str_len(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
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

static void write_str(const char *s) {
    (void)gs_sys_write(1, s, str_len(s));
}

static void write_u64(uint64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        char tmp[32];
        int j = 0;
        while (v > 0) {
            tmp[j++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
        while (j > 0) buf[i++] = tmp[--j];
    }
    (void)gs_sys_write(1, buf, (uint64_t)i);
}

static void write_i64(int64_t v) {
    if (v < 0) {
        write_str("-");
        uint64_t u = (uint64_t)(-(v + 1)) + 1ULL;
        write_u64(u);
    } else {
        write_u64((uint64_t)v);
    }
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    }
    if (!*s) return 0;
    uint64_t u = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        u = u * 10ULL + (uint64_t)(*s - '0');
        s++;
    }
    *out = neg ? -(int64_t)u : (int64_t)u;
    return 1;
}

static int64_t tri_T(int64_t n) {
    if (n <= 1) return 0;
    return (n * (n - 1)) / 2;
}

static int64_t binom_C(int64_t n) {
    if (n <= 2) return 0;
    return (n * (n - 1) * (n - 2)) / 6;
}

static int64_t sum_S2(int64_t n) {
    if (n <= 1) return 0;
    return (n * (n - 1) * (2 * n - 1)) / 6;
}

static int64_t sum_S4(int64_t n) {
    if (n <= 1) return 0;
    int64_t num = n * (n - 1) * (2 * n - 1);
    int64_t f = 3 * n * n - 3 * n - 1;
    /* n <= 50 ensures no int64 overflow when dividing by 6 then 5 */
    return ((num / 6) * f) / 5;
}

static int64_t cascade_sum(int64_t n) {
    if (n <= 1) return 0;
    int64_t t = tri_T(n);
    int64_t s2 = sum_S2(n);
    int64_t s4 = sum_S4(n);
    return (2 * s4 - 3 * t * t + s2) / 6;
}

static int64_t alternating(int64_t n, int64_t x) {
    return (n > 0 && (n & 1LL)) ? -x : x;
}

static int64_t reset_fn(int64_t n, int64_t x, int64_t y, int64_t c) {
    if (n < 1) return y;
    if (n == 1) return c * x * x;
    return 0;
}

static void involution(int64_t n, int64_t x, int64_t y, int64_t c, int64_t *ox, int64_t *oy) {
    if (n > 0 && (n & 1LL)) {
        *ox = -x;
        *oy = c * x * x - y;
    } else {
        *ox = x;
        *oy = y;
    }
}

static int run_selftest(void) {
    int pass = 0;

    /* 1. T(0)=0, T(1)=0, T(10)=45, C(10)=120 */
    if (tri_T(0) == 0 && tri_T(1) == 0 && tri_T(10) == 45 && binom_C(10) == 120) pass++;

    /* 2. S2(5) = 0+1+4+9+16 = 30; S4(5) = 0+1+16+81+256 = 354 */
    if (sum_S2(5) == 30 && sum_S4(5) == 354) pass++;

    /* 3. cascade_sum(10) = (2*15333 - 3*45^2 + 285)/6 = 4146 */
    if (cascade_sum(10) == 4146) pass++;

    /* 4. Motion (c=3, n=100) */
    if (3 * tri_T(100) == 14850 && 3 * 100 == 300) pass++;

    /* 5. Alternating period-2 */
    if (alternating(-2, 17) == 17 && alternating(0, 17) == 17 &&
        alternating(1, 17) == -17 && alternating(2, 17) == 17) {
        pass++;
    }

    /* 6. Reset transient-2 period-1 */
    if (reset_fn(0, 5, 7, -3) == 7 &&
        reset_fn(1, 5, 7, -3) == -75 &&
        reset_fn(2, 5, 7, -3) == 0 &&
        reset_fn(999, 5, 7, -3) == 0) {
        pass++;
    }

    /* 7. Involution period-2 */
    int64_t ox, oy;
    involution(1, 2, 3, 7, &ox, &oy);
    if (ox == -2 && oy == 25) {
        involution(2, 2, 3, 7, &ox, &oy);
        if (ox == 2 && oy == 3) pass++;
    }

    /* 8. Negative n yields 0 for sums */
    if (tri_T(-5) == 0 && binom_C(-5) == 0 && sum_S2(-5) == 0 && sum_S4(-5) == 0 && cascade_sum(-5) == 0) {
        pass++;
    }

    if (pass == 8) {
        write_str("SELFTEST_PASS native_recurrence_state=8/8\n");
        return 0;
    }
    write_str("SELFTEST_FAIL native_recurrence_state=");
    write_i64(pass);
    write_str("/8\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 3 && str_eq(argv[1], "poly")) {
        int64_t n;
        if (!parse_i64(argv[2], &n) || n > 50) {
            write_str("ERROR invalid n (max 50)\n");
            return 2;
        }
        write_str("POLY T="); write_i64(tri_T(n));
        write_str(" C="); write_i64(binom_C(n));
        write_str(" S2="); write_i64(sum_S2(n));
        write_str(" S4="); write_i64(sum_S4(n));
        write_str(" cascade="); write_i64(cascade_sum(n));
        write_str("\n");
        return 0;
    }
    if (argc == 4 && str_eq(argv[1], "motion")) {
        int64_t n, c;
        if (!parse_i64(argv[2], &n) || !parse_i64(argv[3], &c) || n > 1000000) {
            write_str("ERROR invalid args\n");
            return 2;
        }
        int64_t nn = (n < 0) ? 0 : n;
        write_str("MOTION pos="); write_i64(c * tri_T(nn));
        write_str(" vel="); write_i64(c * nn);
        write_str("\n");
        return 0;
    }
    if (argc == 4 && str_eq(argv[1], "alt")) {
        int64_t n, x;
        if (!parse_i64(argv[2], &n) || !parse_i64(argv[3], &x)) {
            write_str("ERROR invalid args\n");
            return 2;
        }
        write_str("ALT val="); write_i64(alternating(n, x)); write_str("\n");
        return 0;
    }
    if (argc == 6 && str_eq(argv[1], "reset")) {
        int64_t n, x, y, c;
        if (!parse_i64(argv[2], &n) || !parse_i64(argv[3], &x) ||
            !parse_i64(argv[4], &y) || !parse_i64(argv[5], &c)) {
            write_str("ERROR invalid args\n");
            return 2;
        }
        write_str("RESET val="); write_i64(reset_fn(n, x, y, c)); write_str("\n");
        return 0;
    }
    if (argc == 6 && str_eq(argv[1], "involution")) {
        int64_t n, x, y, c;
        if (!parse_i64(argv[2], &n) || !parse_i64(argv[3], &x) ||
            !parse_i64(argv[4], &y) || !parse_i64(argv[5], &c)) {
            write_str("ERROR invalid args\n");
            return 2;
        }
        int64_t ox, oy;
        involution(n, x, y, c, &ox, &oy);
        write_str("INV x="); write_i64(ox);
        write_str(" y="); write_i64(oy);
        write_str("\n");
        return 0;
    }
    if (argc == 6 && str_eq(argv[1], "rotate")) {
        int64_t n, s0, s1, s2;
        if (!parse_i64(argv[2], &n) || !parse_i64(argv[3], &s0) ||
            !parse_i64(argv[4], &s1) || !parse_i64(argv[5], &s2)) {
            write_str("ERROR invalid args\n");
            return 2;
        }
        int64_t arr[3] = {s0, s1, s2};
        int64_t sh = (n > 0) ? (n % 3) : 0;
        write_str("ROT s0="); write_i64(arr[sh]);
        write_str(" s1="); write_i64(arr[(sh + 1) % 3]);
        write_str(" s2="); write_i64(arr[(sh + 2) % 3]);
        write_str("\n");
        return 0;
    }
    write_str("USAGE: --selftest | poly ... | motion ... | alt ... | reset ... | involution ... | rotate ...\n");
    return 2;
}
