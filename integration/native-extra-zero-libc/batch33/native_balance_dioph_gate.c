typedef unsigned long u64;
typedef long i64;
typedef unsigned __int128 u128;
typedef __int128 i128;

extern i64 gs_sys_write_all(i64 fd, const char *buf, u64 len);

static void gs_rt_write(i64 fd, const char *buf, u64 len) {
    (void)gs_sys_write_all(fd, buf, len);
}

void gs_rt_exit(i64 code) __attribute__((noreturn));
void gs_rt_exit(i64 code) {
    __asm__ volatile("syscall" : : "a"(60L), "D"(code) : "rcx", "r11", "memory");
    __builtin_unreachable();
}

static u64 c_strlen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int c_streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static void out_str(i64 fd, const char *s) {
    gs_rt_write(fd, s, c_strlen(s));
}

/* Custom freestanding unsigned 128-bit divmod by 10 (no libgcc __udivti3). */
static u128 u128_divmod10(u128 v, u64 *rem_out) {
    u128 q = 0;
    u64 r = 0;
    for (int i = 127; i >= 0; i--) {
        r = (r << 1) | (u64)((v >> i) & 1);
        q <<= 1;
        if (r >= 10) {
            r -= 10;
            q |= 1;
        }
    }
    *rem_out = r;
    return q;
}

static void out_i128(i64 fd, i128 v) {
    char buf[48];
    int pos = 0;
    u128 u;
    if (v < 0) {
        gs_rt_write(fd, "-", 1);
        u = (u128)(-(v + 1)) + 1;
    } else {
        u = (u128)v;
    }
    if (u == 0) {
        gs_rt_write(fd, "0", 1);
        return;
    }
    while (u > 0) {
        u64 rem = 0;
        u = u128_divmod10(u, &rem);
        buf[pos++] = (char)('0' + rem);
    }
    char out[48];
    for (int i = 0; i < pos; i++) {
        out[i] = buf[pos - 1 - i];
    }
    gs_rt_write(fd, out, (u64)pos);
}

static int parse_i128(const char *s, i128 *out) {
    /* Safe bound: 2^120 - 1 so 2*x + 3*y never overflows i128. */
    const u128 limit = (((u128)1) << 120) - 1;
    if (!s || !s[0]) return 0;
    int neg = 0;
    u64 i = 0;
    if (s[i] == '-') {
        neg = 1;
        i++;
    } else if (s[i] == '+') {
        i++;
    }
    if (!s[i]) return 0;
    u128 acc = 0;
    while (s[i]) {
        char ch = s[i];
        if (ch < '0' || ch > '9') return 0;
        u128 d = (u128)(ch - '0');
        if (acc > (limit - d) / 10) return 0;
        acc = acc * 10 + d;
        i++;
    }
    *out = neg ? -(i128)acc : (i128)acc;
    return 1;
}

static int parse_bool(const char *s, int *out) {
    if (!s) return 0;
    if (c_streq(s, "1") || c_streq(s, "true")) {
        *out = 1;
        return 1;
    }
    if (c_streq(s, "0") || c_streq(s, "false")) {
        *out = 0;
        return 1;
    }
    return 0;
}

typedef struct {
    i128 x;
    i128 y;
    i128 tag;
} BalanceResult;

static int eq_balance(i128 x, i128 y, i128 t) {
    return (2 * x + 3 * y) == t;
}

static BalanceResult compute_balance(i128 x, i128 y, i128 t, int enforced) {
    BalanceResult r;
    int orig_ok = eq_balance(x, y, t);
    if (!enforced || orig_ok) {
        r.x = x;
        r.y = y;
        r.tag = 11;
        return r;
    }
    /* Exact unimodular Bezout-Hermite witness: 2*(-t) + 3*(t) == t. */
    r.x = -t;
    r.y = t;
    r.tag = 11;
    return r;
}

static int verify_balance(i128 x, i128 y, i128 t, int enforced, BalanceResult o) {
    if (o.tag != 11) return 0;
    int orig_ok = eq_balance(x, y, t);
    if (!enforced || orig_ok) {
        return (o.x == x) && (o.y == y);
    }
    return eq_balance(o.x, o.y, t);
}

static void print_result(BalanceResult r) {
    out_str(1, "OK x=");
    out_i128(1, r.x);
    out_str(1, " y=");
    out_i128(1, r.y);
    out_str(1, " tag=");
    out_i128(1, r.tag);
    out_str(1, "\n");
}

static int run_selftest(void) {
    i128 big = (i128)1000000000000000LL * (i128)1000000000000000LL; /* 10^30 */
    struct {
        i128 x, y, t;
        int enforced;
    } cases[6] = {
        {1, 1, 5, 1},
        {0, 0, 5, 1},
        {-4, 3, 1, 1},
        {0, 0, 5, 0},
        {0, 0, big, 1},
        {0, 0, -big, 1}
    };
    for (int i = 0; i < 6; i++) {
        BalanceResult r = compute_balance(
            cases[i].x, cases[i].y, cases[i].t, cases[i].enforced
        );
        if (!verify_balance(cases[i].x, cases[i].y, cases[i].t, cases[i].enforced, r)) {
            out_str(2, "FAIL selftest case\n");
            return 3;
        }
    }
    /* Negative checks: wrong tag, broken eq, broken disabled baseline, broken origOk baseline */
    BalanceResult bad_tag = {-5, 5, 12};
    if (verify_balance(0, 0, 5, 1, bad_tag)) return 3;
    BalanceResult bad_eq = {0, 0, 11};
    if (verify_balance(0, 0, 5, 1, bad_eq)) return 3;
    BalanceResult bad_dis = {-5, 5, 11};
    if (verify_balance(0, 0, 5, 0, bad_dis)) return 3;
    BalanceResult bad_orig = {-5, 5, 11};
    if (verify_balance(1, 1, 5, 1, bad_orig)) return 3;

    out_str(1, "OK selftest=6/6 neg=4/4\n");
    return 0;
}

i64 main_entry(i64 argc, char **argv) {
    if (argc < 2) {
        out_str(2, "ERR usage\n");
        return 2;
    }
    if (c_streq(argv[1], "--selftest")) {
        if (argc != 2) {
            out_str(2, "ERR usage\n");
            return 2;
        }
        return run_selftest();
    }
    if (c_streq(argv[1], "--balance")) {
        if (argc != 6) {
            out_str(2, "ERR usage\n");
            return 2;
        }
        i128 x, y, t;
        int enforced;
        if (!parse_i128(argv[2], &x) || !parse_i128(argv[3], &y) ||
            !parse_i128(argv[4], &t) || !parse_bool(argv[5], &enforced)) {
            out_str(2, "ERR bad_arg\n");
            return 2;
        }
        BalanceResult r = compute_balance(x, y, t, enforced);
        if (!verify_balance(x, y, t, enforced, r)) {
            out_str(2, "ERR contract_violation\n");
            return 3;
        }
        print_result(r);
        return 0;
    }
    if (c_streq(argv[1], "--verify")) {
        if (argc != 9) {
            out_str(2, "ERR usage\n");
            return 2;
        }
        i128 x, y, t, ox, oy, otag;
        int enforced;
        if (!parse_i128(argv[2], &x) || !parse_i128(argv[3], &y) ||
            !parse_i128(argv[4], &t) || !parse_bool(argv[5], &enforced) ||
            !parse_i128(argv[6], &ox) || !parse_i128(argv[7], &oy) ||
            !parse_i128(argv[8], &otag)) {
            out_str(2, "ERR bad_arg\n");
            return 2;
        }
        BalanceResult o = {ox, oy, otag};
        if (!verify_balance(x, y, t, enforced, o)) {
            out_str(2, "ERR contract_violation\n");
            return 3;
        }
        out_str(1, "OK verify\n");
        return 0;
    }
    out_str(2, "ERR unknown_mode\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile (
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call main_entry\n"
        "mov %rax, %rdi\n"
        "call gs_rt_exit\n"
    );
}
