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

/* Custom freestanding unsigned 128-bit divmod by small divisor (no libgcc __udivti3). */
static u128 u128_divmod_small(u128 v, u64 d, u64 *rem_out) {
    u128 q = 0;
    u64 r = 0;
    for (int i = 127; i >= 0; i--) {
        r = (r << 1) | (u64)((v >> i) & 1);
        q <<= 1;
        if (r >= d) {
            r -= d;
            q |= 1;
        }
    }
    *rem_out = r;
    return q;
}

static i128 i128_div_exact_5(i128 v) {
    u64 rem = 0;
    if (v < 0) {
        u128 u = (u128)(-(v + 1)) + 1;
        u128 q = u128_divmod_small(u, 5, &rem);
        return -(i128)q;
    }
    u128 q = u128_divmod_small((u128)v, 5, &rem);
    return (i128)q;
}

static int i128_mod5_pos(i128 v) {
    u64 rem = 0;
    if (v < 0) {
        u128 u = (u128)(-(v + 1)) + 1;
        (void)u128_divmod_small(u, 5, &rem);
        if (rem == 0) return 0;
        return (int)(5 - rem);
    }
    (void)u128_divmod_small((u128)v, 5, &rem);
    return (int)rem;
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
        u = u128_divmod_small(u, 10, &rem);
        buf[pos++] = (char)('0' + rem);
    }
    char out[48];
    for (int i = 0; i < pos; i++) {
        out[i] = buf[pos - 1 - i];
    }
    gs_rt_write(fd, out, (u64)pos);
}

static int parse_i128(const char *s, i128 *out) {
    /* Safe bound: 2^120 - 1 so 2*x + 3*y + 5*z never overflows i128. */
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
    i128 z;
    i128 tag;
} Band3Result;

static int in_band(i128 x, i128 y, i128 z, i128 lo, i128 hi) {
    if (x < 0 || y < 0) return 0;
    i128 comb = 2 * x + 3 * y + 5 * z;
    return (comb >= lo) && (comb <= hi);
}

static Band3Result compute_band3(i128 x, i128 y, i128 z, i128 lo, i128 hi, int enforced) {
    Band3Result r;
    int orig_ok = in_band(x, y, z, lo, hi);
    if (!enforced || orig_ok) {
        r.x = x;
        r.y = y;
        r.z = z;
        r.tag = 37;
        return r;
    }
    /* Constructive witness hitting 2*rx + 3*ry + 5*rz == lo with rx >= 0, ry >= 0. */
    int rem = i128_mod5_pos(lo);
    i128 rx = 0, ry = 0;
    if (rem == 1) { rx = 0; ry = 2; }      /* 6 ≡ 1 (mod 5) */
    else if (rem == 2) { rx = 1; ry = 0; } /* 2 ≡ 2 (mod 5) */
    else if (rem == 3) { rx = 0; ry = 1; } /* 3 ≡ 3 (mod 5) */
    else if (rem == 4) { rx = 2; ry = 0; } /* 4 ≡ 4 (mod 5) */
    i128 rz = i128_div_exact_5(lo - (2 * rx + 3 * ry));
    r.x = rx;
    r.y = ry;
    r.z = rz;
    r.tag = 37;
    return r;
}

static int verify_band3(i128 x, i128 y, i128 z, i128 lo, i128 hi, int enforced, Band3Result o) {
    if (lo > hi) return 0;
    if (o.tag != 37) return 0;
    int orig_ok = in_band(x, y, z, lo, hi);
    if (!enforced || orig_ok) {
        return (o.x == x) && (o.y == y) && (o.z == z);
    }
    return in_band(o.x, o.y, o.z, lo, hi);
}

static void print_result(Band3Result r) {
    out_str(1, "OK x=");
    out_i128(1, r.x);
    out_str(1, " y=");
    out_i128(1, r.y);
    out_str(1, " z=");
    out_i128(1, r.z);
    out_str(1, " tag=");
    out_i128(1, r.tag);
    out_str(1, "\n");
}

static int run_selftest(void) {
    i128 big = (i128)1000000000000000LL * (i128)1000000000000000LL; /* 10^30 */
    struct {
        i128 x, y, z, lo, hi;
        int enforced;
    } cases[6] = {
        {0, 0, 0, 7, 10, 1},
        {1, 1, 1, 7, 10, 1},
        {0, 0, 0, -10, -5, 1},
        {0, 0, 0, big, big + 9, 1},
        {2, 3, 4, 7, 10, 0},
        {1, 1, 1, 10, 10, 1}
    };
    for (int i = 0; i < 6; i++) {
        Band3Result r = compute_band3(
            cases[i].x, cases[i].y, cases[i].z,
            cases[i].lo, cases[i].hi, cases[i].enforced
        );
        if (!verify_band3(cases[i].x, cases[i].y, cases[i].z, cases[i].lo, cases[i].hi, cases[i].enforced, r)) {
            out_str(2, "FAIL selftest case\n");
            return 3;
        }
    }
    /* Negative checks: wrong tag, negative x, bad precondition, broken baseline */
    Band3Result bad_tag = {1, 0, 1, 38};
    if (verify_band3(0, 0, 0, 7, 10, 1, bad_tag)) return 3;
    Band3Result bad_neg_x = {-1, 0, 2, 37};
    if (verify_band3(0, 0, 0, 7, 10, 1, bad_neg_x)) return 3;
    Band3Result bad_pre = {0, 0, 0, 37};
    if (verify_band3(0, 0, 0, 10, 7, 1, bad_pre)) return 3;
    Band3Result bad_base = {1, 2, 3, 37};
    if (verify_band3(2, 3, 4, 7, 10, 0, bad_base)) return 3;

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
    if (c_streq(argv[1], "--band3")) {
        if (argc != 8) {
            out_str(2, "ERR usage\n");
            return 2;
        }
        i128 x, y, z, lo, hi;
        int enforced;
        if (!parse_i128(argv[2], &x) || !parse_i128(argv[3], &y) ||
            !parse_i128(argv[4], &z) || !parse_i128(argv[5], &lo) ||
            !parse_i128(argv[6], &hi) || !parse_bool(argv[7], &enforced)) {
            out_str(2, "ERR bad_arg\n");
            return 2;
        }
        if (lo > hi) {
            out_str(2, "ERR precondition_lo_gt_hi\n");
            return 3;
        }
        Band3Result r = compute_band3(x, y, z, lo, hi, enforced);
        if (!verify_band3(x, y, z, lo, hi, enforced, r)) {
            out_str(2, "ERR contract_violation\n");
            return 3;
        }
        print_result(r);
        return 0;
    }
    if (c_streq(argv[1], "--verify")) {
        if (argc != 12) {
            out_str(2, "ERR usage\n");
            return 2;
        }
        i128 x, y, z, lo, hi, ox, oy, oz, otag;
        int enforced;
        if (!parse_i128(argv[2], &x) || !parse_i128(argv[3], &y) ||
            !parse_i128(argv[4], &z) || !parse_i128(argv[5], &lo) ||
            !parse_i128(argv[6], &hi) || !parse_bool(argv[7], &enforced) ||
            !parse_i128(argv[8], &ox) || !parse_i128(argv[9], &oy) ||
            !parse_i128(argv[10], &oz) || !parse_i128(argv[11], &otag)) {
            out_str(2, "ERR bad_arg\n");
            return 2;
        }
        Band3Result o = {ox, oy, oz, otag};
        if (!verify_band3(x, y, z, lo, hi, enforced, o)) {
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
