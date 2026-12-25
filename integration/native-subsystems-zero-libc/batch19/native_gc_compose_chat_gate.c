#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 19 (closes all greenchat-native-*.gs):
 *  1. examples/greenchat-native-commerce-compose.gs + full-compose.gs (fund_deal, top_up_and_fund)
 *  2. examples/greenchat-native-escrow-chat-app.gs (send_message, resolve_dispute_split)
 *  3. examples/greenchat-native-notifications-app.gs (enqueue_alert, deliver_batch)
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   162 = compose invariant / precondition violated
 *   163 = escrow-chat invariant / precondition violated
 *   164 = notifications invariant / precondition violated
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

/* 1. commerce-compose + full-compose */
static int gc_compose_fund(int64_t bal, int64_t res, int64_t locked, int64_t amt,
                           int64_t *ob, int64_t *or_, int64_t *ol) {
    if (bal < 0 || res < 0 || locked < 0 || amt <= 0 || amt > bal) return 162;
    i128 nb = (i128)bal - (i128)amt;
    i128 nr = (i128)res + (i128)amt;
    if (nb + nr != (i128)bal + (i128)res) return 162;
    *ob = (int64_t)nb; *or_ = (int64_t)nr; *ol = locked + amt;
    return 0;
}

static int gc_compose_topup_fund(int64_t bal, int64_t res, int64_t locked, int64_t amt,
                                 int64_t *ob, int64_t *or_, int64_t *ol) {
    if (bal < 0 || res < 0 || locked < 0 || amt <= 0) return 162;
    /* top_up adds amt to bal, allocate moves amt from bal to res, lock_deal adds amt to locked */
    *ob = bal; *or_ = res + amt; *ol = locked + amt;
    return 0;
}

/* 2. escrow-chat-app */
static int gc_chat_send_msg(int64_t muted, int64_t msgs, int64_t *out_msgs) {
    if (muted != 0 || msgs < 0 || msgs >= 60) return 163;
    *out_msgs = msgs + 1;
    return 0;
}

static int gc_chat_resolve_split(int64_t buyer, int64_t seller, int64_t esc, int64_t fees,
                                 int64_t active, int64_t disputed,
                                 int64_t bref, int64_t spay, int64_t fee,
                                 int64_t *ob, int64_t *os, int64_t *oe, int64_t *of) {
    if (buyer < 0 || seller < 0 || esc < 0 || fees < 0 || active < 0) return 163;
    if (disputed <= 0 || disputed > active) return 163;
    if (bref < 0 || spay < 0 || fee < 0) return 163;
    i128 tot = (i128)bref + (i128)spay + (i128)fee;
    if (tot <= 0 || tot > (i128)esc) return 163;
    i128 nb = (i128)buyer + (i128)bref;
    i128 ns = (i128)seller + (i128)spay;
    i128 ne = (i128)esc - tot;
    i128 nf = (i128)fees + (i128)fee;
    if (nb + ns + ne + nf != (i128)buyer + (i128)seller + (i128)esc + (i128)fees) return 163;
    *ob = (int64_t)nb; *os = (int64_t)ns; *oe = (int64_t)ne; *of = (int64_t)nf;
    return 0;
}

/* 3. notifications-app */
static int gc_notif_deliver(int64_t queued, int64_t delivered, int64_t quota, int64_t sent,
                            int64_t count, int64_t *oq, int64_t *od, int64_t *osent) {
    if (queued < 0 || delivered < 0 || quota < 10 || quota > 500) return 164;
    if (sent < 0 || sent > quota || count <= 0 || count > queued) return 164;
    if (sent + count > quota) return 164;
    *oq = queued - count; *od = delivered + count; *osent = sent + count;
    return 0;
}

static int run_selftest(void) {
    int passed = 0;
    int64_t a = 0, b = 0, c = 0, d = 0;

    /* 1. compose */
    if (gc_compose_fund(1000, 200, 50, 300, &a, &b, &c) != 0 || a != 700 || b != 500 || c != 350) return 30;
    passed++;
    if (gc_compose_fund(100, 200, 50, 101, &a, &b, &c) != 162) return 30;
    passed++;
    if (gc_compose_topup_fund(100, 200, 50, 40, &a, &b, &c) != 0 || a != 100 || b != 240 || c != 90) return 30;
    passed++;

    /* 2. escrow-chat */
    if (gc_chat_send_msg(0, 59, &a) != 0 || a != 60) return 30;
    passed++;
    if (gc_chat_send_msg(0, 60, &a) != 163) return 30;
    passed++;
    if (gc_chat_send_msg(1, 5, &a) != 163) return 30;
    passed++;
    if (gc_chat_resolve_split(10, 20, 100, 5, 2, 1, 40, 55, 5, &a, &b, &c, &d) != 0 ||
        a != 50 || b != 75 || c != 0 || d != 10) return 30;
    passed++;
    if (gc_chat_resolve_split(10, 20, 100, 5, 2, 0, 40, 55, 5, &a, &b, &c, &d) != 163) return 30;
    passed++;

    /* 3. notifications */
    if (gc_notif_deliver(20, 5, 100, 90, 10, &a, &b, &c) != 0 || a != 10 || b != 15 || c != 100) return 30;
    passed++;
    if (gc_notif_deliver(20, 5, 100, 91, 10, &a, &b, &c) != 164) return 30;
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
    if (argc == 6 && cstr_eq(argv[1], "--fund")) {
        int64_t bal = 0, res = 0, lck = 0, amt = 0, ob = 0, or_ = 0, ol = 0;
        if (!parse_i64(argv[2], &bal) || !parse_i64(argv[3], &res) ||
            !parse_i64(argv[4], &lck) || !parse_i64(argv[5], &amt)) return 2;
        int rc = gc_compose_fund(bal, res, lck, amt, &ob, &or_, &ol);
        if (rc != 0) return rc;
        write_cstr(1, "{\"bal\":"); write_i64(1, ob);
        write_cstr(1, ",\"res\":"); write_i64(1, or_);
        write_cstr(1, ",\"locked\":"); write_i64(1, ol);
        write_cstr(1, "}\n");
        return 0;
    }
    if (argc == 4 && cstr_eq(argv[1], "--send-msg")) {
        int64_t mu = 0, ms = 0, om = 0;
        if (!parse_i64(argv[2], &mu) || !parse_i64(argv[3], &ms)) return 2;
        int rc = gc_chat_send_msg(mu, ms, &om);
        if (rc != 0) return rc;
        write_i64(1, om); write_cstr(1, "\n"); return 0;
    }
    if (argc == 7 && cstr_eq(argv[1], "--deliver")) {
        int64_t q = 0, d = 0, qt = 0, s = 0, cnt = 0, oq = 0, od = 0, os = 0;
        if (!parse_i64(argv[2], &q) || !parse_i64(argv[3], &d) ||
            !parse_i64(argv[4], &qt) || !parse_i64(argv[5], &s) ||
            !parse_i64(argv[6], &cnt)) return 2;
        int rc = gc_notif_deliver(q, d, qt, s, cnt, &oq, &od, &os);
        if (rc != 0) return rc;
        write_cstr(1, "{\"queued\":"); write_i64(1, oq);
        write_cstr(1, ",\"delivered\":"); write_i64(1, od);
        write_cstr(1, ",\"sent\":"); write_i64(1, os);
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
