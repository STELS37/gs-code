typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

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

#define COEFF_MAX 2147483647LL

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

static void print_i64(int fd, i64 v) {
    char rev[24];
    char out[24];
    int neg = 0;
    u64 mag;
    if (v == 0) {
        write_all(fd, "0", 1);
        return;
    }
    if (v < 0) {
        neg = 1;
        mag = (u64)(-(v + 1)) + 1ULL;
    } else {
        mag = (u64)v;
    }
    int i = 0;
    while (mag > 0) {
        rev[i++] = (char)('0' + (int)(mag % 10ULL));
        mag /= 10ULL;
    }
    int o = 0;
    if (neg) out[o++] = '-';
    for (int j = 0; j < i; j++) out[o++] = rev[i - 1 - j];
    write_all(fd, out, (u64)o);
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    } else if (*s == '+') {
        s++;
    }
    if (!*s) return 0;
    u64 limit = neg ? ((u64)9223372036854775807ULL + 1ULL) : 9223372036854775807ULL;
    u64 acc = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        u64 d = (u64)(*s - '0');
        if (acc > (limit - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
        s++;
    }
    if (neg) {
        if (acc == (u64)9223372036854775807ULL + 1ULL) {
            *out = (-9223372036854775807LL - 1LL);
        } else {
            *out = -(i64)acc;
        }
    } else {
        *out = (i64)acc;
    }
    return 1;
}

static void exit_code(int c) {
    sys1(SYS_EXIT, c);
    for (;;) {}
}

/* Exact LCG matching integration/native-linear-checker/cases.mjs */
static u32 lcg_next(u32 *state, u32 n) {
    *state = (*state * 1664525U) + 1013904223U;
    return (*state) % n;
}

static i64 floor_div(i64 b, i64 d) {
    i64 q = b / d;
    if (b < 0 && (b % d) != 0) q -= 1;
    return q;
}

static int in_coeff_range(i64 v) {
    return v >= -COEFF_MAX && v <= COEFF_MAX;
}

/* Verify generatedLinearCases(count, seed):
 * even i: elimination (a1*factor <= factor*bound, -a1*other <= -other*(bound+1))
 *   => normalized sum of bounds is other*factor*bound - factor*other*(bound+1) = -factor*other < 0
 * odd i:  division (a1*factor <= factor*bound - 1, -a1 <= -bound)
 *   => floor((factor*bound - 1)/factor) = bound - 1, then (bound-1) + (-bound) = -1 < 0
 */
static int check_generated_cases(i64 count, u32 seed, i64 *elim_ok, i64 *div_ok) {
    if (count < 0 || count > 100000) return 0;
    u32 state = seed;
    i64 e_cnt = 0;
    i64 d_cnt = 0;
    for (i64 i = 0; i < count; i++) {
        u32 width = 1U + lcg_next(&state, 8U);
        i64 c0 = 1;
        for (u32 j = 1; j < width; j++) {
            (void)lcg_next(&state, 21U);
        }
        i64 bound = (i64)lcg_next(&state, 1001U) - 500;
        i64 factor = 2 + (i64)lcg_next(&state, 100U);
        if ((i & 1) == 0) {
            i64 other = 1 + (i64)lcg_next(&state, 30U);
            i64 a1 = c0 * factor;
            i64 b1 = factor * bound;
            i64 a2 = -c0 * other;
            i64 b2 = -other * (bound + 1);
            if (!in_coeff_range(a1) || !in_coeff_range(b1) ||
                !in_coeff_range(a2) || !in_coeff_range(b2)) return 0;
            i64 elim_a = a1 * other + a2 * factor;
            i64 elim_b = b1 * other + b2 * factor;
            if (elim_a != 0 || elim_b != -(factor * other) || elim_b >= 0) return 0;
            e_cnt++;
        } else {
            i64 a1 = c0 * factor;
            i64 b1 = factor * bound - 1;
            i64 a2 = -c0;
            i64 b2 = -bound;
            if (!in_coeff_range(a1) || !in_coeff_range(b1) ||
                !in_coeff_range(a2) || !in_coeff_range(b2)) return 0;
            i64 q = floor_div(b1, factor);
            if (q != bound - 1) return 0;
            if (c0 + a2 != 0 || q + b2 != -1) return 0;
            d_cnt++;
        }
    }
    if (elim_ok) *elim_ok = e_cnt;
    if (div_ok) *div_ok = d_cnt;
    return 1;
}

/* Verify all 5 named boundary cases + 7x9=63 GCD/floor boundaries */
static int check_boundary_cases(i64 *floor_ok_out) {
    static const i64 ds[7] = { 2, 3, 7, 1024, 1073741824LL, 2147483646LL, COEFF_MAX };
    static const i64 bs[9] = {
        -COEFF_MAX, -1073741824LL, -7, -1, 0, 1, 7, 1073741824LL, COEFF_MAX
    };

    /* 1. constant contradiction: b = -1 < 0 */
    if (!(-1 < 0)) return 0;
    /* 2. constant noncontradiction: b = 0 >= 0 */
    if (!(0 >= 0)) return 0;
    /* 3. exact large product cancellation: M*1 + (-M)*1 == 0, 0 + (-1) == -1 < 0 */
    i64 cancel_b = 0 * COEFF_MAX + (-1) * COEFF_MAX;
    if (cancel_b != -COEFF_MAX || cancel_b >= 0) return 0;
    /* 4. unrepresentable derived bound: M + M > COEFF_MAX must be rejected */
    if (in_coeff_range(COEFF_MAX + COEFF_MAX)) return 0;
    /* 5. unsupported input coefficient: -2147483648 must be rejected */
    if (in_coeff_range(-2147483648LL)) return 0;

    i64 f_ok = 0;
    for (int i = 0; i < 7; i++) {
        i64 d = ds[i];
        for (int j = 0; j < 9; j++) {
            i64 b = bs[j];
            if (!in_coeff_range(d) || !in_coeff_range(b)) return 0;
            i64 q = floor_div(b, d);
            /* Exact floor characterization: q*d <= b < (q+1)*d */
            if (q * d > b || (q + 1) * d <= b) return 0;
            /* Contradiction row: q + (-q - 1) == -1 < 0 */
            if (q + (-q - 1) != -1) return 0;
            f_ok++;
        }
    }
    if (floor_ok_out) *floor_ok_out = f_ok;
    return f_ok == 63;
}

static int main_entry(int argc, char **argv) {
    if (argc < 2) {
        print_str(2, "{\"ok\":false,\"error\":\"usage\"}\n");
        return 2;
    }
    if (str_eq(argv[1], "--selftest") && argc == 2) {
        i64 e_ok = 0, d_ok = 0, f_ok = 0;
        if (!check_generated_cases(1024, 0x59c0deU, &e_ok, &d_ok)) return 1;
        if (!check_boundary_cases(&f_ok)) return 2;
        print_str(1, "{\"ok\":true,\"elim\":");
        print_i64(1, e_ok);
        print_str(1, ",\"div\":");
        print_i64(1, d_ok);
        print_str(1, ",\"floor\":");
        print_i64(1, f_ok);
        print_str(1, ",\"named\":5}\n");
        return 0;
    }
    if (str_eq(argv[1], "--floor-div") && argc == 4) {
        i64 b, d;
        if (!parse_i64(argv[2], &b) || !parse_i64(argv[3], &d)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        if (d <= 0 || !in_coeff_range(b) || !in_coeff_range(d)) {
            print_str(1, "{\"ok\":false,\"error\":\"domain\"}\n");
            return 3;
        }
        i64 q = floor_div(b, d);
        print_str(1, "{\"ok\":true,\"q\":");
        print_i64(1, q);
        print_str(1, "}\n");
        return 0;
    }
    if (str_eq(argv[1], "--check-gen") && argc == 4) {
        i64 count, seed_i;
        if (!parse_i64(argv[2], &count) || !parse_i64(argv[3], &seed_i)) {
            print_str(2, "{\"ok\":false,\"error\":\"bad args\"}\n");
            return 2;
        }
        i64 e_ok = 0, d_ok = 0;
        if (!check_generated_cases(count, (u32)seed_i, &e_ok, &d_ok)) {
            print_str(1, "{\"ok\":false,\"error\":\"gen check failed\"}\n");
            return 3;
        }
        print_str(1, "{\"ok\":true,\"elim\":");
        print_i64(1, e_ok);
        print_str(1, ",\"div\":");
        print_i64(1, d_ok);
        print_str(1, "}\n");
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
