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

/* Contract from integration/native-constructive-linear/verify-v10-evolution.mjs:
 * Precondition: amt >= 10
 * fee(net:int, f:int, tier:int, amt:int, enforced:bool) -> record(net:int, fee:int, tag:int):
 *   ensures result.tag == 53
 *   when !enforced: result == {net: net, fee: f, tag: 53}
 *   when enforced:
 *     ((tier == 1 || tier == 2) && result.fee == 1 && result.net == amt - 1)
 *     || (tier == 3 && result.fee == 5 && result.net == amt - 5)
 *     || (tier != 1 && tier != 2 && tier != 3 && result.fee == 10 && result.net == amt - 10)
 * caller(net, f, tier, amt, enforced) -> field(fee(net, f, tier, amt, enforced), "tag") == 53
 */
static int check_pre(i128 amt) {
    return amt >= 10;
}

static void compute_fee(i128 net, i128 f, i128 tier, i128 amt, int enforced,
                        i128 *out_net, i128 *out_fee, i128 *out_tag) {
    *out_tag = 53;
    if (!enforced) {
        *out_net = net;
        *out_fee = f;
        return;
    }
    i128 ef = (tier == 1 || tier == 2) ? 1 : ((tier == 3) ? 5 : 10);
    *out_fee = ef;
    *out_net = amt - ef;
}

static int verify_fee(i128 net, i128 f, i128 tier, i128 amt, int enforced,
                      i128 out_net, i128 out_fee, i128 out_tag) {
    if (!check_pre(amt)) return 0;
    if (out_tag != 53) return 0;
    if (!enforced) {
        return out_net == net && out_fee == f;
    }
    if (tier == 1 || tier == 2) return out_fee == 1 && out_net == (amt - 1);
    if (tier == 3) return out_fee == 5 && out_net == (amt - 5);
    return out_fee == 10 && out_net == (amt - 10);
}

static int run_selftest(void) {
    i128 p30 = 1;
    for (int i = 0; i < 30; i++) p30 *= 10;

    /* Exact v10 positive cases */
    if (!verify_fee(7, 8, 1, 50, 1, 49, 1, 53)) return 1;
    if (!verify_fee(7, 8, 2, 50, 1, 49, 1, 53)) return 2;
    if (!verify_fee(7, 8, 3, 50, 1, 45, 5, 53)) return 3;
    if (!verify_fee(7, 8, 9, p30, 1, p30 - 10, 10, 53)) return 4;
    if (!verify_fee(7, 8, 9, 50, 0, 7, 8, 53)) return 5;
    if (!verify_fee(7, 8, 0, 10, 1, 0, 10, 53)) return 6;
    if (!verify_fee(7, 8, -4, 10, 1, 0, 10, 53)) return 7;

    /* Negative fail-closed */
    if (verify_fee(7, 8, 1, 9, 1, 8, 1, 53)) return 8;      /* amt < 10 */
    if (verify_fee(7, 8, 1, 50, 1, 45, 5, 53)) return 9;    /* wrong tier fee */
    if (verify_fee(7, 8, 3, 50, 1, 40, 10, 53)) return 10;  /* wrong tier fee */
    if (verify_fee(7, 8, 9, 50, 0, 40, 10, 53)) return 11;  /* disabled guard modified */
    if (verify_fee(7, 8, 1, 50, 1, 49, 1, 52)) return 12;   /* wrong tag */

    print_str(1, "{\"ok\":true,\"selftest\":\"12/12\",\"contract\":\"tier_disjunction_v10\"}\n");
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
    if (str_eq(argv[1], "--fee") && argc == 7) {
        i128 net, f, tier, amt;
        int enforced;
        if (!parse_i128(argv[2], &net) || !parse_i128(argv[3], &f) ||
            !parse_i128(argv[4], &tier) || !parse_i128(argv[5], &amt) ||
            !parse_bool(argv[6], &enforced)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        if (!check_pre(amt)) {
            print_str(1, "{\"ok\":false,\"error\":\"precondition amt>=10 violated\"}\n");
            return 3;
        }
        i128 out_net, out_fee, out_tag;
        compute_fee(net, f, tier, amt, enforced, &out_net, &out_fee, &out_tag);
        print_str(1, "{\"ok\":true,\"net\":");
        print_i128(1, out_net);
        print_str(1, ",\"fee\":");
        print_i128(1, out_fee);
        print_str(1, ",\"tag\":");
        print_i128(1, out_tag);
        print_str(1, ",\"caller\":53}\n");
        return 0;
    }
    if (str_eq(argv[1], "--verify") && argc == 10) {
        i128 net, f, tier, amt, out_net, out_fee, out_tag;
        int enforced;
        if (!parse_i128(argv[2], &net) || !parse_i128(argv[3], &f) ||
            !parse_i128(argv[4], &tier) || !parse_i128(argv[5], &amt) ||
            !parse_bool(argv[6], &enforced) || !parse_i128(argv[7], &out_net) ||
            !parse_i128(argv[8], &out_fee) || !parse_i128(argv[9], &out_tag)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        if (!verify_fee(net, f, tier, amt, enforced, out_net, out_fee, out_tag)) {
            print_str(1, "{\"ok\":false,\"error\":\"tier_disjunction contract violated\"}\n");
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
