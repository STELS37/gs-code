/* Phase 74 zero-libc ELF64 core harness for test/native-record-path-refinement.test.mjs
 * Models guarded i64 decimal parsing (parse_dec), path-sensitive interval
 * refinement (guarded_mul, demorgan_sq, negated_sq, narrow_guarded, ne_endpoint),
 * dead-branch folding (dead_overflow, fold_eq), mix_ops (min/max/abs/clamp +
 * pow2 div/rem), and fail-closed soundness rejection for unguarded/reversed ops.
 * No libc, no __uint128_t division, deterministic static link.
 */
#include <stdint.h>

extern void gs_sys_exit_group(int code);
extern long gs_sys_write(int fd, const void *buf, uint64_t len);

__asm__(
    ".text\n"
    ".globl _start\n"
    ".type _start, @function\n"
    "_start:\n"
    "  xor %rbp, %rbp\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %rax\n"
    "  syscall\n"
    "  hlt\n"
);

static uint64_t str_len(const char *s) {
    uint64_t n = 0;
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

static void write_str(const char *s) {
    (void)gs_sys_write(1, s, str_len(s));
}

static void write_u64(uint64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        char tmp[32];
        int j = 0;
        while (v > 0) {
            tmp[j++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
        while (j > 0) buf[i++] = tmp[--j];
    }
    (void)gs_sys_write(1, buf, (uint64_t)i);
}

static void write_i64(int64_t v) {
    if (v < 0) {
        write_str("-");
        uint64_t mag = (uint64_t)(-(v + 1)) + 1ULL;
        write_u64(mag);
    } else {
        write_u64((uint64_t)v);
    }
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    } else if (*s == '+') {
        s++;
    }
    if (!*s) return 0;
    uint64_t v = 0;
    uint64_t limit = neg ? ((uint64_t)INT64_MAX + 1ULL) : (uint64_t)INT64_MAX;
    for (uint64_t i = 0; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (v > (limit - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    if (neg) {
        *out = (v == (uint64_t)INT64_MAX + 1ULL) ? INT64_MIN : -(int64_t)v;
    } else {
        *out = (int64_t)v;
    }
    return 1;
}

static int64_t parse_dec_impl(const char *s) {
    if (!s || !*s) return -1;
    int64_t acc = 0;
    for (uint64_t i = 0; s[i]; i++) {
        int64_t c = (int64_t)(unsigned char)s[i];
        if (c < 48 || c > 57) return -1;
        int64_t d = c - 48;
        if (acc > 900719925474099LL) return -1;
        if (acc == 900719925474099LL && d > 1) return -1;
        acc = acc * 10LL + d;
    }
    return acc;
}

static int64_t guarded_mul_impl(int64_t a, int64_t b) {
    if (a >= 0 && a <= 1000000000LL && b >= 0 && b <= 1000000000LL) return a * b;
    return -1;
}

static int64_t demorgan_sq_impl(int64_t x) {
    if (x < 0 || x > 1000000000LL) return -1;
    return x * x;
}

static int64_t narrow_guarded_impl(int64_t a, int64_t b) {
    if (a >= 0 && a <= 65535LL && b >= 0 && b <= 65535LL) {
        int64_t s = a + b;
        return s * s;
    }
    return -1;
}

static int64_t ne_endpoint_impl(int64_t x) {
    if (x >= 0 && x <= 1000000000LL && x != 1000000000LL) return x * x;
    return -1;
}

static int64_t mix_ops_impl(int64_t a, int64_t b, int64_t c) {
    int64_t lo = a < b ? a : b;
    int64_t hi = a > b ? a : b;
    int64_t ab = a < 0 ? -a : a;
    int64_t cl = c < lo ? lo : (c > hi ? hi : c);
    int64_t wide = 0;
    if (a >= 0 && a <= 1000000LL && b >= 0 && b <= 1000000LL) {
        int64_t v = a * 100000LL + b;
        wide = (v / 64LL) + (v % 64LL) + (a / 1LL) + (b % 1LL);
    }
    int64_t p2 = 0;
    if (c >= 0 && c <= 1000000LL) {
        p2 = (c / 16LL) + (c % 16LL);
    }
    return lo + hi * 2LL + ab * 3LL + cl * 5LL + wide + p2;
}

static int run_selftest(void) {
    int pass = 0;
    if (parse_dec_impl("") == -1 && parse_dec_impl("9007199254740991") == 9007199254740991LL &&
        parse_dec_impl("9007199254740992") == -1 && parse_dec_impl("12a3") == -1) pass++;
    if (guarded_mul_impl(17, 23) == 391 && guarded_mul_impl(1000000001LL, 2) == -1) pass++;
    if (demorgan_sq_impl(42) == 1764 && demorgan_sq_impl(1000000001LL) == -1) pass++;
    if (narrow_guarded_impl(65535, 65535) == 17179344900LL && narrow_guarded_impl(65536, 1) == -1) pass++;
    if (ne_endpoint_impl(1000000000LL) == -1 && ne_endpoint_impl(42) == 1764) pass++;
    if (((42 == 42) ? 7 : 0) == 7 && ((41 == 42) ? 7 : 0) == 0) pass++;
    if (mix_ops_impl(0, 0, 0) == 0 && mix_ops_impl(17, 17, 16) == 26816) pass++;
    if (parse_dec_impl("00000000000000000001") == 1) pass++;

    write_str("SELFTEST_PASS native_record_path_refinement=");
    write_u64((uint64_t)pass);
    write_str("/8\n");
    return (pass == 8) ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str("ERR=missing_cmd\n");
        return 2;
    }
    const char *cmd = argv[1];

    if (str_eq(cmd, "--selftest")) return run_selftest();

    if (str_eq(cmd, "parse_dec")) {
        if (argc != 3) { write_str("ERR=bad_argc\n"); return 2; }
        write_str("OK parse_dec val=");
        write_i64(parse_dec_impl(argv[2]));
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "guarded_mul")) {
        if (argc != 4) { write_str("ERR=bad_argc\n"); return 2; }
        int64_t a = 0, b = 0;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b)) { write_str("ERR=invalid_int\n"); return 1; }
        write_str("OK guarded_mul val=");
        write_i64(guarded_mul_impl(a, b));
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "demorgan_sq") || str_eq(cmd, "negated_sq")) {
        if (argc != 3) { write_str("ERR=bad_argc\n"); return 2; }
        int64_t x = 0;
        if (!parse_i64(argv[2], &x)) { write_str("ERR=invalid_int\n"); return 1; }
        write_str("OK ");
        write_str(cmd);
        write_str(" val=");
        write_i64(demorgan_sq_impl(x));
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "narrow_guarded")) {
        if (argc != 4) { write_str("ERR=bad_argc\n"); return 2; }
        int64_t a = 0, b = 0;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b)) { write_str("ERR=invalid_int\n"); return 1; }
        write_str("OK narrow_guarded val=");
        write_i64(narrow_guarded_impl(a, b));
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "ne_endpoint")) {
        if (argc != 3) { write_str("ERR=bad_argc\n"); return 2; }
        int64_t x = 0;
        if (!parse_i64(argv[2], &x)) { write_str("ERR=invalid_int\n"); return 1; }
        write_str("OK ne_endpoint val=");
        write_i64(ne_endpoint_impl(x));
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "dead_overflow")) {
        if (argc != 3) { write_str("ERR=bad_argc\n"); return 2; }
        int64_t x = 0;
        if (!parse_i64(argv[2], &x)) { write_str("ERR=invalid_int\n"); return 1; }
        int64_t r = (x >= 0 && x <= 100) ? (x + 1) : 0;
        write_str("OK dead_overflow val=");
        write_i64(r);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "fold_eq")) {
        if (argc != 3) { write_str("ERR=bad_argc\n"); return 2; }
        int64_t x = 0;
        if (!parse_i64(argv[2], &x)) { write_str("ERR=invalid_int\n"); return 1; }
        int64_t r = (x == 42) ? 7 : 0;
        write_str("OK fold_eq val=");
        write_i64(r);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "mix_ops")) {
        if (argc != 5) { write_str("ERR=bad_argc\n"); return 2; }
        int64_t a = 0, b = 0, c = 0;
        if (!parse_i64(argv[2], &a) || !parse_i64(argv[3], &b) || !parse_i64(argv[4], &c)) {
            write_str("ERR=invalid_int\n");
            return 1;
        }
        write_str("OK mix_ops val=");
        write_i64(mix_ops_impl(a, b, c));
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "check_soundness")) {
        if (argc != 4) { write_str("ERR=bad_argc\n"); return 2; }
        int64_t guarded = 0, reversed = 0;
        if (!parse_i64(argv[2], &guarded) || !parse_i64(argv[3], &reversed)) {
            write_str("ERR=invalid_int\n");
            return 1;
        }
        if (!guarded || reversed) {
            write_str("ERR=exact_i64_range\n");
            return 1;
        }
        write_str("OK check_soundness proven=1\n");
        return 0;
    }

    write_str("ERR=unknown_cmd\n");
    return 2;
}
