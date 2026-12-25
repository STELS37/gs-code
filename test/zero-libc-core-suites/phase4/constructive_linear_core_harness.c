#include <stdint.h>

/* Linked from /srv/projects/gs-code/selfhost-pure-gs/runtime/ */
extern int64_t  gs_sys_read(int64_t fd, void *buf, uint64_t len);
extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern void     gs_sys_exit_group(int64_t status);
extern uint64_t gs_cstr_len(const char *s);

#define MAX_IN 256
#define I64_MIN ((__int128)(-9223372036854775807LL - 1LL))
#define I64_MAX ((__int128)( 9223372036854775807LL))

typedef __int128 i128;

static uint8_t g_in[MAX_IN];

static void print_fd(int fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) gs_sys_write_all(fd, s, n);
}

static int str_eq(const char *a, const char *b) {
    uint64_t i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static uint64_t read_all_stdin(void) {
    uint64_t total = 0;
    for (;;) {
        if (total >= MAX_IN) gs_sys_exit_group(3);
        int64_t r = gs_sys_read(0, g_in + total, MAX_IN - total);
        if (r < 0) gs_sys_exit_group(2);
        if (r == 0) break;
        total += (uint64_t)r;
    }
    return total;
}

static int64_t load_i64_le(const uint8_t *p) {
    uint64_t v = 0;
    for (int i = 0; i < 8; i++) v |= ((uint64_t)p[i]) << (8 * i);
    return (int64_t)v;
}

static void write_i64_tuple(const int64_t *vals, uint64_t count) {
    uint8_t buf[64];
    if (count > 8) gs_sys_exit_group(4);
    for (uint64_t c = 0; c < count; c++) {
        uint64_t u = (uint64_t)vals[c];
        for (int i = 0; i < 8; i++) {
            buf[c * 8 + i] = (uint8_t)((u >> (8 * i)) & 0xffU);
        }
    }
    if (gs_sys_write_all(1, buf, count * 8) < 0) gs_sys_exit_group(2);
}

static int fits_i64(i128 v) {
    return v >= I64_MIN && v <= I64_MAX;
}

/* Exit codes: 0=ok, 2=bad/truncated input, 3=precondition/unsat, 4=invariant, 5=i64 overflow */
static int solve_allocate(i128 budget, i128 min_ops, i128 *ops, i128 *reserve) {
    if (!(budget >= min_ops && min_ops >= 0)) return 3;
    *ops = min_ops;
    *reserve = budget - min_ops;
    if (!(*ops >= min_ops && *reserve >= 0 && (*ops + *reserve) <= budget)) return 4;
    return 0;
}

static int solve_split_budget(i128 total, i128 cap_a, i128 cap_b, i128 *a, i128 *b) {
    if (!(total >= 0 && cap_a >= 0 && cap_b >= 0 && (cap_a + cap_b) >= total)) return 3;
    *a = (total < cap_a) ? total : cap_a;
    *b = total - *a;
    if (!(*a >= 0 && *a <= cap_a && *b >= 0 && *b <= cap_b && (*a + *b) >= total)) return 4;
    return 0;
}

static int solve_pack(i128 cap, i128 *small, i128 *large) {
    if (!(cap >= 3)) return 3;
    *large = 1;
    *small = cap - 2;
    if (!(*small >= 1 && *large >= 1 && (*small + 2 * (*large)) <= cap)) return 4;
    return 0;
}

static int solve_fee_reserve(i128 amount, i128 min_fee, i128 *net, i128 *fee) {
    if (!(min_fee >= 1 && amount >= 11 * min_fee)) return 3;
    *fee = min_fee;
    *net = amount - *fee;
    if (!(*fee >= min_fee && 10 * (*fee) <= *net && (*net + *fee) <= amount)) return 4;
    return 0;
}

static int solve_ledger_reserve(i128 balance, i128 min_hold, i128 max_send,
                                i128 *send, i128 *hold, i128 *fee) {
    if (!(min_hold >= 0 && max_send >= 1 && balance >= min_hold + 2)) return 3;
    *send = 1;
    *fee = 1;
    *hold = balance - 2;
    if (!(*send >= 1 && *send <= max_send && *hold >= min_hold && *fee >= 1 &&
          (*send + *hold + *fee) <= balance)) return 4;
    return 0;
}

static int solve_scaled_sum(i128 t, i128 *a, i128 *b) {
    if (!(t >= 5)) return 3;
    *a = 1;
    *b = 2;
    if (!(*a >= 1 && *b >= 2 && (2 * (*a) + 2 * (*b)) <= (2 * t + 1))) return 4;
    return 0;
}

static int solve_conditional_relation(i128 t, i128 *start, i128 *end) {
    if (t >= 0) {
        *start = t;
        *end = t + 2;
        if (!(*start >= t && *end >= *start + 2 && *end <= t + 7)) return 4;
    } else {
        *end = t;
        *start = t - 3;
        if (!(*end <= t && *start <= *end - 3)) return 4;
    }
    return 0;
}

static int solve_band_split(i128 lo, i128 hi, i128 ca, i128 cb, i128 *a, i128 *b) {
    if (!(lo >= 0 && hi >= lo && ca >= 0 && cb >= 0 && (ca + cb) >= lo)) return 3;
    *a = (lo < ca) ? lo : ca;
    *b = lo - *a;
    if (!(*a >= 0 && *a <= ca && *b >= 0 && *b <= cb &&
          (*a + *b) >= lo && (*a + *b) <= hi)) return 4;
    return 0;
}

static int solve_vec_split(i128 total, i128 *a, i128 *b, i128 *c) {
    if (!(total >= 6)) return 3;
    *a = 1;
    *b = 2;
    *c = total - 3;
    if (!(*a >= 1 && *b >= 2 && *c >= 3 && (*a + *b + *c) <= total)) return 4;
    return 0;
}

static int solve_guarded_split(i128 x, i128 y, i128 cap, i128 enforced,
                               i128 *a, i128 *b, i128 *tag) {
    if (!(cap >= 0 && (enforced == 0 || enforced == 1))) return 3;
    if (!enforced || (x >= 0 && y >= 0 && (x + y) <= cap)) {
        *a = x;
        *b = y;
    } else {
        *a = 0;
        *b = 0;
    }
    *tag = 7;
    if (!(*tag == 7 && (!enforced || (*a >= 0 && *b >= 0 && (*a + *b) <= cap)))) return 4;
    return 0;
}

static int check_impossible(i128 t) {
    /* Coupled system: a >= t && b >= t && a + b <= 2*t - 1 -> always unsatisfiable */
    i128 lhs = 2 * t;
    i128 rhs = 2 * t - 1;
    if (lhs <= rhs) return 4;
    return 3;
}

static int run_selftest(void) {
    i128 a, b, c;
    int pass = 0;
    if (solve_allocate(10, 3, &a, &b) == 0 && a == 3 && b == 7) pass++;
    if (solve_split_budget(10, 4, 6, &a, &b) == 0 && a == 4 && b == 6) pass++;
    if (solve_pack(10, &a, &b) == 0 && a == 8 && b == 1) pass++;
    if (solve_fee_reserve(1000, 5, &a, &b) == 0 && a == 995 && b == 5) pass++;
    if (solve_ledger_reserve(100, 20, 50, &a, &b, &c) == 0 && a == 1 && b == 98 && c == 1) pass++;
    if (solve_scaled_sum(5, &a, &b) == 0 && a == 1 && b == 2) pass++;
    if (solve_conditional_relation(0, &a, &b) == 0 && a == 0 && b == 2) pass++;
    if (solve_conditional_relation(-1, &a, &b) == 0 && a == -4 && b == -1) pass++;
    if (solve_band_split(5, 7, 3, 4, &a, &b) == 0 && a == 3 && b == 2) pass++;
    if (solve_vec_split(100, &a, &b, &c) == 0 && a == 1 && b == 2 && c == 97) pass++;
    if (solve_guarded_split(-5, 8, 5, 1, &a, &b, &c) == 0 && a == 0 && b == 0 && c == 7 &&
        check_impossible(10) == 3) pass++;
    if (pass != 11) {
        print_fd(2, "SELFTEST_FAIL\n");
        return 1;
    }
    print_fd(1, "SELFTEST_PASS=11/11\n");
    return 0;
}

static int emit2(int rc, i128 r0, i128 r1) {
    if (rc != 0) return rc;
    if (!fits_i64(r0) || !fits_i64(r1)) return 5;
    int64_t out[2] = { (int64_t)r0, (int64_t)r1 };
    write_i64_tuple(out, 2);
    return 0;
}

static int emit3(int rc, i128 r0, i128 r1, i128 r2) {
    if (rc != 0) return rc;
    if (!fits_i64(r0) || !fits_i64(r1) || !fits_i64(r2)) return 5;
    int64_t out[3] = { (int64_t)r0, (int64_t)r1, (int64_t)r2 };
    write_i64_tuple(out, 3);
    return 0;
}

int c_main(int64_t argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc < 3 || !str_eq(argv[1], "--op")) {
        print_fd(2, "usage: --selftest | --op <name>\n");
        return 2;
    }
    const char *op = argv[2];
    uint64_t n = read_all_stdin();
    i128 r0 = 0, r1 = 0, r2 = 0;

    if (str_eq(op, "allocate")) {
        if (n != 16) return 2;
        int rc = solve_allocate(load_i64_le(g_in), load_i64_le(g_in + 8), &r0, &r1);
        return emit2(rc, r0, r1);
    }
    if (str_eq(op, "split_budget")) {
        if (n != 24) return 2;
        int rc = solve_split_budget(load_i64_le(g_in), load_i64_le(g_in + 8),
                                    load_i64_le(g_in + 16), &r0, &r1);
        return emit2(rc, r0, r1);
    }
    if (str_eq(op, "pack")) {
        if (n != 8) return 2;
        int rc = solve_pack(load_i64_le(g_in), &r0, &r1);
        return emit2(rc, r0, r1);
    }
    if (str_eq(op, "fee_reserve")) {
        if (n != 16) return 2;
        int rc = solve_fee_reserve(load_i64_le(g_in), load_i64_le(g_in + 8), &r0, &r1);
        return emit2(rc, r0, r1);
    }
    if (str_eq(op, "ledger_reserve")) {
        if (n != 24) return 2;
        int rc = solve_ledger_reserve(load_i64_le(g_in), load_i64_le(g_in + 8),
                                      load_i64_le(g_in + 16), &r0, &r1, &r2);
        return emit3(rc, r0, r1, r2);
    }
    if (str_eq(op, "scaled_sum")) {
        if (n != 8) return 2;
        int rc = solve_scaled_sum(load_i64_le(g_in), &r0, &r1);
        return emit2(rc, r0, r1);
    }
    if (str_eq(op, "conditional_relation")) {
        if (n != 8) return 2;
        int rc = solve_conditional_relation(load_i64_le(g_in), &r0, &r1);
        return emit2(rc, r0, r1);
    }
    if (str_eq(op, "band_split")) {
        if (n != 32) return 2;
        int rc = solve_band_split(load_i64_le(g_in), load_i64_le(g_in + 8),
                                  load_i64_le(g_in + 16), load_i64_le(g_in + 24),
                                  &r0, &r1);
        return emit2(rc, r0, r1);
    }
    if (str_eq(op, "vec_split")) {
        if (n != 8) return 2;
        int rc = solve_vec_split(load_i64_le(g_in), &r0, &r1, &r2);
        return emit3(rc, r0, r1, r2);
    }
    if (str_eq(op, "guarded_split")) {
        if (n != 32) return 2;
        int rc = solve_guarded_split(load_i64_le(g_in), load_i64_le(g_in + 8),
                                     load_i64_le(g_in + 16), load_i64_le(g_in + 24),
                                     &r0, &r1, &r2);
        return emit3(rc, r0, r1, r2);
    }
    if (str_eq(op, "impossible")) {
        if (n != 8) return 2;
        return check_impossible(load_i64_le(g_in));
    }

    print_fd(2, "unknown --op\n");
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
