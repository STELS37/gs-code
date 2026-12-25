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

static void exit_code(int c) {
    sys1(SYS_EXIT, c);
    for (;;) {}
}

/* Parse signed decimal integer into i128, rejecting overflow (max 38 digits). */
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
    u128 limit = ((u128)1 << 126) - 1; /* conservative safe bound */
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

/* Contract from integration/native-constructive-linear/verify-v17-evolution.mjs:
 * Precondition: s >= 2*lo + 1
 * route(s, lo, enforced):
 *   if !enforced: Err(0)
 *   else if s >= 0: Ok(a, b) with a >= lo, b >= lo, a + b == s, a != b
 *   else: Err(s)
 * caller(s, lo): case_get(route(s, lo, false), "Err", 99) == 0
 */
static int check_pre(i128 s, i128 lo) {
    i128 lim = ((i128)1 << 124);
    if (lo > lim || lo < -lim) return 0;
    return s >= (lo + lo + 1);
}

static int verify_ok_witness(i128 s, i128 lo, int enforced, i128 a, i128 b) {
    if (!check_pre(s, lo)) return 0;
    if (!enforced || s < 0) return 0;
    return (a >= lo) && (b >= lo) && (a + b == s) && (a != b);
}

static int verify_err_witness(i128 s, i128 lo, int enforced, i128 e) {
    if (!check_pre(s, lo)) return 0;
    if (!enforced) return e == 0;
    if (s < 0) return e == s;
    return 0;
}

static int run_selftest(void) {
    i128 p30 = 1;
    for (int i = 0; i < 30; i++) p30 *= 10;
    i128 big_s = p30 + 1;

    /* Positive cases from verify-v17-evolution.mjs */
    if (!verify_ok_witness(11, 5, 1, 5, 6)) return 1;
    if (!verify_err_witness(-5, -5, 1, -5)) return 2;
    if (!verify_ok_witness(big_s, 0, 1, 0, big_s)) return 3;
    if (!verify_err_witness(11, 5, 0, 0)) return 4;

    /* Negative fail-closed cases */
    if (verify_ok_witness(11, 5, 1, 4, 7)) return 5;      /* a < lo */
    if (verify_ok_witness(11, 5, 1, 7, 4)) return 6;      /* b < lo */
    if (verify_ok_witness(11, 5, 1, 5, 5)) return 7;      /* a + b != s and a == b */
    if (verify_ok_witness(10, 5, 1, 5, 5)) return 8;      /* precond violated (10 < 11) */
    if (verify_err_witness(-5, -5, 1, 0)) return 9;       /* wrong Err payload */
    if (verify_err_witness(11, 5, 0, 99)) return 10;      /* disabled guard != Err(0) */
    if (verify_ok_witness(11, 5, 0, 5, 6)) return 11;     /* Ok when !enforced */
    if (verify_err_witness(11, 5, 1, 11)) return 12;      /* Err when enforced && s >= 0 */

    print_str(1, "{\"ok\":true,\"selftest\":\"12/12\",\"contract\":\"choice_route_v17\"}\n");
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
    if (str_eq(argv[1], "--route") && argc == 5) {
        i128 s, lo;
        int enf;
        if (!parse_i128(argv[2], &s) || !parse_i128(argv[3], &lo) || !parse_bool(argv[4], &enf)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        if (!check_pre(s, lo)) {
            print_str(1, "{\"ok\":false,\"error\":\"precondition s>=2*lo+1 violated\"}\n");
            return 3;
        }
        if (!enf) {
            print_str(1, "{\"ok\":true,\"tag\":\"Err\",\"value\":0,\"caller\":0}\n");
            return 0;
        }
        if (s >= 0) {
            i128 a = lo;
            i128 b = s - lo;
            print_str(1, "{\"ok\":true,\"tag\":\"Ok\",\"a\":");
            print_i128(1, a);
            print_str(1, ",\"b\":");
            print_i128(1, b);
            print_str(1, ",\"caller\":0}\n");
            return 0;
        }
        print_str(1, "{\"ok\":true,\"tag\":\"Err\",\"value\":");
        print_i128(1, s);
        print_str(1, ",\"caller\":0}\n");
        return 0;
    }
    if (str_eq(argv[1], "--verify-ok") && argc == 7) {
        i128 s, lo, a, b;
        int enf;
        if (!parse_i128(argv[2], &s) || !parse_i128(argv[3], &lo) ||
            !parse_bool(argv[4], &enf) || !parse_i128(argv[5], &a) || !parse_i128(argv[6], &b)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        if (!verify_ok_witness(s, lo, enf, a, b)) {
            print_str(1, "{\"ok\":false,\"error\":\"invalid Ok witness\"}\n");
            return 3;
        }
        print_str(1, "{\"ok\":true,\"verified\":\"Ok\"}\n");
        return 0;
    }
    if (str_eq(argv[1], "--verify-err") && argc == 6) {
        i128 s, lo, e;
        int enf;
        if (!parse_i128(argv[2], &s) || !parse_i128(argv[3], &lo) ||
            !parse_bool(argv[4], &enf) || !parse_i128(argv[5], &e)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        if (!verify_err_witness(s, lo, enf, e)) {
            print_str(1, "{\"ok\":false,\"error\":\"invalid Err witness\"}\n");
            return 3;
        }
        print_str(1, "{\"ok\":true,\"verified\":\"Err\"}\n");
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
