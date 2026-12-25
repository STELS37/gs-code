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

/* Contract from integration/native-constructive-linear/verify-v16-evolution.mjs:
 * Precondition: s >= 2*lo + 1
 * split_distinct(s, lo, enforced) -> record(a:int, b:int):
 *   when !enforced: a == 0 && b == 0
 *   when enforced:  a >= lo && b >= lo && a + b == s && a != b
 * caller(s, lo) -> field(split_distinct(s, lo, false), "a") == 0
 */
static int check_pre(i128 s, i128 lo) {
    i128 lim = ((i128)1 << 124);
    if (lo > lim || lo < -lim) return 0;
    return s >= (lo + lo + 1);
}

static int verify_split(i128 s, i128 lo, int enforced, i128 a, i128 b) {
    if (!check_pre(s, lo)) return 0;
    if (!enforced) return a == 0 && b == 0;
    return (a >= lo) && (b >= lo) && (a + b == s) && (a != b);
}

static int run_selftest(void) {
    i128 p30 = 1;
    for (int i = 0; i < 30; i++) p30 *= 10;
    i128 big_s = p30 + 1;

    /* Exact v16 cases */
    if (!verify_split(11, 5, 1, 5, 6)) return 1;
    if (!verify_split(-9, -5, 1, -5, -4)) return 2;
    if (!verify_split(big_s, 0, 1, 0, big_s)) return 3;
    if (!verify_split(11, 5, 0, 0, 0)) return 4;

    /* Negative fail-closed */
    if (verify_split(10, 5, 1, 5, 5)) return 5;      /* precond violated */
    if (verify_split(11, 5, 1, 4, 7)) return 6;      /* a < lo */
    if (verify_split(11, 5, 1, 7, 4)) return 7;      /* b < lo */
    if (verify_split(11, 5, 1, 5, 5)) return 8;      /* sum != s / a == b */
    if (verify_split(11, 5, 0, 5, 6)) return 9;      /* disabled guard != {0,0} */
    if (verify_split(12, 6, 1, 6, 6)) return 10;     /* a == b */

    print_str(1, "{\"ok\":true,\"selftest\":\"10/10\",\"contract\":\"split_distinct_v16\"}\n");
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
    if (str_eq(argv[1], "--split") && argc == 5) {
        i128 s, lo;
        int en;
        if (!parse_i128(argv[2], &s) || !parse_i128(argv[3], &lo) || !parse_bool(argv[4], &en)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        if (!check_pre(s, lo)) {
            print_str(1, "{\"ok\":false,\"error\":\"precondition s>=2*lo+1 violated\"}\n");
            return 3;
        }
        i128 a = en ? lo : 0;
        i128 b = en ? (s - lo) : 0;
        print_str(1, "{\"ok\":true,\"a\":");
        print_i128(1, a);
        print_str(1, ",\"b\":");
        print_i128(1, b);
        print_str(1, ",\"caller\":0}\n");
        return 0;
    }
    if (str_eq(argv[1], "--verify") && argc == 7) {
        i128 s, lo, a, b;
        int en;
        if (!parse_i128(argv[2], &s) || !parse_i128(argv[3], &lo) ||
            !parse_bool(argv[4], &en) || !parse_i128(argv[5], &a) || !parse_i128(argv[6], &b)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        if (!verify_split(s, lo, en, a, b)) {
            print_str(1, "{\"ok\":false,\"error\":\"split_distinct contract violated\"}\n");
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
