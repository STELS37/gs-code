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
    /* Safe bound: 2^119 - 1 so 11*s - 5*t and 4*rx + 6*ry + 11*rz never overflow i128. */
    const u128 limit = (((u128)1) << 119) - 1;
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
} Dioph2Result;

static int eq_system(i128 x, i128 y, i128 z, i128 s, i128 t) {
    return (2 * x + 3 * y + 5 * z == s) && (4 * x + 6 * y + 11 * z == t);
}

static Dioph2Result compute_dioph2(i128 x, i128 y, i128 z, i128 s, i128 t, int enforced) {
    Dioph2Result r;
    int orig_ok = eq_system(x, y, z, s, t);
    if (!enforced || orig_ok) {
        r.x = x;
        r.y = y;
        r.z = z;
        r.tag = 41;
        return r;
    }
    /* Closed-form exact integer witness for 2x+3y+5z=s, 4x+6y+11z=t */
    i128 rz = t - 2 * s;
    i128 rhs = s - 5 * rz;
    r.x = -rhs;
    r.y = rhs;
    r.z = rz;
    r.tag = 41;
    return r;
}

static int verify_dioph2(i128 x, i128 y, i128 z, i128 s, i128 t, int enforced, Dioph2Result o) {
    if (o.tag != 41) return 0;
    int orig_ok = eq_system(x, y, z, s, t);
    if (!enforced || orig_ok) {
        return (o.x == x) && (o.y == y) && (o.z == z);
    }
    return eq_system(o.x, o.y, o.z, s, t);
}

static void print_result(Dioph2Result r) {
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
    i128 big = (i128)10000000000LL * (i128)10000000000LL; /* 10^20 */
    struct {
        i128 x, y, z, s, t;
        int enforced;
    } cases[5] = {
        {0, 0, 0, 0, 0, 1},
        {0, 0, 0, 10, 17, 1},
        {1, 1, 1, 10, 17, 1},
        {0, 0, 0, -big, big, 1},
        {2, 3, 4, 10, 17, 0}
    };
    for (int i = 0; i < 5; i++) {
        Dioph2Result r = compute_dioph2(
            cases[i].x, cases[i].y, cases[i].z,
            cases[i].s, cases[i].t, cases[i].enforced
        );
        if (!verify_dioph2(cases[i].x, cases[i].y, cases[i].z, cases[i].s, cases[i].t, cases[i].enforced, r)) {
            out_str(2, "FAIL selftest case\n");
            return 3;
        }
    }
    /* Negative checks: wrong tag, broken eq, broken baseline preservation */
    Dioph2Result bad_tag = {0, 0, 0, 42};
    if (verify_dioph2(0, 0, 0, 0, 0, 1, bad_tag)) return 3;
    Dioph2Result bad_eq = {1, 0, 0, 41};
    if (verify_dioph2(0, 0, 0, 10, 17, 1, bad_eq)) return 3;
    Dioph2Result bad_base = {1, 2, 3, 41};
    if (verify_dioph2(2, 3, 4, 10, 17, 0, bad_base)) return 3;

    out_str(1, "OK selftest=5/5 neg=3/3\n");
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
    if (c_streq(argv[1], "--dioph2")) {
        if (argc != 8) {
            out_str(2, "ERR usage\n");
            return 2;
        }
        i128 x, y, z, s, t;
        int enforced;
        if (!parse_i128(argv[2], &x) || !parse_i128(argv[3], &y) ||
            !parse_i128(argv[4], &z) || !parse_i128(argv[5], &s) ||
            !parse_i128(argv[6], &t) || !parse_bool(argv[7], &enforced)) {
            out_str(2, "ERR bad_arg\n");
            return 2;
        }
        Dioph2Result r = compute_dioph2(x, y, z, s, t, enforced);
        if (!verify_dioph2(x, y, z, s, t, enforced, r)) {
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
        i128 x, y, z, s, t, ox, oy, oz, otag;
        int enforced;
        if (!parse_i128(argv[2], &x) || !parse_i128(argv[3], &y) ||
            !parse_i128(argv[4], &z) || !parse_i128(argv[5], &s) ||
            !parse_i128(argv[6], &t) || !parse_bool(argv[7], &enforced) ||
            !parse_i128(argv[8], &ox) || !parse_i128(argv[9], &oy) ||
            !parse_i128(argv[10], &oz) || !parse_i128(argv[11], &otag)) {
            out_str(2, "ERR bad_arg\n");
            return 2;
        }
        Dioph2Result o = {ox, oy, oz, otag};
        if (!verify_dioph2(x, y, z, s, t, enforced, o)) {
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
