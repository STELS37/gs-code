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

/* Contract from integration/native-constructive-linear/verify-v15-evolution.mjs:
 * Precondition: lo <= hi
 * classify(x, lo, hi, enforced) -> choice(Low:int, Mid:int, High:int):
 *   when !enforced: Low(0)
 *   when enforced && x < lo:  Low(lo - x)
 *   when enforced && lo <= x <= hi: Mid(x - lo)
 *   when enforced && x > hi:  High(x - hi)
 * caller(x, lo, hi) -> case_get(classify(x, lo, hi, false), "Low", 99) == 0
 */
enum { TAG_LOW = 0, TAG_MID = 1, TAG_HIGH = 2 };

static const char *tag_name(int t) {
    if (t == TAG_LOW) return "Low";
    if (t == TAG_MID) return "Mid";
    return "High";
}

static int parse_tag(const char *s, int *out) {
    if (str_eq(s, "Low")) { *out = TAG_LOW; return 1; }
    if (str_eq(s, "Mid")) { *out = TAG_MID; return 1; }
    if (str_eq(s, "High")) { *out = TAG_HIGH; return 1; }
    return 0;
}

static void compute_classify(i128 x, i128 lo, i128 hi, int enforced, int *tag, i128 *val) {
    if (!enforced) {
        *tag = TAG_LOW;
        *val = 0;
        return;
    }
    if (x < lo) {
        *tag = TAG_LOW;
        *val = lo - x;
    } else if (x <= hi) {
        *tag = TAG_MID;
        *val = x - lo;
    } else {
        *tag = TAG_HIGH;
        *val = x - hi;
    }
}

static int verify_classify(i128 x, i128 lo, i128 hi, int enforced, int tag, i128 val) {
    if (lo > hi) return 0;
    int exp_tag = 0;
    i128 exp_val = 0;
    compute_classify(x, lo, hi, enforced, &exp_tag, &exp_val);
    return tag == exp_tag && val == exp_val;
}

static int run_selftest(void) {
    i128 p29 = 1, p30 = 1;
    for (int i = 0; i < 29; i++) p29 *= 10;
    p30 = p29 * 10;

    /* Exact v15 cases */
    if (!verify_classify(-5, 0, 10, 1, TAG_LOW, 5)) return 1;
    if (!verify_classify(4, 0, 10, 1, TAG_MID, 4)) return 2;
    if (!verify_classify(p30, 0, p29, 1, TAG_HIGH, p30 - p29)) return 3;
    if (!verify_classify(99, 0, 10, 0, TAG_LOW, 0)) return 4;
    /* Boundary endpoints: x == lo, x == hi, lo == hi */
    if (!verify_classify(0, 0, 10, 1, TAG_MID, 0)) return 5;
    if (!verify_classify(10, 0, 10, 1, TAG_MID, 10)) return 6;
    if (!verify_classify(7, 7, 7, 1, TAG_MID, 0)) return 7;

    /* Negative fail-closed */
    if (verify_classify(4, 10, 0, 1, TAG_MID, 0)) return 8;      /* lo > hi */
    if (verify_classify(-5, 0, 10, 1, TAG_MID, 5)) return 9;     /* wrong tag */
    if (verify_classify(4, 0, 10, 1, TAG_MID, 5)) return 10;     /* wrong payload */
    if (verify_classify(99, 0, 10, 0, TAG_HIGH, 89)) return 11;  /* disabled guard mismatch */

    print_str(1, "{\"ok\":true,\"selftest\":\"11/11\",\"contract\":\"classify3_v15\"}\n");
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
    if (str_eq(argv[1], "--classify") && argc == 6) {
        i128 x, lo, hi, val;
        int en, tag;
        if (!parse_i128(argv[2], &x) || !parse_i128(argv[3], &lo) ||
            !parse_i128(argv[4], &hi) || !parse_bool(argv[5], &en)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        if (lo > hi) {
            print_str(1, "{\"ok\":false,\"error\":\"precondition lo<=hi violated\"}\n");
            return 3;
        }
        compute_classify(x, lo, hi, en, &tag, &val);
        print_str(1, "{\"ok\":true,\"tag\":\"");
        print_str(1, tag_name(tag));
        print_str(1, "\",\"value\":");
        print_i128(1, val);
        print_str(1, ",\"caller\":0}\n");
        return 0;
    }
    if (str_eq(argv[1], "--verify") && argc == 8) {
        i128 x, lo, hi, val;
        int en, tag;
        if (!parse_i128(argv[2], &x) || !parse_i128(argv[3], &lo) ||
            !parse_i128(argv[4], &hi) || !parse_bool(argv[5], &en) ||
            !parse_tag(argv[6], &tag) || !parse_i128(argv[7], &val)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        if (!verify_classify(x, lo, hi, en, tag, val)) {
            print_str(1, "{\"ok\":false,\"error\":\"classify3 contract violated\"}\n");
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
