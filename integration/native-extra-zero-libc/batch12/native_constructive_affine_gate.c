/*
 * native_constructive_affine_gate.c
 *
 * Standalone zero-libc ELF64 gate implementing the pure-logic constructive
 * affine witness solvers modeled in:
 *   integration/native-constructive-affine/comparison.json
 *
 * Kernels:
 *   1. coupled_sum_and_diff:
 *        x + y == s && x - y == d  (feasible iff (s + d) is even)
 *   2. bounded_sum_allocation:
 *        lx <= x <= hx && ly <= y <= hy && x + y == s
 *   3. three_var_sharding:
 *        x + y + z == s && x >= 0 && y >= 0 && z >= 0  (balanced)
 *   4. wallet_payout_reserve:
 *        payout + reserve == balance && reserve >= min_reserve && payout >= 0
 *
 * All witness postconditions are checked in __int128 before returning OK.
 * Links only selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s (no libc).
 */

typedef long long i64;
typedef unsigned long long u64;
typedef unsigned long usize;
typedef __int128 i128;

#define I64_MIN (-9223372036854775807LL - 1LL)
#define I64_MAX (9223372036854775807LL)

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
        *out = (acc == (u64)I64_MAX + 1ULL) ? I64_MIN : -(i64)acc;
    } else {
        *out = (i64)acc;
    }
    return 1;
}

static int solve_sum_diff(i64 s, i64 d, i64 *x_out, i64 *y_out) {
    /* Parity invariant: s and d must have the same parity */
    if ((s & 1LL) != (d & 1LL)) return 0;
    i128 sum = (i128)s + (i128)d;
    i128 diff = (i128)s - (i128)d;
    /* Exact arithmetic right shift by 1 avoids __divti3 */
    i128 x = sum >> 1;
    i128 y = diff >> 1;
    if (x < (i128)I64_MIN || x > (i128)I64_MAX) return 0;
    if (y < (i128)I64_MIN || y > (i128)I64_MAX) return 0;
    if (x + y != (i128)s || x - y != (i128)d) return 0;
    *x_out = (i64)x;
    *y_out = (i64)y;
    return 1;
}

static int solve_bounded_sum(i64 s, i64 lx, i64 hx, i64 ly, i64 hy, i64 *x_out, i64 *y_out) {
    if (lx > hx || ly > hy) return 0;
    i128 min_s = (i128)lx + (i128)ly;
    i128 max_s = (i128)hx + (i128)hy;
    if ((i128)s < min_s || (i128)s > max_s) return 0;
    i128 cand = (i128)s - (i128)hy;
    i128 x = (i128)lx > cand ? (i128)lx : cand;
    i128 y = (i128)s - x;
    if (x < (i128)lx || x > (i128)hx || y < (i128)ly || y > (i128)hy) return 0;
    if (x + y != (i128)s) return 0;
    if (x < (i128)I64_MIN || x > (i128)I64_MAX || y < (i128)I64_MIN || y > (i128)I64_MAX) return 0;
    *x_out = (i64)x;
    *y_out = (i64)y;
    return 1;
}

static int solve_shard3(i64 s, i64 *x_out, i64 *y_out, i64 *z_out) {
    if (s < 0) return 0;
    i64 q = s / 3;
    i64 r = s - q * 3;
    i64 x = q + (r >= 1 ? 1 : 0);
    i64 y = q + (r >= 2 ? 1 : 0);
    i64 z = q;
    if (x < 0 || y < 0 || z < 0) return 0;
    if ((i128)x + (i128)y + (i128)z != (i128)s) return 0;
    if (x - z > 1) return 0;
    *x_out = x;
    *y_out = y;
    *z_out = z;
    return 1;
}

static int solve_payout_reserve(i64 balance, i64 min_reserve, i64 *payout_out, i64 *reserve_out) {
    if (balance < min_reserve || min_reserve < 0) return 0;
    i128 payout = (i128)balance - (i128)min_reserve;
    i128 reserve = (i128)min_reserve;
    if (payout < 0 || payout > (i128)I64_MAX) return 0;
    if (payout + reserve != (i128)balance) return 0;
    *payout_out = (i64)payout;
    *reserve_out = (i64)reserve;
    return 1;
}

static int run_selftest(int json_mode) {
    int sd_ok = 0, bs_ok = 0, sh_ok = 0, pr_ok = 0, neg_ok = 0;

    for (i64 s = -10; s <= 10; s++) {
        for (i64 d = -10; d <= 10; d++) {
            i64 x = 0, y = 0;
            int feas = solve_sum_diff(s, d, &x, &y);
            if (((s & 1LL) == (d & 1LL)) != feas) return 3;
            if (feas) sd_ok++;
            else neg_ok++;
        }
    }

    {
        i64 x = 0, y = 0;
        if (!solve_bounded_sum(10, 0, 6, 4, 8, &x, &y)) return 3;
        bs_ok++;
        if (!solve_bounded_sum(0, -5, 5, -5, 5, &x, &y)) return 3;
        bs_ok++;
        if (!solve_bounded_sum(15, 5, 10, 5, 10, &x, &y)) return 3;
        bs_ok++;
        if (solve_bounded_sum(25, 0, 10, 0, 10, &x, &y)) return 3;
        neg_ok++;
        if (solve_bounded_sum(5, 8, 2, 0, 5, &x, &y)) return 3;
        neg_ok++;
    }

    for (i64 s = 0; s <= 20; s++) {
        i64 x = 0, y = 0, z = 0;
        if (!solve_shard3(s, &x, &y, &z)) return 3;
        sh_ok++;
    }
    {
        i64 x = 0, y = 0, z = 0;
        if (solve_shard3(-1, &x, &y, &z)) return 3;
        neg_ok++;
    }

    {
        i64 p = 0, r = 0;
        if (!solve_payout_reserve(1000, 250, &p, &r) || p != 750 || r != 250) return 3;
        pr_ok++;
        if (!solve_payout_reserve(500, 500, &p, &r) || p != 0 || r != 500) return 3;
        pr_ok++;
        if (solve_payout_reserve(200, 300, &p, &r)) return 3;
        neg_ok++;
        if (solve_payout_reserve(100, -1, &p, &r)) return 3;
        neg_ok++;
    }

    if (json_mode) {
        write_str(1, "{\"ok\":true,\"sum_diff_ok\":");
        write_i64(1, sd_ok);
        write_str(1, ",\"bounded_sum_ok\":");
        write_i64(1, bs_ok);
        write_str(1, ",\"shard3_ok\":");
        write_i64(1, sh_ok);
        write_str(1, ",\"payout_reserve_ok\":");
        write_i64(1, pr_ok);
        write_str(1, ",\"infeasible_rejected\":");
        write_i64(1, neg_ok);
        write_str(1, "}\n");
    } else {
        write_str(1, "PASS sum_diff=");
        write_i64(1, sd_ok);
        write_str(1, " bounded_sum=");
        write_i64(1, bs_ok);
        write_str(1, " shard3=");
        write_i64(1, sh_ok);
        write_str(1, " payout_reserve=");
        write_i64(1, pr_ok);
        write_str(1, " rejected=");
        write_i64(1, neg_ok);
        write_str(1, "\n");
    }
    return 0;
}

int c_main(int argc, char **argv) {
    if (argc == 1 || (argc == 2 && str_eq(argv[1], "--selftest"))) {
        return run_selftest(0);
    }
    if (argc == 2 && str_eq(argv[1], "--json")) {
        return run_selftest(1);
    }
    if (argc == 4 && str_eq(argv[1], "--sum-diff")) {
        i64 s = 0, d = 0, x = 0, y = 0;
        if (!parse_i64(argv[2], &s) || !parse_i64(argv[3], &d)) {
            write_str(2, "ERR_PARSE\n");
            return 2;
        }
        if (!solve_sum_diff(s, d, &x, &y)) {
            write_str(1, "INFEASIBLE\n");
            return 3;
        }
        write_str(1, "OK x=");
        write_i64(1, x);
        write_str(1, " y=");
        write_i64(1, y);
        write_str(1, "\n");
        return 0;
    }
    if (argc == 7 && str_eq(argv[1], "--bounded-sum")) {
        i64 s = 0, lx = 0, hx = 0, ly = 0, hy = 0, x = 0, y = 0;
        if (!parse_i64(argv[2], &s) || !parse_i64(argv[3], &lx) || !parse_i64(argv[4], &hx) ||
            !parse_i64(argv[5], &ly) || !parse_i64(argv[6], &hy)) {
            write_str(2, "ERR_PARSE\n");
            return 2;
        }
        if (!solve_bounded_sum(s, lx, hx, ly, hy, &x, &y)) {
            write_str(1, "INFEASIBLE\n");
            return 3;
        }
        write_str(1, "OK x=");
        write_i64(1, x);
        write_str(1, " y=");
        write_i64(1, y);
        write_str(1, "\n");
        return 0;
    }
    if (argc == 3 && str_eq(argv[1], "--shard3")) {
        i64 s = 0, x = 0, y = 0, z = 0;
        if (!parse_i64(argv[2], &s)) {
            write_str(2, "ERR_PARSE\n");
            return 2;
        }
        if (!solve_shard3(s, &x, &y, &z)) {
            write_str(1, "INFEASIBLE\n");
            return 3;
        }
        write_str(1, "OK x=");
        write_i64(1, x);
        write_str(1, " y=");
        write_i64(1, y);
        write_str(1, " z=");
        write_i64(1, z);
        write_str(1, "\n");
        return 0;
    }
    if (argc == 4 && str_eq(argv[1], "--payout-reserve")) {
        i64 bal = 0, mr = 0, p = 0, r = 0;
        if (!parse_i64(argv[2], &bal) || !parse_i64(argv[3], &mr)) {
            write_str(2, "ERR_PARSE\n");
            return 2;
        }
        if (!solve_payout_reserve(bal, mr, &p, &r)) {
            write_str(1, "INFEASIBLE\n");
            return 3;
        }
        write_str(1, "OK payout=");
        write_i64(1, p);
        write_str(1, " reserve=");
        write_i64(1, r);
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
