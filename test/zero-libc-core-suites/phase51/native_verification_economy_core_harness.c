/* Phase 51 zero-libc ELF64 core harness for test/native-verification-economy.test.mjs
 * Models finite-domain exhaustive execution verification (domain/examined/admitted cells),
 * strict/empty/oversized/unbounded domain classification, exact counterexample witnesses,
 * and callee precondition failure reporting.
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

#define MAX_CELLS 1024LL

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

/* Return codes:
 * 0: PROVEN (exhaustive)
 * 1: FAILED (counterexample witness in *wx, *wy, *wr)
 * 2: UNKNOWN (unbounded, open disjunction, or exceeds MAX_CELLS budget)
 *
 * mode:
 *  0: guard (x*y >= 0), post (result >= 0), body (x*y)
 *  1: guard (x*y >= 0), post (result > 0),  body (x*y)
 *  2: guard (true),     callee req (x*y > 0), body (x*y)
 *  3: guard (x*y >= 0), post (result >= 0), body (-(x*y))
 */
static int verify_finite_xy(int bounded, int64_t xmin, int64_t xmax,
                            int64_t ymin, int64_t ymax, int mode,
                            int64_t *dom_cells, int64_t *exam_cells, int64_t *adm_cells,
                            int64_t *wx, int64_t *wy, int64_t *wr) {
    if (!bounded) return 2;
    if (xmax < xmin || ymax < ymin) {
        *dom_cells = 0;
        *exam_cells = 0;
        *adm_cells = 0;
        return 0;
    }
    int64_t nx = xmax - xmin + 1;
    int64_t ny = ymax - ymin + 1;
    if (nx > MAX_CELLS || ny > MAX_CELLS || nx * ny > MAX_CELLS) {
        return 2;
    }
    int64_t dom = nx * ny;
    int64_t exam = 0;
    int64_t adm = 0;
    for (int64_t x = xmin; x <= xmax; x++) {
        for (int64_t y = ymin; y <= ymax; y++) {
            exam++;
            int64_t prod = x * y;
            int guard_ok = (mode == 2) ? 1 : (prod >= 0);
            if (!guard_ok) continue;
            adm++;
            int64_t res = (mode == 3) ? -prod : prod;
            int ok = 1;
            if (mode == 0 || mode == 3) ok = (res >= 0);
            else if (mode == 1) ok = (res > 0);
            else if (mode == 2) ok = (prod > 0);
            if (!ok) {
                *dom_cells = dom;
                *exam_cells = exam;
                *adm_cells = adm;
                *wx = x;
                *wy = y;
                *wr = res;
                return 1;
            }
        }
    }
    *dom_cells = dom;
    *exam_cells = exam;
    *adm_cells = adm;
    return 0;
}

static int run_selftest(void) {
    int pass = 0;
    int64_t d, e, a, wx, wy, wr;

    /* 1. [-2,2] x [-2,2], mode 0 -> PROVEN 25/25/17 */
    if (verify_finite_xy(1, -2, 2, -2, 2, 0, &d, &e, &a, &wx, &wy, &wr) == 0 &&
        d == 25 && e == 25 && a == 17) {
        pass++;
    }

    /* 2. [-2,2] x [-2,2], mode 1 (result > 0) -> FAILED with x*y == 0 */
    if (verify_finite_xy(1, -2, 2, -2, 2, 1, &d, &e, &a, &wx, &wy, &wr) == 1 &&
        wr == 0 && wx * wy == 0) {
        pass++;
    }

    /* 3. [-2,2] x [-2,2], mode 2 (callee req x*y > 0) -> FAILED with x*y <= 0 */
    if (verify_finite_xy(1, -2, 2, -2, 2, 2, &d, &e, &a, &wx, &wy, &wr) == 1 &&
        wx * wy <= 0) {
        pass++;
    }

    /* 4. [-2,2] x [-2,2], mode 3 (-(x*y)) -> FAILED with result < 0 */
    if (verify_finite_xy(1, -2, 2, -2, 2, 3, &d, &e, &a, &wx, &wy, &wr) == 1 &&
        wr < 0) {
        pass++;
    }

    /* 5. Empty domain -> PROVEN 0/0/0 */
    if (verify_finite_xy(1, 3, 2, 0, 1, 0, &d, &e, &a, &wx, &wy, &wr) == 0 &&
        d == 0 && e == 0 && a == 0) {
        pass++;
    }

    /* 6. Unbounded domain -> UNKNOWN (2) */
    if (verify_finite_xy(0, -2, 2, -2, 2, 0, &d, &e, &a, &wx, &wy, &wr) == 2) pass++;

    /* 7. Oversized box [0,100] x [0,100] -> UNKNOWN (2) */
    if (verify_finite_xy(1, 0, 100, 0, 100, 0, &d, &e, &a, &wx, &wy, &wr) == 2) pass++;

    /* 8. Strict inner bounds [-1,1] x [0,1] -> 6 cells, 6 examined, 5 admitted (excludes x=-1,y=1) */
    if (verify_finite_xy(1, -1, 1, 0, 1, 0, &d, &e, &a, &wx, &wy, &wr) == 0 &&
        d == 6 && e == 6 && a == 5) {
        pass++;
    }

    if (pass == 8) {
        write_str("SELFTEST_PASS native_verification_economy=8/8\n");
        return 0;
    }
    write_str("SELFTEST_FAIL ");
    write_u64((uint64_t)pass);
    write_str("/8\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str("USAGE\n");
        return 2;
    }
    const char *cmd = argv[1];

    if (str_eq(cmd, "--selftest")) {
        return run_selftest();
    }

    if (str_eq(cmd, "verify") && argc == 8) {
        int64_t b, x0, x1, y0, y1, m;
        if (!parse_i64(argv[2], &b) || !parse_i64(argv[3], &x0) ||
            !parse_i64(argv[4], &x1) || !parse_i64(argv[5], &y0) ||
            !parse_i64(argv[6], &y1) || !parse_i64(argv[7], &m)) {
            return 1;
        }
        int64_t d = 0, e = 0, a = 0, wx = 0, wy = 0, wr = 0;
        int rc = verify_finite_xy((int)b, x0, x1, y0, y1, (int)m, &d, &e, &a, &wx, &wy, &wr);
        if (rc == 0) {
            write_str("PROVEN ");
            write_i64(d);
            write_str(" ");
            write_i64(e);
            write_str(" ");
            write_i64(a);
            write_str("\n");
            return 0;
        }
        if (rc == 1) {
            write_str(m == 2 ? "CALL_PRECONDITION " : "FAILED ");
            write_i64(wx);
            write_str(" ");
            write_i64(wy);
            write_str(" ");
            write_i64(wr);
            write_str("\n");
            return 1;
        }
        write_str("UNKNOWN\n");
        return 2;
    }

    write_str("UNKNOWN_CMD\n");
    return 2;
}
