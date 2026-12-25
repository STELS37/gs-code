#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 13:
 *  1. examples/native-accumulator-repeat.gs (exact nonlinear accumulation)
 *  2. examples/native-control-cycle.gs (cycle_alt, cycle_rot, event_pulse)
 *  3. examples/native-wallet.gs (debit, absolute, checkout)
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   144 = accumulator-repeat domain / invariant violated
 *   145 = control-cycle domain / invariant violated
 *   146 = wallet domain / invariant violated
 */

typedef __int128 i128;

static void write_cstr(int64_t fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) (void)gs_sys_write_all(fd, s, n);
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    uint64_t i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    else if (s[0] == '+') { i = 1; }
    if (!s[i]) return 0;
    uint64_t acc = 0;
    uint64_t limit = neg ? ((uint64_t)1 << 63) : (((uint64_t)1 << 63) - 1u);
    for (; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (acc > (limit - d) / 10u) return 0;
        acc = acc * 10u + d;
    }
    *out = neg ? ((acc == ((uint64_t)1 << 63)) ? (int64_t)acc : -(int64_t)acc) : (int64_t)acc;
    return 1;
}

static void write_u64(int64_t fd, uint64_t u) {
    char tmp[32], out[32];
    uint64_t k = 0, o = 0;
    if (u == 0) { out[o++] = '0'; (void)gs_sys_write_all(fd, out, o); return; }
    while (u > 0) { tmp[k++] = (char)('0' + (int)(u % 10u)); u /= 10u; }
    while (k > 0) out[o++] = tmp[--k];
    (void)gs_sys_write_all(fd, out, o);
}

static void write_i64(int64_t fd, int64_t v) {
    if (v < 0) {
        write_cstr(fd, "-");
        write_u64(fd, (uint64_t)(-(v + 1)) + 1u);
    } else {
        write_u64(fd, (uint64_t)v);
    }
}

/* 1. native-accumulator-repeat.gs */
static int accum_repeat(int64_t idx0, int64_t times, int64_t *out_idx, int64_t *out_diff) {
    if (times < 0 || times > 10000 || idx0 < -10000 || idx0 > 10000) return 144;
    i128 idx = (i128)idx0;
    i128 diff = 0;
    for (int64_t k = 0; k < times; k++) {
        diff += idx * idx;
        idx += 1;
    }
    i128 t = (i128)times;
    i128 b = (i128)idx0;
    i128 rhs = 6 * t * b * b + 6 * b * t * (t - 1) + t * (t - 1) * (2 * t - 1);
    if (6 * diff != rhs) return 144;
    *out_idx = (int64_t)idx;
    *out_diff = (int64_t)diff;
    return 0;
}

/* 2. native-control-cycle.gs */
static int cycle_alt(int64_t n, int64_t c, int64_t *out) {
    if (n < -10 || n > 1000 || c < -1000 || c > 1000) return 145;
    int64_t steps = (n > 0) ? n : 0;
    int64_t s0 = 1, s1 = 0;
    for (int64_t i = 0; i < steps; i++) {
        s1 += (s0 < 0) ? c : (2 * c);
        s0 = -s0;
    }
    *out = s1;
    return 0;
}

static int cycle_rot(int64_t n, int64_t *out) {
    if (n < -10 || n > 1000) return 145;
    int64_t steps = (n > 0) ? n : 0;
    int64_t a = 0, b = 1, c = 2, acc = 0;
    for (int64_t i = 0; i < steps; i++) {
        int64_t na = b, nb = c, nc = a;
        acc += (a == 0) ? 1 : 4;
        a = na; b = nb; c = nc;
    }
    *out = acc;
    return 0;
}

static int event_pulse(int64_t n, int64_t c, int64_t *out) {
    if (n < -10 || n > 1000 || c < -10 || c > 1000) return 145;
    int64_t steps = (n > 0) ? n : 0;
    int64_t s0 = 1, s1 = 0;
    for (int64_t i = 0; i < steps; i++) {
        s1 += ((s0 < 0) ? 1 : 2) + ((i == c) ? 100 : 0);
        s0 = -s0;
    }
    *out = s1;
    return 0;
}

/* 3. native-wallet.gs */
static int wallet_debit(int64_t balance, int64_t amount, int64_t *out) {
    if (balance < 0 || amount < 0 || amount > balance) return 146;
    int64_t r = balance - amount;
    if (r < 0) return 146;
    *out = r;
    return 0;
}

static int wallet_abs(int64_t value, int64_t *out) {
    if (value == INT64_MIN) return 146;
    int64_t r = (value < 0) ? -value : value;
    if (r < 0 || (r != value && r != -value)) return 146;
    *out = r;
    return 0;
}

static int wallet_checkout(int64_t balance, int64_t amount, int64_t *out) {
    if (balance < 0 || amount < 0) return 146;
    int64_t r = balance;
    if (amount <= balance) {
        int rc = wallet_debit(balance, amount, &r);
        if (rc != 0) return rc;
    }
    if (r < 0) return 146;
    *out = r;
    return 0;
}

static int run_selftest(void) {
    int passed = 0;
    int64_t idx = 0, out = 0;

    /* 1. accumulator repeat */
    if (accum_repeat(2, 4, &idx, &out) != 0 || idx != 6 || out != 54) return 30;
    passed++;
    if (accum_repeat(0, 5, &idx, &out) != 0 || idx != 5 || out != 30) return 30;
    passed++;
    if (accum_repeat(0, -1, &idx, &out) != 144) return 30;
    passed++;

    /* 2. control cycle */
    if (cycle_alt(4, 3, &out) != 0 || out != 18) return 30;
    passed++;
    if (cycle_alt(5, 3, &out) != 0 || out != 24) return 30;
    passed++;
    if (cycle_alt(1001, 1, &out) != 145) return 30;
    passed++;
    if (cycle_rot(5, &out) != 0 || out != 14) return 30;
    passed++;
    if (event_pulse(4, 2, &out) != 0 || out != 106) return 30;
    passed++;

    /* 3. wallet */
    if (wallet_debit(100, 35, &out) != 0 || out != 65) return 30;
    passed++;
    if (wallet_debit(10, 11, &out) != 146) return 30;
    passed++;
    if (wallet_abs(-42, &out) != 0 || out != 42) return 30;
    passed++;
    if (wallet_checkout(35, 100, &out) != 0 || out != 35) return 30;
    passed++;

    write_cstr(1, "SELFTEST_OK cases=");
    write_i64(1, passed);
    write_cstr(1, "\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && cstr_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 4 && cstr_eq(argv[1], "--accum-repeat")) {
        int64_t idx0 = 0, times = 0, idx = 0, diff = 0;
        if (!parse_i64(argv[2], &idx0) || !parse_i64(argv[3], &times)) return 2;
        int rc = accum_repeat(idx0, times, &idx, &diff);
        if (rc != 0) return rc;
        write_cstr(1, "{\"idx\":"); write_i64(1, idx);
        write_cstr(1, ",\"diff\":"); write_i64(1, diff);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 4 && cstr_eq(argv[1], "--cycle-alt")) {
        int64_t n = 0, c = 0, out = 0;
        if (!parse_i64(argv[2], &n) || !parse_i64(argv[3], &c)) return 2;
        int rc = cycle_alt(n, c, &out);
        if (rc != 0) return rc;
        write_i64(1, out); write_cstr(1, "\n"); return 0;
    }
    if (argc == 3 && cstr_eq(argv[1], "--cycle-rot")) {
        int64_t n = 0, out = 0;
        if (!parse_i64(argv[2], &n)) return 2;
        int rc = cycle_rot(n, &out);
        if (rc != 0) return rc;
        write_i64(1, out); write_cstr(1, "\n"); return 0;
    }
    if (argc == 4 && cstr_eq(argv[1], "--pulse")) {
        int64_t n = 0, c = 0, out = 0;
        if (!parse_i64(argv[2], &n) || !parse_i64(argv[3], &c)) return 2;
        int rc = event_pulse(n, c, &out);
        if (rc != 0) return rc;
        write_i64(1, out); write_cstr(1, "\n"); return 0;
    }
    if (argc == 4 && cstr_eq(argv[1], "--debit")) {
        int64_t bal = 0, amt = 0, out = 0;
        if (!parse_i64(argv[2], &bal) || !parse_i64(argv[3], &amt)) return 2;
        int rc = wallet_debit(bal, amt, &out);
        if (rc != 0) return rc;
        write_i64(1, out); write_cstr(1, "\n"); return 0;
    }
    if (argc == 4 && cstr_eq(argv[1], "--checkout")) {
        int64_t bal = 0, amt = 0, out = 0;
        if (!parse_i64(argv[2], &bal) || !parse_i64(argv[3], &amt)) return 2;
        int rc = wallet_checkout(bal, amt, &out);
        if (rc != 0) return rc;
        write_i64(1, out); write_cstr(1, "\n"); return 0;
    }
    return 2;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %eax\n"
    "  syscall\n"
);
