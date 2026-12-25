/* Phase 68 zero-libc ELF64 core harness for test/native-record-buffer.test.mjs
 * Models scalar record lowering (old-version operand preservation, counted
 * recurrence, settle, out-of-range read default, u8 write bounds), relocated
 * logical span overflow/bounds guards, multi-region writable-alias rejection,
 * and multi-region mix/read semantics.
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

static int spans_overlap(int64_t a_off, int64_t a_len, int64_t b_off, int64_t b_len) {
    if (a_len <= 0 || b_len <= 0) return 0;
    int64_t a_end = a_off + a_len;
    int64_t b_end = b_off + b_len;
    return (a_off < b_end) && (b_off < a_end);
}

/* 1. Old-version operand update: ints_set(ints_set(s,0,x),2,ints_get(s,0,0)) */
static void eval_update(int64_t w0, int64_t x, int64_t *out0, int64_t *out1) {
    *out0 = x;
    *out1 = w0;
}

/* 2. Counted recurrence loop: for i in 0..n-1: w0 += i + 1 */
static int64_t eval_loop(int64_t w0, int64_t n) {
    for (int64_t i = 0; i < n; i++) w0 += i + 1;
    return w0;
}

/* 3. Settle loop: cap at 7 */
static int64_t eval_settle(int64_t w0, int64_t n) {
    for (int64_t i = 0; i < n; i++) {
        if (w0 < 7) w0 += 1;
    }
    return w0;
}

/* 4. u8 write bounds check */
static int eval_write_u8(int64_t cap, int64_t n, int64_t v, const char **err) {
    if (cap < 1 || cap > 16384) { *err = "bad_args"; return 0; }
    int64_t idx = 2 * n + 1;
    if (idx < 0 || idx >= 2 * cap) return 1; /* out-of-range write is no-op */
    if (v < 0 || v > 255) { *err = "range_overflow"; return 0; }
    return 1;
}

/* 5. Relocated logical span guard */
static int eval_span_guard(int64_t cap, int64_t byte_off, int64_t byte_len, const char **err) {
    if (cap < 1 || cap > 16384 || byte_len < 4) { *err = "span_oob"; return 0; }
    if (byte_off < 0 || (byte_off % 4) != 0) { *err = "span_oob"; return 0; }
    if (byte_off >= 0xffffffffLL) { *err = "span_oob"; return 0; }
    int64_t span = cap * 4;
    if (byte_off > byte_len - span) { *err = "span_oob"; return 0; }
    return 1;
}

/* 6. Multi-region alias guard (writable s vs read t, u) */
static int eval_alias_guard(
    int64_t cap_s, int64_t off_s,
    int64_t cap_t, int64_t off_t,
    int64_t cap_u, int64_t off_u,
    const char **err
) {
    if (cap_s < 1 || cap_t < 1 || cap_u < 1) { *err = "bad_args"; return 0; }
    if (off_s < 0 || off_t < 0 || off_u < 0) { *err = "span_oob"; return 0; }
    if (spans_overlap(off_s, cap_s * 4, off_t, cap_t * 4) ||
        spans_overlap(off_s, cap_s * 4, off_u, cap_u * 4)) {
        *err = "writable_alias";
        return 0;
    }
    return 1;
}

static int run_selftest(void) {
    int passed = 0;
    int64_t o0 = 0, o1 = 0;
    const char *err = 0;
    eval_update(9, 5, &o0, &o1);
    if (o0 == 5 && o1 == 9) passed++;
    if (eval_loop(5, 4) == 15) passed++;
    if (eval_settle(0, 100) == 7) passed++;
    err = 0;
    if (eval_write_u8(4, -1, 256, &err)) passed++; /* OOB is no-op */
    err = 0;
    if (!eval_write_u8(4, 2, 256, &err) && err && str_eq(err, "range_overflow")) passed++;
    err = 0;
    if (eval_span_guard(4, 32, 65536, &err)) passed++;
    err = 0;
    if (!eval_span_guard(4, 0xfffffffcLL, 65536, &err) && err && str_eq(err, "span_oob")) passed++;
    err = 0;
    if (!eval_alias_guard(4, 0, 2, 4, 3, 64, &err) && err && str_eq(err, "writable_alias")) passed++;
    write_str("SELFTEST_PASS native_record_buffer=");
    write_i64(passed);
    write_str("/8\n");
    return passed == 8 ? 0 : 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str("ERR=missing_cmd\n"); return 2; }
    const char *cmd = argv[1];
    if (str_eq(cmd, "--selftest")) return run_selftest();

    if (str_eq(cmd, "update")) {
        if (argc != 4) { write_str("ERR=bad_args\n"); return 2; }
        int64_t w0 = 0, x = 0, o0 = 0, o1 = 0;
        if (!parse_i64(argv[2], &w0) || !parse_i64(argv[3], &x)) { write_str("ERR=bad_args\n"); return 2; }
        eval_update(w0, x, &o0, &o1);
        write_str("PASS w0="); write_i64(o0); write_str(" w1="); write_i64(o1); write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "loop")) {
        if (argc != 4) { write_str("ERR=bad_args\n"); return 2; }
        int64_t w0 = 0, n = 0;
        if (!parse_i64(argv[2], &w0) || !parse_i64(argv[3], &n) || n < 0 || n > 100000) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        write_str("PASS w0="); write_i64(eval_loop(w0, n)); write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "settle")) {
        if (argc != 4) { write_str("ERR=bad_args\n"); return 2; }
        int64_t w0 = 0, n = 0;
        if (!parse_i64(argv[2], &w0) || !parse_i64(argv[3], &n) || n < 0 || n > 100000) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        write_str("PASS w0="); write_i64(eval_settle(w0, n)); write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "write_u8")) {
        if (argc != 5) { write_str("ERR=bad_args\n"); return 2; }
        int64_t cap = 0, n = 0, v = 0;
        const char *err = 0;
        if (!parse_i64(argv[2], &cap) || !parse_i64(argv[3], &n) || !parse_i64(argv[4], &v)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        if (!eval_write_u8(cap, n, v, &err)) {
            write_str("ERR="); write_str(err ? err : "write_failed"); write_str("\n");
            return 2;
        }
        write_str("PASS status=ok\n");
        return 0;
    }

    if (str_eq(cmd, "span_guard")) {
        if (argc != 5) { write_str("ERR=bad_args\n"); return 2; }
        int64_t cap = 0, off = 0, len = 0;
        const char *err = 0;
        if (!parse_i64(argv[2], &cap) || !parse_i64(argv[3], &off) || !parse_i64(argv[4], &len)) {
            write_str("ERR=bad_args\n");
            return 2;
        }
        if (!eval_span_guard(cap, off, len, &err)) {
            write_str("ERR="); write_str(err ? err : "span_oob"); write_str("\n");
            return 2;
        }
        write_str("PASS status=ok\n");
        return 0;
    }

    if (str_eq(cmd, "alias_guard")) {
        if (argc != 8) { write_str("ERR=bad_args\n"); return 2; }
        int64_t v[6];
        for (int i = 0; i < 6; i++) {
            if (!parse_i64(argv[2 + i], &v[i])) { write_str("ERR=bad_args\n"); return 2; }
        }
        const char *err = 0;
        if (!eval_alias_guard(v[0], v[1], v[2], v[3], v[4], v[5], &err)) {
            write_str("ERR="); write_str(err ? err : "alias_failed"); write_str("\n");
            return 2;
        }
        write_str("PASS status=disjoint\n");
        return 0;
    }

    if (str_eq(cmd, "multi_mix")) {
        if (argc != 9) { write_str("ERR=bad_args\n"); return 2; }
        int64_t v[7];
        for (int i = 0; i < 7; i++) {
            if (!parse_i64(argv[2 + i], &v[i])) { write_str("ERR=bad_args\n"); return 2; }
        }
        const char *err = 0;
        if (!eval_alias_guard(v[0], v[1], v[2], v[3], v[4], v[5], &err)) {
            write_str("ERR="); write_str(err ? err : "alias_failed"); write_str("\n");
            return 2;
        }
        int64_t n = v[6];
        if (n < 0 || n > 16) { write_str("ERR=bad_args\n"); return 2; }
        int64_t s[4] = {1, 2, 3, 4};
        int64_t t[2] = {10, 20};
        int64_t u[3] = {5, 7, 9};
        for (int64_t i = 0; i < n; i++) {
            if (i < 4) {
                int64_t tv = (i < 2) ? t[i] : 0;
                int64_t uv = (i < 3) ? u[i] : 0;
                s[i] = s[i] + tv - uv;
            }
        }
        write_str("PASS s=");
        write_i64(s[0]); write_str(",");
        write_i64(s[1]); write_str(",");
        write_i64(s[2]); write_str(",");
        write_i64(s[3]); write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "multi_read")) {
        if (argc != 3) { write_str("ERR=bad_args\n"); return 2; }
        int64_t i = 0;
        if (!parse_i64(argv[2], &i) || i < -1 || i > 16) { write_str("ERR=bad_args\n"); return 2; }
        int64_t a[4] = {1, 2, 3, 4};
        int64_t b[2] = {10, 20};
        int64_t av = (i >= 0 && i < 4) ? a[i] : 100;
        int64_t bv = (i >= 0 && i < 2) ? b[i] : 200;
        int64_t res = av + bv + 4 - 2;
        write_str("PASS val="); write_i64(res); write_str("\n");
        return 0;
    }

    write_str("ERR=unknown_cmd\n");
    return 2;
}
