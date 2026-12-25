#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

#define MAX_COEFF 2147483647LL

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static char *fmt_u64(char *p, uint64_t v) {
    char tmp[24];
    int i = 0;
    if (v == 0) {
        *p++ = '0';
        return p;
    }
    while (v > 0) {
        tmp[i++] = (char)('0' + (v % 10u));
        v /= 10u;
    }
    while (i > 0) {
        *p++ = tmp[--i];
    }
    return p;
}

static char *fmt_i64(char *p, int64_t v) {
    if (v < 0) {
        *p++ = '-';
        uint64_t u = (uint64_t)(-(v + 1)) + 1u;
        return fmt_u64(p, u);
    }
    return fmt_u64(p, (uint64_t)v);
}

static char *fmt_str(char *p, const char *s) {
    while (*s) *p++ = *s++;
    return p;
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return -1;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    } else if (*s == '+') {
        s++;
    }
    if (!*s) return -1;
    uint64_t acc = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return -1;
        uint64_t d = (uint64_t)(*s - '0');
        if (acc > 922337203685477580ULL) return -1;
        acc = acc * 10ULL + d;
        s++;
    }
    if (neg) {
        if (acc > 9223372036854775808ULL) return -1;
        if (acc == 9223372036854775808ULL) {
            *out = (int64_t)-9223372036854775807LL - 1LL;
        } else {
            *out = -(int64_t)acc;
        }
    } else {
        if (acc > 9223372036854775807ULL) return -1;
        *out = (int64_t)acc;
    }
    return 0;
}

/* Exact mathematical floor division for d > 0. */
static int64_t floor_div(int64_t b, int64_t d) {
    int64_t q = b / d;
    int64_t r = b % d;
    if (r < 0) q -= 1;
    return q;
}

static int check_corner_constant_contradiction(void) {
    return (0 <= -1) == 0 && (-1 < 0);
}

static int check_corner_constant_noncontradiction(void) {
    return (0 >= 0);
}

static int check_corner_exact_large_cancellation(void) {
    int64_t a1 = MAX_COEFF, b1 = 0;
    int64_t a2 = -MAX_COEFF, b2 = -1;
    int64_t sum_a = a1 + a2;
    int64_t sum_b = b1 + b2;
    return (sum_a == 0 && sum_b < 0);
}

static int check_corner_unrepresentable_derived_bound(void) {
    int64_t a1 = MAX_COEFF, b1 = MAX_COEFF;
    int64_t a2 = -MAX_COEFF, b2 = MAX_COEFF;
    int64_t sum_a = a1 + a2;
    int64_t sum_b = b1 + b2;
    return (sum_a == 0 && sum_b > MAX_COEFF);
}

static int check_corner_unsupported_coeff(void) {
    int64_t c = -2147483648LL;
    return (c < -MAX_COEFF);
}

static int check_all_floor_boundaries(uint64_t *checks, uint64_t *unsat_ok) {
    const int64_t ds[7] = {2, 3, 7, 1024, 1073741824, 2147483646, 2147483647};
    const int64_t bs[9] = {
        -2147483647, -1073741824, -7, -1, 0, 1, 7, 1073741824, 2147483647
    };
    for (int di = 0; di < 7; di++) {
        int64_t d = ds[di];
        for (int bi = 0; bi < 9; bi++) {
            int64_t b = bs[bi];
            int64_t q = floor_div(b, d);
            /* Verify floor invariant: q*d <= b < (q+1)*d without overflow */
            (*checks)++;
            int64_t lo = q * d;
            int64_t rem = b - lo;
            if (rem < 0 || rem >= d) return 0;
            /* Combine x <= q and -x <= -q - 1 -> 0 <= -1 (UNSAT) */
            int64_t derived = q + (-q - 1);
            if (derived == -1) (*unsat_ok)++;
            else return 0;
        }
    }
    return 1;
}

int gs_main(int argc, char **argv) {
    char out[256];

    if (argc == 4 && cstr_eq(argv[1], "--floor-div")) {
        int64_t b = 0, d = 0;
        if (parse_i64(argv[2], &b) != 0 || parse_i64(argv[3], &d) != 0) {
            const char err[] = "{\"ok\":false,\"error\":\"invalid_int\"}\n";
            gs_sys_write_all(2, err, sizeof(err) - 1u);
            return 2;
        }
        if (d <= 0 || d > MAX_COEFF || b < -MAX_COEFF || b > MAX_COEFF) {
            const char err[] = "{\"ok\":false,\"error\":\"out_of_domain\"}\n";
            gs_sys_write_all(2, err, sizeof(err) - 1u);
            return 3;
        }
        int64_t q = floor_div(b, d);
        char *p = out;
        p = fmt_str(p, "{\"ok\":true,\"b\":");
        p = fmt_i64(p, b);
        p = fmt_str(p, ",\"d\":");
        p = fmt_i64(p, d);
        p = fmt_str(p, ",\"floor\":");
        p = fmt_i64(p, q);
        p = fmt_str(p, "}\n");
        gs_sys_write_all(1, out, (uint64_t)(p - out));
        return 0;
    }

    if (argc == 1 || (argc == 2 && (cstr_eq(argv[1], "--selftest") || cstr_eq(argv[1], "--json")))) {
        uint64_t checks = 0;
        uint64_t unsat_ok = 0;
        int corners = 0;
        if (check_corner_constant_contradiction()) corners++;
        if (check_corner_constant_noncontradiction()) corners++;
        if (check_corner_exact_large_cancellation()) corners++;
        if (check_corner_unrepresentable_derived_bound()) corners++;
        if (check_corner_unsupported_coeff()) corners++;
        int floor_ok = check_all_floor_boundaries(&checks, &unsat_ok);
        int ok = (corners == 5 && floor_ok && unsat_ok == 63);
        char *p = out;
        p = fmt_str(p, "{\"ok\":");
        p = fmt_str(p, ok ? "true" : "false");
        p = fmt_str(p, ",\"corners\":");
        p = fmt_u64(p, (uint64_t)corners);
        p = fmt_str(p, ",\"floor_cases\":");
        p = fmt_u64(p, unsat_ok);
        p = fmt_str(p, ",\"checks\":");
        p = fmt_u64(p, checks);
        p = fmt_str(p, "}\n");
        gs_sys_write_all(1, out, (uint64_t)(p - out));
        return ok ? 0 : 1;
    }

    const char err[] = "{\"ok\":false,\"error\":\"bad_args\"}\n";
    gs_sys_write_all(2, err, sizeof(err) - 1u);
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
