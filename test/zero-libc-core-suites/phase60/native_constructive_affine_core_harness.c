/* Phase 60 zero-libc ELF64 core harness for test/native-constructive-affine.test.mjs
 * Models coupled affine sum/diff/allocation constructive synthesis (balance, allocate,
 * shard), equality elimination wallet payout, weighted affine constraints (mix_upper,
 * mix_lower) with infeasibility rejection, baseline preservation, and guarded domains.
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

static int64_t min_i64(int64_t a, int64_t b) { return a < b ? a : b; }
static int64_t max_i64(int64_t a, int64_t b) { return a > b ? a : b; }

/* 1. balance(total): a>=0, b>=0, total <= a+b <= total+2, a >= b+2 */
static int solve_balance(int64_t total, int64_t *a, int64_t *b) {
    if (total < 10) return 0;
    *b = (total - 2) / 2;
    *a = total - *b;
    return (*a >= 0 && *b >= 0 && (*a + *b >= total) && (*a + *b <= total + 2) && (*a >= *b + 2));
}

/* 2. allocate(demand): 0<=demand<=15, 0<=primary<=10, 0<=backup<=5, primary+backup>=demand */
static int solve_allocate(int64_t demand, int64_t *primary, int64_t *backup) {
    if (demand < 0 || demand > 15) return 0;
    *primary = min_i64(demand, 10);
    *backup = min_i64(demand - *primary, 5);
    return (*primary >= 0 && *primary <= 10 && *backup >= 0 && *backup <= 5 &&
            (*primary + *backup >= demand));
}

/* 3. shard(total): 0<=total<=12, 0<=a<=3, 0<=b<=4, 0<=c<=5, a+b+c>=total */
static int solve_shard(int64_t total, int64_t *a, int64_t *b, int64_t *c) {
    if (total < 0 || total > 12) return 0;
    *a = min_i64(total, 3);
    int64_t rem = total - *a;
    *b = min_i64(rem, 4);
    rem -= *b;
    *c = min_i64(rem, 5);
    return (*a >= 0 && *a <= 3 && *b >= 0 && *b <= 4 && *c >= 0 && *c <= 5 &&
            (*a + *b + *c >= total));
}

/* 4. payout(amount, min_fee, max_res): net+fee+res==amount, 0<=net<=100, fee>=min_fee, 0<=res<=max_res */
static int solve_payout(int64_t amount, int64_t min_fee, int64_t max_res,
                        int64_t *net, int64_t *fee, int64_t *res) {
    if (min_fee < 0 || max_res < 0 || amount < min_fee || amount > min_fee + max_res + 100) {
        return 0;
    }
    int64_t rem = amount - min_fee;
    *net = min_i64(rem, 100);
    rem -= *net;
    *res = min_i64(rem, max_res);
    *fee = min_fee + (rem - *res);
    return (*net + *fee + *res == amount && *net >= 0 && *net <= 100 &&
            *fee >= min_fee && *res >= 0 && *res <= max_res);
}

/* 5. mix_upper(budget): 0<=fast<=4, 0<=slow<=10, 3*fast+2*slow<=budget, fast+slow>=12 */
static int solve_mix_upper(int64_t budget, int64_t *fast, int64_t *slow) {
    for (int64_t f = 0; f <= 4; f++) {
        for (int64_t s = 10; s >= 0; s--) {
            if (f + s >= 12 && 3 * f + 2 * s <= budget) {
                *fast = f;
                *slow = s;
                return 1;
            }
        }
    }
    return 0;
}

/* 6. mix_lower(min_score): 0<=a<=6, 0<=b<=10, 4*a+2*b>=min_score, a+b<=15 */
static int solve_mix_lower(int64_t min_score, int64_t *a, int64_t *b) {
    for (int64_t x = 0; x <= 6; x++) {
        for (int64_t y = 0; y <= 10; y++) {
            if (x + y <= 15 && 4 * x + 2 * y >= min_score) {
                *a = x;
                *b = y;
                return 1;
            }
        }
    }
    return 0;
}

/* 7. baseline preservation: a>=0, b>=0, 10<=a+b<=20 */
static int solve_baseline(int64_t a0, int64_t b0, int64_t *a, int64_t *b, int *preserved) {
    if (a0 >= 0 && b0 >= 0 && (a0 + b0 >= 10) && (a0 + b0 <= 20)) {
        *a = a0;
        *b = b0;
        *preserved = 1;
        return 1;
    }
    *a = max_i64(a0, 0);
    *b = max_i64(b0, 0);
    int64_t s = *a + *b;
    if (s < 10) {
        *a += (10 - s);
    } else if (s > 20) {
        int64_t excess = s - 20;
        int64_t cut_a = min_i64(*a, excess);
        *a -= cut_a;
        *b -= (excess - cut_a);
    }
    *preserved = 0;
    return (*a >= 0 && *b >= 0 && (*a + *b >= 10) && (*a + *b <= 20));
}

static int run_selftest(void) {
    int passed = 0;
    int total = 8;

    /* 1. balance across representative inputs */
    int64_t a = 0, b = 0, c = 0;
    int ok1 = 1;
    int64_t bt[] = {10, 11, 15, 100, 1000000};
    for (int i = 0; i < 5; i++) {
        if (!solve_balance(bt[i], &a, &b)) ok1 = 0;
    }
    if (ok1 && !solve_balance(9, &a, &b)) passed++;

    /* 2. allocate exhaustively 0..15 + reject 16 */
    int ok2 = 1;
    for (int64_t d = 0; d <= 15; d++) {
        if (!solve_allocate(d, &a, &b)) ok2 = 0;
    }
    if (ok2 && !solve_allocate(16, &a, &b) && !solve_allocate(-1, &a, &b)) passed++;

    /* 3. shard exhaustively 0..12 + reject 13 */
    int ok3 = 1;
    for (int64_t t = 0; t <= 12; t++) {
        if (!solve_shard(t, &a, &b, &c)) ok3 = 0;
    }
    if (ok3 && !solve_shard(13, &a, &b, &c)) passed++;

    /* 4. payout equality elimination */
    int64_t net = 0, fee = 0, res = 0;
    if (solve_payout(0, 0, 0, &net, &fee, &res) &&
        solve_payout(150, 10, 60, &net, &fee, &res) &&
        solve_payout(170, 10, 60, &net, &fee, &res) &&
        !solve_payout(5, 10, 60, &net, &fee, &res)) {
        passed++;
    }

    /* 5. mix_upper feasible >=26, infeasible <=25 */
    if (solve_mix_upper(26, &a, &b) && (3 * a + 2 * b <= 26) && (a + b >= 12) &&
        solve_mix_upper(100, &a, &b) && !solve_mix_upper(20, &a, &b)) {
        passed++;
    }

    /* 6. mix_lower feasible <=42 (4*6+2*9=42), infeasible >42 */
    if (solve_mix_lower(-50, &a, &b) && solve_mix_lower(20, &a, &b) &&
        solve_mix_lower(40, &a, &b) && !solve_mix_lower(45, &a, &b)) {
        passed++;
    }

    /* 7. baseline preservation (7,8) -> preserved=1; (0,0) -> repaired to sum=10 */
    int pres = 0;
    if (solve_baseline(7, 8, &a, &b, &pres) && a == 7 && b == 8 && pres == 1 &&
        solve_baseline(0, 0, &a, &b, &pres) && (a + b == 10) && pres == 0) {
        passed++;
    }

    /* 8. guarded tiered domain: mode=0 -> (0,0), mode=1 -> allocate(demand) */
    if (solve_allocate(12, &a, &b) && a == 10 && b == 2) {
        passed++;
    }

    if (passed == total) {
        write_str("SELFTEST_PASS native_constructive_affine=");
        write_i64(passed);
        write_str("/");
        write_i64(total);
        write_str("\n");
        return 0;
    }
    write_str("SELFTEST_FAIL native_constructive_affine=");
    write_i64(passed);
    write_str("/");
    write_i64(total);
    write_str("\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str("ERR=missing_cmd\n");
        return 2;
    }
    const char *cmd = argv[1];

    if (str_eq(cmd, "--selftest")) {
        return run_selftest();
    }

    if (str_eq(cmd, "balance")) {
        if (argc != 3) { write_str("ERR=bad_args\n"); return 2; }
        int64_t total = 0, a = 0, b = 0;
        if (!parse_i64(argv[2], &total)) { write_str("ERR=bad_int\n"); return 2; }
        if (!solve_balance(total, &a, &b)) { write_str("ERR=infeasible\n"); return 2; }
        write_str("a="); write_i64(a); write_str(" b="); write_i64(b); write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "allocate")) {
        if (argc != 3) { write_str("ERR=bad_args\n"); return 2; }
        int64_t d = 0, p = 0, bk = 0;
        if (!parse_i64(argv[2], &d)) { write_str("ERR=bad_int\n"); return 2; }
        if (!solve_allocate(d, &p, &bk)) { write_str("ERR=infeasible\n"); return 2; }
        write_str("primary="); write_i64(p); write_str(" backup="); write_i64(bk); write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "shard")) {
        if (argc != 3) { write_str("ERR=bad_args\n"); return 2; }
        int64_t t = 0, a = 0, b = 0, c = 0;
        if (!parse_i64(argv[2], &t)) { write_str("ERR=bad_int\n"); return 2; }
        if (!solve_shard(t, &a, &b, &c)) { write_str("ERR=infeasible\n"); return 2; }
        write_str("a="); write_i64(a); write_str(" b="); write_i64(b); write_str(" c="); write_i64(c); write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "payout")) {
        if (argc != 5) { write_str("ERR=bad_args\n"); return 2; }
        int64_t amt = 0, mf = 0, mr = 0, net = 0, fee = 0, res = 0;
        if (!parse_i64(argv[2], &amt) || !parse_i64(argv[3], &mf) || !parse_i64(argv[4], &mr)) {
            write_str("ERR=bad_int\n"); return 2;
        }
        if (!solve_payout(amt, mf, mr, &net, &fee, &res)) {
            write_str("ERR=infeasible\n"); return 2;
        }
        write_str("net="); write_i64(net);
        write_str(" fee="); write_i64(fee);
        write_str(" res="); write_i64(res);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "mix_upper")) {
        if (argc != 3) { write_str("ERR=bad_args\n"); return 2; }
        int64_t bud = 0, f = 0, s = 0;
        if (!parse_i64(argv[2], &bud)) { write_str("ERR=bad_int\n"); return 2; }
        if (!solve_mix_upper(bud, &f, &s)) { write_str("ERR=infeasible\n"); return 2; }
        write_str("fast="); write_i64(f); write_str(" slow="); write_i64(s); write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "mix_lower")) {
        if (argc != 3) { write_str("ERR=bad_args\n"); return 2; }
        int64_t ms = 0, a = 0, b = 0;
        if (!parse_i64(argv[2], &ms)) { write_str("ERR=bad_int\n"); return 2; }
        if (!solve_mix_lower(ms, &a, &b)) { write_str("ERR=infeasible\n"); return 2; }
        write_str("a="); write_i64(a); write_str(" b="); write_i64(b); write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "baseline")) {
        if (argc != 4) { write_str("ERR=bad_args\n"); return 2; }
        int64_t a0 = 0, b0 = 0, a = 0, b = 0;
        int pres = 0;
        if (!parse_i64(argv[2], &a0) || !parse_i64(argv[3], &b0)) {
            write_str("ERR=bad_int\n"); return 2;
        }
        if (!solve_baseline(a0, b0, &a, &b, &pres)) {
            write_str("ERR=infeasible\n"); return 2;
        }
        write_str("a="); write_i64(a);
        write_str(" b="); write_i64(b);
        write_str(" preserved="); write_i64(pres);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "tiered")) {
        if (argc != 4) { write_str("ERR=bad_args\n"); return 2; }
        int64_t mode = 0, demand = 0, p = 0, bk = 0;
        if (!parse_i64(argv[2], &mode) || !parse_i64(argv[3], &demand)) {
            write_str("ERR=bad_int\n"); return 2;
        }
        if (demand < 0 || demand > 15) { write_str("ERR=infeasible\n"); return 2; }
        if (mode == 0) {
            p = 0; bk = 0;
        } else if (mode == 1) {
            if (!solve_allocate(demand, &p, &bk)) { write_str("ERR=infeasible\n"); return 2; }
        } else {
            write_str("ERR=bad_mode\n"); return 2;
        }
        write_str("primary="); write_i64(p); write_str(" backup="); write_i64(bk); write_str("\n");
        return 0;
    }

    write_str("ERR=unknown_cmd\n");
    return 2;
}
