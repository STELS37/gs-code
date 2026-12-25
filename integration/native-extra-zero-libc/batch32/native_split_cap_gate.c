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
    /* Safe bound: 2^120 - 1 so a + b never overflows i128. */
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
    i128 a;
    i128 b;
    i128 tag;
} SplitCapResult;

static int in_split_cap(i128 a, i128 b, i128 cap) {
    return (a >= 0) && (b >= 0) && (a + b <= cap);
}

static SplitCapResult compute_split_cap(i128 x, i128 y, i128 cap, int enforced) {
    SplitCapResult r;
    int orig_ok = in_split_cap(x, y, cap);
    if (!enforced || orig_ok) {
        r.a = x;
        r.b = y;
        r.tag = 7;
        return r;
    }
    /* Minimal feasible witness for cap >= 0: (0, 0). */
    r.a = 0;
    r.b = 0;
    r.tag = 7;
    return r;
}

static int verify_split_cap(i128 x, i128 y, i128 cap, int enforced, SplitCapResult o) {
    if (cap < 0) return 0;
    if (o.tag != 7) return 0;
    int orig_ok = in_split_cap(x, y, cap);
    if (!enforced || orig_ok) {
        return (o.a == x) && (o.b == y);
    }
    return in_split_cap(o.a, o.b, cap);
}

static void print_result(SplitCapResult r) {
    out_str(1, "OK a=");
    out_i128(1, r.a);
    out_str(1, " b=");
    out_i128(1, r.b);
    out_str(1, " tag=");
    out_i128(1, r.tag);
    out_str(1, "\n");
}

static int run_selftest(void) {
    i128 big = (i128)1000000000000000LL * (i128)1000000000000000LL; /* 10^30 */
    struct {
        i128 x, y, cap;
        int enforced;
    } cases[5] = {
        {-2, 5, 6, 1},
        {3, 2, 6, 1},
        {8, 7, 6, 1},
        {8, 7, 6, 0},
        {big, big, big, 1}
    };
    for (int i = 0; i < 5; i++) {
        SplitCapResult r = compute_split_cap(
            cases[i].x, cases[i].y, cases[i].cap, cases[i].enforced
        );
        if (!verify_split_cap(cases[i].x, cases[i].y, cases[i].cap, cases[i].enforced, r)) {
            out_str(2, "FAIL selftest case\n");
            return 3;
        }
    }
    /* Negative checks: wrong tag, cap<0, negative a, sum>cap, broken baseline */
    SplitCapResult bad_tag = {0, 0, 8};
    if (verify_split_cap(-2, 5, 6, 1, bad_tag)) return 3;
    SplitCapResult bad_pre = {0, 0, 7};
    if (verify_split_cap(0, 0, -1, 1, bad_pre)) return 3;
    SplitCapResult bad_neg = {-1, 0, 7};
    if (verify_split_cap(-2, 5, 6, 1, bad_neg)) return 3;
    SplitCapResult bad_sum = {4, 3, 7};
    if (verify_split_cap(-2, 5, 6, 1, bad_sum)) return 3;
    SplitCapResult bad_base = {0, 0, 7};
    if (verify_split_cap(8, 7, 6, 0, bad_base)) return 3;

    out_str(1, "OK selftest=5/5 neg=5/5\n");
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
    if (c_streq(argv[1], "--split")) {
        if (argc != 6) {
            out_str(2, "ERR usage\n");
            return 2;
        }
        i128 x, y, cap;
        int enforced;
        if (!parse_i128(argv[2], &x) || !parse_i128(argv[3], &y) ||
            !parse_i128(argv[4], &cap) || !parse_bool(argv[5], &enforced)) {
            out_str(2, "ERR bad_arg\n");
            return 2;
        }
        if (cap < 0) {
            out_str(2, "ERR precondition_cap_lt_0\n");
            return 3;
        }
        SplitCapResult r = compute_split_cap(x, y, cap, enforced);
        if (!verify_split_cap(x, y, cap, enforced, r)) {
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
        i128 x, y, cap, oa, ob, otag;
        int enforced;
        if (!parse_i128(argv[2], &x) || !parse_i128(argv[3], &y) ||
            !parse_i128(argv[4], &cap) || !parse_bool(argv[5], &enforced) ||
            !parse_i128(argv[6], &oa) || !parse_i128(argv[7], &ob) ||
            !parse_i128(argv[8], &otag)) {
            out_str(2, "ERR bad_arg\n");
            return 2;
        }
        SplitCapResult o = {oa, ob, otag};
        if (!verify_split_cap(x, y, cap, enforced, o)) {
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
