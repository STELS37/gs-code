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
    u128 limit = ((u128)1 << 126) - 1;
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

/* Contract from integration/native-constructive-linear/verify-v14-evolution.mjs:
 * order3(a, b, c, enabled) -> record(x, y, z, tag=97):
 *   when !enabled: (x, y, z) == (a, b, c), tag == 97
 *   when enabled:  x <= y <= z AND (x, y, z) is one of the 6 permutations of (a, b, c), tag == 97
 * caller(a, b, c, enabled) -> 97
 */
static int is_perm3(i128 a, i128 b, i128 c, i128 x, i128 y, i128 z) {
    return (x == a && y == b && z == c) ||
           (x == a && y == c && z == b) ||
           (x == b && y == a && z == c) ||
           (x == b && y == c && z == a) ||
           (x == c && y == a && z == b) ||
           (x == c && y == b && z == a);
}

static void compute_order3(i128 a, i128 b, i128 c, int enabled, i128 *x, i128 *y, i128 *z) {
    if (!enabled) {
        *x = a; *y = b; *z = c;
        return;
    }
    /* Exact 3-comparator sorting network */
    i128 t;
    if (a > b) { t = a; a = b; b = t; }
    if (b > c) { t = b; b = c; c = t; }
    if (a > b) { t = a; a = b; b = t; }
    *x = a; *y = b; *z = c;
}

static int verify_order3(i128 a, i128 b, i128 c, int enabled, i128 x, i128 y, i128 z, i128 tag) {
    if (tag != 97) return 0;
    if (!enabled) {
        return x == a && y == b && z == c;
    }
    return (x <= y) && (y <= z) && is_perm3(a, b, c, x, y, z);
}

static int run_selftest(void) {
    i128 p30 = 1;
    for (int i = 0; i < 30; i++) p30 *= 10;

    i128 x, y, z;
    /* All 6 permutations of (1, 2, 3) */
    static const i128 perms[6][3] = {
        {1, 2, 3}, {1, 3, 2}, {2, 1, 3}, {2, 3, 1}, {3, 1, 2}, {3, 2, 1}
    };
    for (int i = 0; i < 6; i++) {
        compute_order3(perms[i][0], perms[i][1], perms[i][2], 1, &x, &y, &z);
        if (!verify_order3(perms[i][0], perms[i][1], perms[i][2], 1, x, y, z, 97)) return 1 + i;
    }
    /* Ties and BigInt 10^30 */
    compute_order3(5, 5, 1, 1, &x, &y, &z);
    if (!verify_order3(5, 5, 1, 1, x, y, z, 97)) return 7;
    compute_order3(p30, -p30, 0, 1, &x, &y, &z);
    if (!verify_order3(p30, -p30, 0, 1, x, y, z, 97)) return 8;
    /* Disabled guard preserves input order */
    compute_order3(9, 4, 7, 0, &x, &y, &z);
    if (!verify_order3(9, 4, 7, 0, x, y, z, 97)) return 9;

    /* Negative fail-closed */
    if (verify_order3(3, 1, 2, 1, 3, 1, 2, 97)) return 10;  /* unsorted */
    if (verify_order3(3, 1, 2, 1, 1, 2, 4, 97)) return 11;  /* non-permutation */
    if (verify_order3(3, 1, 2, 1, 1, 2, 3, 98)) return 12;  /* wrong tag */
    if (verify_order3(9, 4, 7, 0, 4, 7, 9, 97)) return 13;  /* sorted when disabled */

    print_str(1, "{\"ok\":true,\"selftest\":\"13/13\",\"contract\":\"order3_v14\"}\n");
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
    if (str_eq(argv[1], "--order3") && argc == 6) {
        i128 a, b, c, x, y, z;
        int en;
        if (!parse_i128(argv[2], &a) || !parse_i128(argv[3], &b) ||
            !parse_i128(argv[4], &c) || !parse_bool(argv[5], &en)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        compute_order3(a, b, c, en, &x, &y, &z);
        print_str(1, "{\"ok\":true,\"x\":");
        print_i128(1, x);
        print_str(1, ",\"y\":");
        print_i128(1, y);
        print_str(1, ",\"z\":");
        print_i128(1, z);
        print_str(1, ",\"tag\":97,\"caller\":97}\n");
        return 0;
    }
    if (str_eq(argv[1], "--verify") && argc == 10) {
        i128 a, b, c, x, y, z, tag;
        int en;
        if (!parse_i128(argv[2], &a) || !parse_i128(argv[3], &b) ||
            !parse_i128(argv[4], &c) || !parse_bool(argv[5], &en) ||
            !parse_i128(argv[6], &x) || !parse_i128(argv[7], &y) ||
            !parse_i128(argv[8], &z) || !parse_i128(argv[9], &tag)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        if (!verify_order3(a, b, c, en, x, y, z, tag)) {
            print_str(1, "{\"ok\":false,\"error\":\"order3 contract violated\"}\n");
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
