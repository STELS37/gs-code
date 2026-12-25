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

/* Contract from integration/native-constructive-linear/verify-v13-evolution.mjs:
 * quote(fee:int, tier:int, amt:int, active:bool) -> record(fee:int, tier:int, tag:int):
 *   ensures result.tag == 89
 *   when !active: result == {fee: fee, tier: tier, tag: 89}
 *   when active (priority disjointification on overlapping inclusive boundaries):
 *     (amt <= 0 && result.fee == 0 && result.tier == 0)
 *     || (amt >= 0 && amt <= 100 && result.fee == 5 && result.tier == 1)
 *     || (amt >= 100 && result.fee == 15 && result.tier == 2)
 * caller(fee, tier, amt, active) -> field(quote(fee, tier, amt, active), "tag") == 89
 */
static void compute_quote(i128 fee, i128 tier, i128 amt, int active,
                          i128 *out_fee, i128 *out_tier, i128 *out_tag) {
    *out_tag = 89;
    if (!active) {
        *out_fee = fee;
        *out_tier = tier;
        return;
    }
    if (amt <= 0) {
        *out_fee = 0;
        *out_tier = 0;
    } else if (amt <= 100) {
        *out_fee = 5;
        *out_tier = 1;
    } else {
        *out_fee = 15;
        *out_tier = 2;
    }
}

static int verify_quote(i128 fee, i128 tier, i128 amt, int active,
                        i128 out_fee, i128 out_tier, i128 out_tag) {
    if (out_tag != 89) return 0;
    if (!active) {
        return out_fee == fee && out_tier == tier;
    }
    if (amt <= 0 && out_fee == 0 && out_tier == 0) return 1;
    if (amt >= 0 && amt <= 100 && out_fee == 5 && out_tier == 1) return 1;
    if (amt >= 100 && out_fee == 15 && out_tier == 2) return 1;
    return 0;
}

static int run_selftest(void) {
    i128 p30 = 1;
    for (int i = 0; i < 30; i++) p30 *= 10;

    /* Exact v13 positive cases */
    if (!verify_quote(1, 2, -10, 1, 0, 0, 89)) return 1;
    if (!verify_quote(1, 2, 0, 1, 0, 0, 89)) return 2;
    if (!verify_quote(1, 2, 0, 1, 5, 1, 89)) return 3;    /* inclusive boundary 0 */
    if (!verify_quote(1, 2, 50, 1, 5, 1, 89)) return 4;
    if (!verify_quote(1, 2, 100, 1, 5, 1, 89)) return 5;  /* inclusive boundary 100 */
    if (!verify_quote(1, 2, 100, 1, 15, 2, 89)) return 6; /* inclusive boundary 100 */
    if (!verify_quote(1, 2, p30, 1, 15, 2, 89)) return 7;
    if (!verify_quote(1, 2, 50, 0, 1, 2, 89)) return 8;

    /* Negative fail-closed */
    if (verify_quote(1, 2, -10, 1, 5, 1, 89)) return 9;
    if (verify_quote(1, 2, 50, 0, 5, 1, 89)) return 10;
    if (verify_quote(1, 2, 101, 1, 5, 1, 89)) return 11;
    if (verify_quote(1, 2, 50, 1, 5, 1, 88)) return 12;

    print_str(1, "{\"ok\":true,\"selftest\":\"12/12\",\"contract\":\"fee_tier_v13\"}\n");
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
    if (str_eq(argv[1], "--quote") && argc == 6) {
        i128 fee, tier, amt;
        int active;
        if (!parse_i128(argv[2], &fee) || !parse_i128(argv[3], &tier) ||
            !parse_i128(argv[4], &amt) || !parse_bool(argv[5], &active)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        i128 out_fee, out_tier, out_tag;
        compute_quote(fee, tier, amt, active, &out_fee, &out_tier, &out_tag);
        print_str(1, "{\"ok\":true,\"fee\":");
        print_i128(1, out_fee);
        print_str(1, ",\"tier\":");
        print_i128(1, out_tier);
        print_str(1, ",\"tag\":");
        print_i128(1, out_tag);
        print_str(1, ",\"caller\":89}\n");
        return 0;
    }
    if (str_eq(argv[1], "--verify") && argc == 9) {
        i128 fee, tier, amt, out_fee, out_tier, out_tag;
        int active;
        if (!parse_i128(argv[2], &fee) || !parse_i128(argv[3], &tier) ||
            !parse_i128(argv[4], &amt) || !parse_bool(argv[5], &active) ||
            !parse_i128(argv[6], &out_fee) || !parse_i128(argv[7], &out_tier) ||
            !parse_i128(argv[8], &out_tag)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        if (!verify_quote(fee, tier, amt, active, out_fee, out_tier, out_tag)) {
            print_str(1, "{\"ok\":false,\"error\":\"fee_tier contract violated\"}\n");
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
