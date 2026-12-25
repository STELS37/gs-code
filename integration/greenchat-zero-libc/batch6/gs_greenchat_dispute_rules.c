/*
 * gs_greenchat_dispute_rules.c — Standalone zero-libc ELF64 pure-logic core
 * for GreenChat deterministic escrow dispute rules:
 *   Source: integration/greenchat/verify-dispute-rules.mjs
 *           (server/src/core/dispute_rules.ts)
 *
 * Links selfhost-pure-gs/runtime/gs_rt_{arena,fs,json,crypto}.s.
 * No libc, no dynamic linker, no heap allocations.
 */

typedef unsigned char      u8;
typedef unsigned long long u64;
typedef signed long long   i64;

extern long gs_sys_write_all(long fd, const void *buf, unsigned long count);

static const i64 MAX_SAFE_INT = 9007199254740991LL; /* 2^53 - 1 */
static const i64 MIN_OBJ_WIN  = 60LL;
static const i64 MAX_OBJ_WIN  = 86400LL;

/* Sources: 0=state_machine, 1=bank_api, 2=payment_provider, 3=user_upload, 4=ai_extraction */
/* Statuses: 0=settled, 1=reversed, 2=not_found, 3=unknown */
/* Outcome/error codes matching verify-dispute-rules.mjs:
 *   -1 INVALID_INPUT
 *   -2 CONFLICTING_FACTS
 *   -3 INVALID_EVIDENCE
 *   -4 INVALID_POLICY
 *    0 none (needs_evidence_or_jury)
 *    1 immediate mutual_cancellation (refund)
 *    2 immediate seller_confirmed_payment (release)
 *    3 immediate payment_window_expired_unpaid (refund)
 *    4 preliminary authoritative_payment_settled (release)
 *    5 preliminary authoritative_payment_reversed (refund)
 */

static u64 str_len(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int str_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static void write_str(int fd, const char *s) {
    (void)gs_sys_write_all(fd, s, (unsigned long)str_len(s));
}

static void write_u64(int fd, u64 v) {
    char buf[24];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        while (v > 0) {
            buf[i++] = (char)('0' + (v % 10));
            v /= 10;
        }
    }
    char out[24];
    int j = 0;
    while (i > 0) out[j++] = buf[--i];
    (void)gs_sys_write_all(fd, out, (unsigned long)j);
}

static void write_i64(int fd, i64 v) {
    if (v < 0) {
        write_str(fd, "-");
        u64 mag = (u64)(-(v + 1)) + 1ULL;
        write_u64(fd, mag);
    } else {
        write_u64(fd, (u64)v);
    }
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
        if (!*s) return 0;
    } else if (*s == '+') {
        s++;
        if (!*s) return 0;
    }
    u64 acc = 0;
    u64 limit = neg ? 9223372036854775808ULL : 9223372036854775807ULL;
    while (*s) {
        char c = *s++;
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (acc > (limit - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
    }
    if (neg) {
        if (acc == 9223372036854775808ULL) {
            *out = (-9223372036854775807LL - 1LL);
        } else {
            *out = -(i64)acc;
        }
    } else {
        *out = (i64)acc;
    }
    return 1;
}

static int is_positive_id(i64 v) {
    return v > 0 && v <= MAX_SAFE_INT;
}

static int is_unix_sec(i64 v) {
    return v >= 0 && v <= MAX_SAFE_INT;
}

static int is_authoritative(i64 src) {
    return src == 1 || src == 2;
}

static int eval_dispute_rules(const i64 req[20]) {
    i64 case_id       = req[0];
    i64 escrow_id     = req[1];
    i64 buyer_id      = req[2];
    i64 seller_id     = req[3];
    i64 expected_amt  = req[4];
    i64 deadline      = req[5];
    i64 marked_paid   = req[6];
    i64 seller_conf   = req[7];
    i64 mutual_cancel = req[8];
    i64 now           = req[9];
    i64 obj_win       = req[10];
    i64 has_ev        = req[11];
    i64 ev_src        = req[12];
    i64 ev_st         = req[13];
    i64 ev_exp        = req[14];
    i64 ev_obs        = req[15];
    i64 ev_recip      = req[16];
    i64 ev_sender     = req[17];
    i64 ev_win        = req[18];
    i64 ev_at         = req[19];

    /* validateFacts */
    if (!is_positive_id(case_id)) return -1;
    if (!is_positive_id(escrow_id)) return -1;
    if (!is_positive_id(buyer_id)) return -1;
    if (!is_positive_id(seller_id)) return -1;
    if (buyer_id == seller_id) return -1;
    if (expected_amt <= 0) return -1;
    if (!is_unix_sec(deadline)) return -1;
    if (marked_paid != -1 && !is_unix_sec(marked_paid)) return -1;
    if (seller_conf != -1 && !is_unix_sec(seller_conf)) return -1;
    if (mutual_cancel != -1 && !is_unix_sec(mutual_cancel)) return -1;

    if (has_ev == 1) {
        if (ev_src < 0 || ev_src > 4) return -3;
        if (ev_st < 0 || ev_st > 3) return -3;
        if (ev_exp <= 0 || ev_exp != expected_amt) return -3;
        if (ev_obs != -1 && ev_obs < 0) return -3;
        if (ev_recip < -1 || ev_recip > 1) return -3;
        if (ev_sender < -1 || ev_sender > 1) return -3;
        if (ev_win < -1 || ev_win > 1) return -3;
        if (!is_unix_sec(ev_at)) return -3;
    }

    if (!is_unix_sec(now)) return -1;
    if (obj_win < MIN_OBJ_WIN || obj_win > MAX_OBJ_WIN) return -4;

    if (mutual_cancel != -1 && seller_conf != -1) return -2;
    if (marked_paid != -1 && marked_paid > now) return -1;
    if (seller_conf != -1 && seller_conf > now) return -1;
    if (mutual_cancel != -1 && mutual_cancel > now) return -1;
    if (has_ev == 1 && ev_at > now) return -3;

    /* Immediate decisions */
    if (mutual_cancel != -1) return 1;
    if (seller_conf != -1) return 2;

    int auth_signal = (has_ev == 1)
        && is_authoritative(ev_src)
        && (ev_st == 0 || ev_st == 1);

    if (marked_paid == -1 && now >= deadline && !auth_signal) return 3;

    if (has_ev != 1 || !is_authoritative(ev_src)) return 0;

    int code = 0;
    if (ev_st == 0
        && ev_obs == expected_amt
        && ev_recip == 1
        && ev_sender == 1
        && ev_win == 1) {
        code = 4;
    } else if (ev_st == 1
        && ev_obs == expected_amt
        && ev_recip == 1
        && ev_sender == 1
        && ev_win == 1) {
        code = 5;
    }
    if (code == 0) return 0;

    if (now > MAX_SAFE_INT - obj_win) return -1;
    return code;
}

static int run_selftest(void) {
    struct { i64 req[20]; int exp; } tests[] = {
        /* 1. INVALID_INPUT: caseId <= 0 */
        {{0, 10, 100, 200, 50000, 1000, -1, -1, -1, 1500, 1200, 0, 1, 0, 50000, 50000, 1, 1, 1, 900}, -1},
        /* 2. INVALID_INPUT: buyer == seller */
        {{1, 10, 100, 100, 50000, 1000, -1, -1, -1, 1500, 1200, 0, 1, 0, 50000, 50000, 1, 1, 1, 900}, -1},
        /* 3. INVALID_INPUT: expectedAmountMinor <= 0 */
        {{1, 10, 100, 200, 0, 1000, -1, -1, -1, 1500, 1200, 0, 1, 0, 50000, 50000, 1, 1, 1, 900}, -1},
        /* 4. INVALID_INPUT: markedPaidAt > now */
        {{1, 10, 100, 200, 50000, 1000, 2000, -1, -1, 1500, 1200, 0, 1, 0, 50000, 50000, 1, 1, 1, 900}, -1},
        /* 5. CONFLICTING_FACTS */
        {{1, 10, 100, 200, 50000, 1000, -1, 1000, 1100, 1500, 1200, 0, 1, 0, 50000, 50000, 1, 1, 1, 900}, -2},
        /* 6. INVALID_POLICY: window too short */
        {{1, 10, 100, 200, 50000, 1000, -1, -1, -1, 1500, 59, 0, 1, 0, 50000, 50000, 1, 1, 1, 900}, -4},
        /* 7. INVALID_POLICY: window too long */
        {{1, 10, 100, 200, 50000, 1000, -1, -1, -1, 1500, 86401, 0, 1, 0, 50000, 50000, 1, 1, 1, 900}, -4},
        /* 8. INVALID_EVIDENCE: bad source */
        {{1, 10, 100, 200, 50000, 1000, -1, -1, -1, 1500, 1200, 1, 9, 0, 50000, 50000, 1, 1, 1, 900}, -3},
        /* 9. INVALID_EVIDENCE: expected mismatch */
        {{1, 10, 100, 200, 50000, 1000, -1, -1, -1, 1500, 1200, 1, 1, 0, 49999, 50000, 1, 1, 1, 900}, -3},
        /* 10. INVALID_EVIDENCE: observedAt > now */
        {{1, 10, 100, 200, 50000, 1000, -1, -1, -1, 1500, 1200, 1, 1, 0, 50000, 50000, 1, 1, 1, 1600}, -3},
        /* 11. mutual_cancellation -> 1 */
        {{1, 10, 100, 200, 50000, 1000, -1, -1, 1200, 1500, 1200, 0, 1, 0, 50000, 50000, 1, 1, 1, 900}, 1},
        /* 12. seller_confirmed_payment -> 2 */
        {{1, 10, 100, 200, 50000, 1000, -1, 1200, -1, 1500, 1200, 0, 1, 0, 50000, 50000, 1, 1, 1, 900}, 2},
        /* 13. payment_window_expired_unpaid -> 3 */
        {{1, 10, 100, 200, 50000, 1000, -1, -1, -1, 1000, 1200, 0, 1, 0, 50000, 50000, 1, 1, 1, 900}, 3},
        /* 14. auth signal with mismatched recipient blocks timeout refund AND release -> 0 */
        {{1, 10, 100, 200, 50000, 1000, -1, -1, -1, 2000, 1200, 1, 1, 0, 50000, 50000, 0, 1, 1, 900}, 0},
        /* 15. ai_extraction NEVER blocks unpaid timeout -> 3 */
        {{1, 10, 100, 200, 50000, 1000, -1, -1, -1, 2000, 1200, 1, 4, 0, 50000, 50000, 1, 1, 1, 900}, 3},
        /* 16. bank_api settled -> 4 */
        {{1, 10, 100, 200, 50000, 1000, 900, -1, -1, 2000, 1200, 1, 1, 0, 50000, 50000, 1, 1, 1, 900}, 4},
        /* 17. payment_provider reversed -> 5 */
        {{1, 10, 100, 200, 50000, 1000, 900, -1, -1, 2000, 1200, 1, 2, 1, 50000, 50000, 1, 1, 1, 900}, 5},
        /* 18. now + objectionWindowSec > MAX_SAFE_INTEGER -> -1 */
        {{1, 10, 100, 200, 50000, 1000, 900, -1, -1, 9007199254740990LL, 60, 1, 1, 0, 50000, 50000, 1, 1, 1, 900}, -1},
    };
    int n = (int)(sizeof(tests) / sizeof(tests[0]));
    int passed = 0;
    for (int i = 0; i < n; i++) {
        if (eval_dispute_rules(tests[i].req) == tests[i].exp) passed++;
    }
    if (passed == n) {
        write_str(1, "{\"ok\":true,\"selftest\":");
        write_i64(1, n);
        write_str(1, "}\n");
        return 0;
    }
    write_str(1, "{\"ok\":false,\"selftest_passed\":");
    write_i64(1, passed);
    write_str(1, "}\n");
    return 1;
}

int gs_main(long argc, char **argv) {
    if (argc == 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 22 && str_eq(argv[1], "--eval")) {
        i64 req[20];
        for (int i = 0; i < 20; i++) {
            if (!parse_i64(argv[2 + i], &req[i])) {
                write_str(1, "{\"ok\":false,\"error\":\"parse_error\",\"code\":-1}\n");
                return 2;
            }
        }
        int code = eval_dispute_rules(req);
        if (code < 0) {
            write_str(1, "{\"ok\":false,\"code\":");
            write_i64(1, code);
            write_str(1, "}\n");
            return 2;
        }
        write_str(1, "{\"ok\":true,\"code\":");
        write_i64(1, code);
        write_str(1, "}\n");
        return 0;
    }
    write_str(2, "usage: gs_greenchat_dispute_rules.elf --selftest | --eval <20 i64 args>\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile (
        "xor %rbp, %rbp\n"
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %rax, %rdi\n"
        "mov $60, %eax\n"
        "syscall\n"
    );
}
