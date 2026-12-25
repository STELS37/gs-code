#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 18:
 *  1. examples/greenchat-native-wallet-app.gs (lock/release/refund escrow)
 *  2. examples/greenchat-native-exchange-app.gs (buy/fill/cancel + circuit breaker)
 *  3. examples/greenchat-native-governance-app.gs (DAO proposals, fee_bps, quorum)
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   159 = wallet-app invariant / precondition violated
 *   160 = exchange-app invariant / precondition violated
 *   161 = governance-app invariant / precondition violated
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

/* 1. greenchat-native-wallet-app.gs */
static int gc_wallet_release(int64_t avail, int64_t esc, int64_t fees, int64_t frozen,
                             int64_t amt, int64_t fee,
                             int64_t *oa, int64_t *oe, int64_t *of) {
    if (avail < 0 || esc < 0 || fees < 0 || frozen != 0) return 159;
    if (amt <= 0 || fee < 0 || fee > amt || amt > esc) return 159;
    i128 na = (i128)avail + ((i128)amt - (i128)fee);
    i128 ne = (i128)esc - (i128)amt;
    i128 nf = (i128)fees + (i128)fee;
    if (na + ne + nf != (i128)avail + (i128)esc + (i128)fees) return 159;
    *oa = (int64_t)na; *oe = (int64_t)ne; *of = (int64_t)nf;
    return 0;
}

static int gc_wallet_refund(int64_t avail, int64_t esc, int64_t fees, int64_t amt,
                            int64_t *oa, int64_t *oe) {
    /* refund_escrow remains allowed even when wallet is frozen */
    if (avail < 0 || esc < 0 || fees < 0 || amt <= 0 || amt > esc) return 159;
    *oa = avail + amt;
    *oe = esc - amt;
    return 0;
}

/* 2. greenchat-native-exchange-app.gs */
static int gc_exchange_fill(int64_t qa, int64_t qe, int64_t base, int64_t fees, int64_t halted,
                            int64_t spent, int64_t fee, int64_t brecv,
                            int64_t *oqa, int64_t *oqe, int64_t *obase, int64_t *ofees) {
    if (qa < 0 || qe < 0 || base < 0 || fees < 0 || halted != 0) return 160;
    if (spent <= 0 || fee < 0 || fee > spent || spent > qe || brecv <= 0) return 160;
    i128 nqa = (i128)qa + ((i128)spent - (i128)fee);
    i128 nqe = (i128)qe - (i128)spent;
    i128 nf = (i128)fees + (i128)fee;
    if (nqa + nqe + nf != (i128)qa + (i128)qe + (i128)fees) return 160;
    *oqa = (int64_t)nqa; *oqe = (int64_t)nqe; *obase = base + brecv; *ofees = (int64_t)nf;
    return 0;
}

/* 3. greenchat-native-governance-app.gs */
static int gc_gov_update_fee(int64_t cur_fee, int64_t quorum, int64_t next_fee, int64_t approvals) {
    if (cur_fee < 5 || cur_fee > 200 || quorum < 2 || quorum > 9) return 161;
    if (next_fee < 5 || next_fee > 200 || approvals < quorum) return 161;
    return 0;
}

static int gc_gov_execute(int64_t reserved, int64_t active, int64_t done, int64_t quorum,
                          int64_t grant, int64_t approvals,
                          int64_t *or_, int64_t *oa, int64_t *od) {
    if (reserved < 0 || active < 1 || done < 0 || quorum < 2 || quorum > 9) return 161;
    if (grant <= 0 || grant > reserved || approvals < quorum) return 161;
    *or_ = reserved - grant; *oa = active - 1; *od = done + 1;
    return 0;
}

static int run_selftest(void) {
    int passed = 0;
    int64_t a = 0, b = 0, c = 0, d = 0;

    /* 1. wallet-app */
    if (gc_wallet_release(100, 200, 10, 0, 150, 5, &a, &b, &c) != 0 || a != 245 || b != 50 || c != 15) return 30;
    passed++;
    if (gc_wallet_release(100, 200, 10, 1, 150, 5, &a, &b, &c) != 159) return 30;
    passed++;
    if (gc_wallet_refund(100, 200, 10, 50, &a, &b) != 0 || a != 150 || b != 150) return 30;
    passed++;

    /* 2. exchange-app */
    if (gc_exchange_fill(500, 300, 10, 20, 0, 200, 4, 2, &a, &b, &c, &d) != 0 ||
        a != 696 || b != 100 || c != 12 || d != 24) return 30;
    passed++;
    if (gc_exchange_fill(500, 300, 10, 20, 1, 200, 4, 2, &a, &b, &c, &d) != 160) return 30;
    passed++;

    /* 3. governance-app */
    if (gc_gov_update_fee(50, 3, 75, 3) != 0) return 30;
    passed++;
    if (gc_gov_update_fee(50, 3, 75, 2) != 161) return 30;
    passed++;
    if (gc_gov_update_fee(50, 3, 201, 3) != 161) return 30;
    passed++;
    if (gc_gov_execute(1000, 2, 5, 3, 400, 4, &a, &b, &c) != 0 || a != 600 || b != 1 || c != 6) return 30;
    passed++;
    if (gc_gov_execute(1000, 0, 5, 3, 400, 4, &a, &b, &c) != 161) return 30;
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
    if (argc == 8 && cstr_eq(argv[1], "--wallet-release")) {
        int64_t av = 0, es = 0, fe = 0, fr = 0, am = 0, ff = 0, oa = 0, oe = 0, of = 0;
        if (!parse_i64(argv[2], &av) || !parse_i64(argv[3], &es) || !parse_i64(argv[4], &fe) ||
            !parse_i64(argv[5], &fr) || !parse_i64(argv[6], &am) || !parse_i64(argv[7], &ff)) return 2;
        int rc = gc_wallet_release(av, es, fe, fr, am, ff, &oa, &oe, &of);
        if (rc != 0) return rc;
        write_cstr(1, "{\"avail\":"); write_i64(1, oa);
        write_cstr(1, ",\"escrow\":"); write_i64(1, oe);
        write_cstr(1, ",\"fees\":"); write_i64(1, of);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 10 && cstr_eq(argv[1], "--exchange-fill")) {
        int64_t qa = 0, qe = 0, ba = 0, fe = 0, ha = 0, sp = 0, ff = 0, br = 0;
        int64_t oqa = 0, oqe = 0, oba = 0, ofe = 0;
        if (!parse_i64(argv[2], &qa) || !parse_i64(argv[3], &qe) || !parse_i64(argv[4], &ba) ||
            !parse_i64(argv[5], &fe) || !parse_i64(argv[6], &ha) || !parse_i64(argv[7], &sp) ||
            !parse_i64(argv[8], &ff) || !parse_i64(argv[9], &br)) return 2;
        int rc = gc_exchange_fill(qa, qe, ba, fe, ha, sp, ff, br, &oqa, &oqe, &oba, &ofe);
        if (rc != 0) return rc;
        write_cstr(1, "{\"qa\":"); write_i64(1, oqa);
        write_cstr(1, ",\"qe\":"); write_i64(1, oqe);
        write_cstr(1, ",\"base\":"); write_i64(1, oba);
        write_cstr(1, ",\"fees\":"); write_i64(1, ofe);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 6 && cstr_eq(argv[1], "--gov-fee")) {
        int64_t cf = 0, q = 0, nf = 0, ap = 0;
        if (!parse_i64(argv[2], &cf) || !parse_i64(argv[3], &q) ||
            !parse_i64(argv[4], &nf) || !parse_i64(argv[5], &ap)) return 2;
        int rc = gc_gov_update_fee(cf, q, nf, ap);
        if (rc != 0) return rc;
        write_cstr(1, "GOV_FEE_OK\n");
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
