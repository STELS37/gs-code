typedef unsigned long u64;
typedef long i64;
typedef __int128 i128;
typedef unsigned __int128 u128;

static inline i64 sys1(i64 n, i64 a1) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}

static inline i64 sys3(i64 n, i64 a1, i64 a2, i64 a3) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}

#define SYS_WRITE 1
#define SYS_EXIT  60

static u64 str_len(const char *s) {
    u64 n = 0;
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

static void write_all(int fd, const char *buf, u64 len) {
    u64 off = 0;
    while (off < len) {
        i64 w = sys3(SYS_WRITE, fd, (i64)(buf + off), (i64)(len - off));
        if (w <= 0) break;
        off += (u64)w;
    }
}

static void print_str(int fd, const char *s) {
    write_all(fd, s, str_len(s));
}

static u128 u128_divmod10(u128 n, u128 *rem_out) {
    u128 q = 0;
    u128 r = 0;
    for (int i = 127; i >= 0; i--) {
        r = (r << 1) | ((n >> i) & 1);
        if (r >= 10) {
            r -= 10;
            q |= ((u128)1 << i);
        }
    }
    if (rem_out) *rem_out = r;
    return q;
}

static void print_i128(int fd, i128 v) {
    char rev[48];
    char out[48];
    int neg = 0;
    u128 mag;
    if (v == 0) {
        write_all(fd, "0", 1);
        return;
    }
    if (v < 0) {
        neg = 1;
        mag = (u128)(-(v + 1)) + 1;
    } else {
        mag = (u128)v;
    }
    int i = 0;
    while (mag > 0) {
        u128 rem = 0;
        mag = u128_divmod10(mag, &rem);
        rev[i++] = (char)('0' + (int)rem);
    }
    int o = 0;
    if (neg) out[o++] = '-';
    for (int j = 0; j < i; j++) out[o++] = rev[i - 1 - j];
    write_all(fd, out, (u64)o);
}

static int parse_i128(const char *s, i128 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    } else if (*s == '+') {
        s++;
    }
    if (!*s) return 0;
    u128 limit = ((u128)1 << 122) - 1;
    u128 acc = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        u128 d = (u128)(*s - '0');
        u128 max_acc = u128_divmod10(limit - d, 0);
        if (acc > max_acc) return 0;
        acc = acc * 10 + d;
        s++;
    }
    *out = neg ? -(i128)acc : (i128)acc;
    return 1;
}

static int parse_bool(const char *s, int *out) {
    if (str_eq(s, "true") || str_eq(s, "1")) {
        *out = 1;
        return 1;
    }
    if (str_eq(s, "false") || str_eq(s, "0")) {
        *out = 0;
        return 1;
    }
    return 0;
}

static void exit_code(int c) {
    sys1(SYS_EXIT, c);
    for (;;) {}
}

/* Contract from integration/native-constructive-linear/verify-v8-evolution.mjs:
 * Precondition: a >= 0 && b >= 0
 * alloc(x, y, a, b, enforced) -> record(x:int, y:int, tag:int):
 *   ensures result.tag == 43
 *   goal: 2*result.x + 2*result.y <= 4*a + 6*b + 3 && result.x >= a && result.y >= b
 *   origOk = (2*x + 2*y <= 4*a + 6*b + 3 && x >= a && y >= b)
 *   when !enforced || origOk: result == {x: x, y: y, tag: 43}
 *   when enforced && !origOk: result satisfies goal (canonical repair witness: {a, b, 43})
 * caller(...) -> field(alloc(...), "tag") == 43
 */
static int check_pre(i128 a, i128 b) {
    return (a >= 0) && (b >= 0);
}

static int satisfies_goal(i128 rx, i128 ry, i128 a, i128 b) {
    if (rx < a || ry < b) return 0;
    return (2 * rx + 2 * ry) <= (4 * a + 6 * b + 3);
}

static void compute_alloc(i128 x, i128 y, i128 a, i128 b, int enforced,
                          i128 *out_x, i128 *out_y, i128 *out_tag) {
    *out_tag = 43;
    if (!enforced || satisfies_goal(x, y, a, b)) {
        *out_x = x;
        *out_y = y;
    } else {
        *out_x = a;
        *out_y = b;
    }
}

static int verify_alloc(i128 x, i128 y, i128 a, i128 b, int enforced,
                        i128 out_x, i128 out_y, i128 out_tag) {
    if (!check_pre(a, b)) return 0;
    if (out_tag != 43) return 0;
    if (!enforced || satisfies_goal(x, y, a, b)) {
        return out_x == x && out_y == y;
    }
    return satisfies_goal(out_x, out_y, a, b);
}

static int run_selftest(void) {
    i128 p30 = 1;
    for (int i = 0; i < 30; i++) p30 *= 10;
    i128 p29 = p30 / 10;

    /* Exact v8 positive cases */
    if (!verify_alloc(0, 0, 0, 0, 1, 0, 0, 43)) return 1;
    if (!verify_alloc(0, 0, 7, 11, 1, 7, 11, 43)) return 2;
    if (!verify_alloc(7, 11, 7, 11, 1, 7, 11, 43)) return 3;
    if (!verify_alloc(0, 0, p30, p29, 1, p30, p29, 43)) return 4;
    if (!verify_alloc(1, 2, 7, 11, 0, 1, 2, 43)) return 5;
    if (!verify_alloc(-1, 0, 0, 0, 1, 1, 0, 43)) return 6; /* !origOk, 2*1+0 <= 3 */

    /* Negative fail-closed */
    if (verify_alloc(0, 0, -1, 0, 1, 0, 0, 43)) return 7;     /* a < 0 */
    if (verify_alloc(0, 0, 0, -1, 1, 0, 0, 43)) return 8;     /* b < 0 */
    if (verify_alloc(0, 0, 7, 11, 1, 6, 11, 43)) return 9;    /* out_x < a */
    if (verify_alloc(0, 0, 0, 0, 1, 2, 0, 43)) return 10;     /* 2*2+0 = 4 > 3 */
    if (verify_alloc(1, 2, 7, 11, 0, 7, 11, 43)) return 11;   /* disabled guard modified */
    if (verify_alloc(7, 11, 7, 11, 1, 8, 11, 43)) return 12;  /* origOk not preserved */
    if (verify_alloc(0, 0, 0, 0, 1, 0, 0, 42)) return 13;     /* wrong tag */

    print_str(1, "{\"ok\":true,\"selftest\":\"13/13\",\"contract\":\"affine_div_v8\"}\n");
    return 0;
}

static int main_entry(int argc, char **argv) {
    if (argc < 2) {
        print_str(2, "{\"ok\":false,\"error\":\"usage\"}\n");
        return 2;
    }
    if (str_eq(argv[1], "--selftest") && argc == 2) {
        return run_selftest();
    }
    if (str_eq(argv[1], "--alloc") && argc == 7) {
        i128 x, y, a, b;
        int enforced;
        if (!parse_i128(argv[2], &x) || !parse_i128(argv[3], &y) ||
            !parse_i128(argv[4], &a) || !parse_i128(argv[5], &b) ||
            !parse_bool(argv[6], &enforced)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        if (!check_pre(a, b)) {
            print_str(1, "{\"ok\":false,\"error\":\"precondition a>=0 && b>=0 violated\"}\n");
            return 3;
        }
        i128 out_x, out_y, out_tag;
        compute_alloc(x, y, a, b, enforced, &out_x, &out_y, &out_tag);
        print_str(1, "{\"ok\":true,\"x\":");
        print_i128(1, out_x);
        print_str(1, ",\"y\":");
        print_i128(1, out_y);
        print_str(1, ",\"tag\":");
        print_i128(1, out_tag);
        print_str(1, ",\"caller\":43}\n");
        return 0;
    }
    if (str_eq(argv[1], "--verify") && argc == 10) {
        i128 x, y, a, b, out_x, out_y, out_tag;
        int enforced;
        if (!parse_i128(argv[2], &x) || !parse_i128(argv[3], &y) ||
            !parse_i128(argv[4], &a) || !parse_i128(argv[5], &b) ||
            !parse_bool(argv[6], &enforced) || !parse_i128(argv[7], &out_x) ||
            !parse_i128(argv[8], &out_y) || !parse_i128(argv[9], &out_tag)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        if (!verify_alloc(x, y, a, b, enforced, out_x, out_y, out_tag)) {
            print_str(1, "{\"ok\":false,\"error\":\"affine_div contract violated\"}\n");
            return 3;
        }
        print_str(1, "{\"ok\":true,\"verified\":true}\n");
        return 0;
    }
    print_str(2, "{\"ok\":false,\"error\":\"unknown flag\"}\n");
    return 2;
}

void _start_c(i64 *sp) {
    int argc = (int)sp[0];
    char **argv = (char **)(sp + 1);
    exit_code(main_entry(argc, argv));
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov %rsp, %rdi\n"
    "  and $-16, %rsp\n"
    "  call _start_c\n"
);
