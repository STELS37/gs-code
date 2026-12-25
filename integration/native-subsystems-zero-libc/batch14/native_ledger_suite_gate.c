#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 14:
 *  1. examples/native-ledger-state.gs (transfer, swap, set_frozen)
 *  2. examples/native-ledger-flow.gs (total, available, arrange 5*w == 3*frame-64)
 *  3. examples/native-ledger-repeat.gs (closed-form counted transfer_many / trillion)
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   147 = ledger-state invariant / precondition violated
 *   148 = ledger-flow invariant / layout violated
 *   149 = ledger-repeat invariant / precondition violated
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

/* 1. native-ledger-state.gs */
static int ledger_transfer(int64_t bal, int64_t sav, int64_t frozen, int64_t amt,
                           int64_t *out_bal, int64_t *out_sav) {
    if (bal < 0 || sav < 0 || frozen != 0 || amt < 0 || amt > bal) return 147;
    i128 abal = (i128)bal - (i128)amt;
    i128 asav = (i128)sav + (i128)amt;
    if (abal < 0 || asav < 0) return 147;
    if (abal + asav != (i128)bal + (i128)sav) return 147;
    if (asav > (i128)INT64_MAX) return 147;
    *out_bal = (int64_t)abal;
    *out_sav = (int64_t)asav;
    return 0;
}

static int ledger_swap(int64_t bal, int64_t sav, int64_t frozen,
                       int64_t *out_bal, int64_t *out_sav) {
    if (bal < 0 || sav < 0 || frozen != 0) return 147;
    *out_bal = sav;
    *out_sav = bal;
    return 0;
}

/* 2. native-ledger-flow.gs */
static int ledger_flow_layout(int64_t frame_w, int64_t route_w) {
    if (frame_w <= 0 || route_w <= 0) return 148;
    if ((i128)5 * (i128)route_w != (i128)3 * (i128)frame_w - (i128)64) return 148;
    return 0;
}

/* 3. native-ledger-repeat.gs */
static int ledger_transfer_many(int64_t bal, int64_t sav, int64_t frozen,
                                int64_t amt, int64_t times,
                                int64_t *out_bal, int64_t *out_sav) {
    if (bal < 0 || sav < 0 || frozen != 0 || amt < 0 || times < 0) return 149;
    i128 delta = (i128)amt * (i128)times;
    if (delta > (i128)bal) return 149;
    i128 abal = (i128)bal - delta;
    i128 asav = (i128)sav + delta;
    if (abal + asav != (i128)bal + (i128)sav) return 149;
    if (asav > (i128)INT64_MAX) return 149;
    *out_bal = (int64_t)abal;
    *out_sav = (int64_t)asav;
    return 0;
}

static int run_selftest(void) {
    int passed = 0;
    int64_t b = 0, s = 0;

    /* 1. ledger-state */
    if (ledger_transfer(100, 50, 0, 30, &b, &s) != 0 || b != 70 || s != 80) return 30;
    passed++;
    if (ledger_transfer(100, 50, 1, 30, &b, &s) != 147) return 30;
    passed++;
    if (ledger_transfer(100, 50, 0, 101, &b, &s) != 147) return 30;
    passed++;
    if (ledger_swap(70, 80, 0, &b, &s) != 0 || b != 80 || s != 70) return 30;
    passed++;
    if (ledger_swap(70, 80, 1, &b, &s) != 147) return 30;
    passed++;

    /* 2. ledger-flow */
    /* frame_w=688 -> 3*688 - 64 = 2000 -> route_w = 400 */
    if (ledger_flow_layout(688, 400) != 0) return 30;
    passed++;
    if (ledger_flow_layout(688, 401) != 148) return 30;
    passed++;

    /* 3. ledger-repeat (including trillion-scale closed-form transfer) */
    if (ledger_transfer_many(1000, 200, 0, 25, 10, &b, &s) != 0 || b != 750 || s != 450) return 30;
    passed++;
    if (ledger_transfer_many(1000000000000LL, 0, 0, 1, 1000000000000LL, &b, &s) != 0 ||
        b != 0 || s != 1000000000000LL) return 30;
    passed++;
    if (ledger_transfer_many(100, 0, 0, 30, 4, &b, &s) != 149) return 30;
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
    if (argc == 6 && cstr_eq(argv[1], "--transfer")) {
        int64_t bal = 0, sav = 0, frz = 0, amt = 0, b = 0, s = 0;
        if (!parse_i64(argv[2], &bal) || !parse_i64(argv[3], &sav) ||
            !parse_i64(argv[4], &frz) || !parse_i64(argv[5], &amt)) return 2;
        int rc = ledger_transfer(bal, sav, frz, amt, &b, &s);
        if (rc != 0) return rc;
        write_cstr(1, "{\"balance\":"); write_i64(1, b);
        write_cstr(1, ",\"savings\":"); write_i64(1, s);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 5 && cstr_eq(argv[1], "--swap")) {
        int64_t bal = 0, sav = 0, frz = 0, b = 0, s = 0;
        if (!parse_i64(argv[2], &bal) || !parse_i64(argv[3], &sav) ||
            !parse_i64(argv[4], &frz)) return 2;
        int rc = ledger_swap(bal, sav, frz, &b, &s);
        if (rc != 0) return rc;
        write_cstr(1, "{\"balance\":"); write_i64(1, b);
        write_cstr(1, ",\"savings\":"); write_i64(1, s);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 4 && cstr_eq(argv[1], "--layout")) {
        int64_t fw = 0, rw = 0;
        if (!parse_i64(argv[2], &fw) || !parse_i64(argv[3], &rw)) return 2;
        int rc = ledger_flow_layout(fw, rw);
        if (rc != 0) return rc;
        write_cstr(1, "LAYOUT_OK\n");
        return 0;
    }
    if (argc == 7 && cstr_eq(argv[1], "--transfer-many")) {
        int64_t bal = 0, sav = 0, frz = 0, amt = 0, times = 0, b = 0, s = 0;
        if (!parse_i64(argv[2], &bal) || !parse_i64(argv[3], &sav) ||
            !parse_i64(argv[4], &frz) || !parse_i64(argv[5], &amt) ||
            !parse_i64(argv[6], &times)) return 2;
        int rc = ledger_transfer_many(bal, sav, frz, amt, times, &b, &s);
        if (rc != 0) return rc;
        write_cstr(1, "{\"balance\":"); write_i64(1, b);
        write_cstr(1, ",\"savings\":"); write_i64(1, s);
        write_cstr(1, "}\n");
        return 0;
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
