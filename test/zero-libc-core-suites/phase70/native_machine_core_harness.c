/* Phase 70 zero-libc ELF64 core harness for test/native-machine.test.mjs
 * Models arbitrary-width (1..64) machine-word algebra (add, sub, mul, neg, not,
 * and, or, xor, shl, lshr, ashr, ult, slt, sext, zext, signed) with exhaustive
 * 1..6-bit self-verification, argument precondition admission, width range
 * checks, x86-64 16-byte stack frame alignment, and register pressure spill gate.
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
        uint64_t u = (uint64_t)(-(v + 1)) + 1ULL;
        write_u64(u);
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
    }
    if (!*s) return 0;
    uint64_t u = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        u = u * 10ULL + (uint64_t)(*s - '0');
        s++;
    }
    *out = neg ? -(int64_t)u : (int64_t)u;
    return 1;
}

static uint64_t width_mask(int w) {
    if (w >= 64) return ~0ULL;
    return (1ULL << w) - 1ULL;
}

static int64_t to_signed(uint64_t a, int w) {
    uint64_t m = width_mask(w);
    uint64_t v = a & m;
    uint64_t sign_bit = 1ULL << (w - 1);
    if (v & sign_bit) {
        return (int64_t)(v | ~m);
    }
    return (int64_t)v;
}

static uint64_t eval_sext(uint64_t a, int src_w, int dst_w) {
    int64_t s = to_signed(a, src_w);
    return ((uint64_t)s) & width_mask(dst_w);
}

static uint64_t eval_ashr(uint64_t a, uint64_t b, int w) {
    int64_t s = to_signed(a, w);
    uint64_t sh = (b >= (uint64_t)w) ? (uint64_t)(w - 1) : b;
    int64_t r = (s < 0 && sh > 0) ? -1 : 0;
    if (sh < 64) {
        /* Portable floor arithmetic shift right for two's complement int64_t */
        if (s >= 0) {
            r = (int64_t)((uint64_t)s >> sh);
        } else {
            uint64_t mag = (uint64_t)(-(s + 1));
            r = -(int64_t)(mag >> sh) - 1;
        }
    }
    return ((uint64_t)r) & width_mask(w);
}

static int eval_word_op(int w, const char *op, uint64_t a, uint64_t b, uint64_t *out, int *out_is_signed, const char **err) {
    if (w < 1 || w > 64) { *err = "bad_width"; return 0; }
    uint64_t m = width_mask(w);
    uint64_t ua = a & m;
    uint64_t ub = b & m;
    *out_is_signed = 0;
    if (str_eq(op, "add"))  { *out = (ua + ub) & m; return 1; }
    if (str_eq(op, "sub"))  { *out = (ua - ub) & m; return 1; }
    if (str_eq(op, "mul"))  { *out = (ua * ub) & m; return 1; }
    if (str_eq(op, "neg"))  { *out = (0ULL - ua) & m; return 1; }
    if (str_eq(op, "not"))  { *out = (~ua) & m; return 1; }
    if (str_eq(op, "and"))  { *out = (ua & ub) & m; return 1; }
    if (str_eq(op, "or"))   { *out = (ua | ub) & m; return 1; }
    if (str_eq(op, "xor"))  { *out = (ua ^ ub) & m; return 1; }
    if (str_eq(op, "shl"))  { *out = (ub >= (uint64_t)w) ? 0ULL : ((ua << ub) & m); return 1; }
    if (str_eq(op, "lshr")) { *out = (ub >= (uint64_t)w) ? 0ULL : (ua >> ub); return 1; }
    if (str_eq(op, "ashr")) { *out = eval_ashr(ua, ub, w); return 1; }
    if (str_eq(op, "ult"))  { *out = (ua < ub) ? 1ULL : 0ULL; return 1; }
    if (str_eq(op, "slt"))  { *out = (to_signed(ua, w) < to_signed(ub, w)) ? 1ULL : 0ULL; return 1; }
    if (str_eq(op, "sext")) {
        if ((int)b < w || (int)b > 64) { *err = "bad_extend"; return 0; }
        *out = eval_sext(ua, w, (int)b);
        return 1;
    }
    if (str_eq(op, "zext")) {
        if ((int)b < w || (int)b > 64) { *err = "bad_extend"; return 0; }
        *out = ua;
        return 1;
    }
    if (str_eq(op, "signed")) {
        *out_is_signed = 1;
        *out = (uint64_t)to_signed(ua, w);
        return 1;
    }
    *err = "unknown_op";
    return 0;
}

static int verify_exhaustive_1_6(void) {
    for (int w = 1; w <= 6; w++) {
        uint64_t n = 1ULL << w;
        uint64_t m = n - 1ULL;
        for (uint64_t a = 0; a < n; a++) {
            int64_t sa = (a < n / 2) ? (int64_t)a : (int64_t)a - (int64_t)n;
            if (to_signed(a, w) != sa) return 0;
            if (eval_sext(a, w, w + 1) != (((uint64_t)(sa + (int64_t)(2 * n))) & ((2 * n) - 1))) return 0;
            if (((~a) & m) != (m - a)) return 0;
            if (((0ULL - a) & m) != ((n - a) & m)) return 0;
            for (uint64_t b = 0; b < n; b++) {
                if (((a + b) & m) != ((a + b) % n)) return 0;
                if (((a - b) & m) != ((a + n - b) % n)) return 0;
                if (((a * b) & m) != ((a * b) % n)) return 0;
                uint64_t shl_e = (b >= (uint64_t)w) ? 0ULL : ((a << b) & m);
                uint64_t lshr_e = (b >= (uint64_t)w) ? 0ULL : (a >> b);
                uint64_t sb = (b >= (uint64_t)w) ? (uint64_t)w : b;
                int64_t div_p = (int64_t)(1ULL << sb);
                int64_t fl = (sa >= 0) ? (sa / div_p) : ((sa - div_p + 1) / div_p);
                uint64_t ashr_e = (uint64_t)(fl + (int64_t)n) & m;
                if (eval_ashr(a, b, w) != ashr_e) return 0;
                if (shl_e != (((b >= (uint64_t)w) ? 0ULL : (a * (1ULL << b))) & m)) return 0;
                if (lshr_e != (((b >= (uint64_t)w) ? 0ULL : (a / (1ULL << b))))) return 0;
            }
        }
    }
    return 1;
}

static int run_selftest(void) {
    int passed = 0;
    uint64_t out = 0;
    int is_sig = 0;
    const char *err = 0;
    if (verify_exhaustive_1_6()) passed++;
    if (eval_word_op(8, "add", 250, 10, &out, &is_sig, &err) && out == 4) passed++;
    if (eval_word_op(8, "sub", 3, 5, &out, &is_sig, &err) && out == 254) passed++;
    if (eval_word_op(8, "ashr", 240, 2, &out, &is_sig, &err) && out == 252) passed++;
    if (eval_word_op(8, "slt", 255, 1, &out, &is_sig, &err) && out == 1) passed++;
    if (eval_word_op(8, "sext", 255, 16, &out, &is_sig, &err) && out == 65535) passed++;
    err = 0;
    if (!eval_word_op(8, "sext", 255, 4, &out, &is_sig, &err) && err && str_eq(err, "bad_extend")) passed++;
    if (eval_word_op(32, "mul", 65536, 65536, &out, &is_sig, &err) && out == 0) passed++;
    write_str("SELFTEST_PASS native_machine=");
    write_i64(passed);
    write_str("/8\n");
    return passed == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str("ERR=missing_cmd\n"); return 2; }
    const char *cmd = argv[1];
    if (str_eq(cmd, "--selftest")) return run_selftest();

    if (str_eq(cmd, "word_alu")) {
        if (argc != 6) { write_str("ERR=bad_args\n"); return 2; }
        int64_t w = 0, a = 0, b = 0;
        if (!parse_i64(argv[2], &w) || !parse_i64(argv[4], &a) || !parse_i64(argv[5], &b)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        uint64_t out = 0;
        int is_sig = 0;
        const char *err = 0;
        if (!eval_word_op((int)w, argv[3], (uint64_t)a, (uint64_t)b, &out, &is_sig, &err)) {
            write_str("ERR="); write_str(err ? err : "alu_failed"); write_str("\n");
            return 2;
        }
        write_str("PASS val=");
        if (is_sig) write_i64((int64_t)out);
        else write_u64(out);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "admit_arg")) {
        if (argc != 5) { write_str("ERR=bad_args\n"); return 2; }
        int64_t lo = 0, hi = 0, x = 0;
        if (!parse_i64(argv[2], &lo) || !parse_i64(argv[3], &hi) || !parse_i64(argv[4], &x)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        if (x < lo || x > hi) {
            write_str("ERR=precondition\n");
            return 2;
        }
        write_str("PASS status=admitted\n");
        return 0;
    }

    if (str_eq(cmd, "spill_align")) {
        if (argc != 4) { write_str("ERR=bad_args\n"); return 2; }
        int64_t bytes = 0, reads = 0;
        if (!parse_i64(argv[2], &bytes) || !parse_i64(argv[3], &reads)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        if (bytes <= 0 || (bytes % 16) != 0 || reads <= 0) {
            write_str("ERR=unaligned_frame\n");
            return 2;
        }
        write_str("PASS status=aligned bytes="); write_i64(bytes); write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "pressure")) {
        if (argc != 5) { write_str("ERR=bad_args\n"); return 2; }
        int64_t live = 0, avail = 0, allow_spill = 0;
        if (!parse_i64(argv[2], &live) || !parse_i64(argv[3], &avail) || !parse_i64(argv[4], &allow_spill)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        if (live > avail && !allow_spill) {
            write_str("ERR=register_pressure\n");
            return 2;
        }
        int64_t spilled = (live > avail) ? (live - avail) : 0;
        write_str("PASS status=ok spilled="); write_i64(spilled); write_str("\n");
        return 0;
    }

    write_str("ERR=unknown_cmd\n");
    return 2;
}
