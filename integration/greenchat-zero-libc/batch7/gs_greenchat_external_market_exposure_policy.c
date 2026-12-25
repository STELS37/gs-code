/*
 * gs_greenchat_external_market_exposure_policy.c — Standalone zero-libc ELF64
 * pure-logic core for GreenChat external market exposure admission policy:
 *   Source: integration/greenchat/verify-external-market-exposure-policy.mjs
 *           (server/src/core/external_market_exposure_policy.ts)
 *
 * Links selfhost-pure-gs/runtime/gs_rt_{arena,fs,json,crypto}.s.
 * No libc, no dynamic linker, no heap allocations, no __udivti3.
 */

typedef unsigned long long u64;
typedef signed long long   i64;
typedef unsigned __int128  u128;

extern long gs_sys_write_all(long fd, const void *buf, unsigned long count);

static const u64 BPS = 10000ULL;
static const i64 MAX_STRESS_BP = 5000LL;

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

/* Zero-__udivti3 128-by-128 unsigned division returning quotient. */
static u128 u128_div(u128 num, u128 den) {
    if (den == 0) return 0;
    if (num <= 0xFFFFFFFFFFFFFFFFULL && den <= 0xFFFFFFFFFFFFFFFFULL) {
        return (u128)((u64)num / (u64)den);
    }
    u128 q = 0;
    u128 r = 0;
    for (int i = 127; i >= 0; i--) {
        r = (r << 1) | ((num >> i) & 1);
        if (r >= den) {
            r -= den;
            q |= ((u128)1 << i);
        }
    }
    return q;
}

static u128 ceil_div_u128(u128 value, u128 divisor) {
    if (value == 0) return 0;
    return u128_div(value - 1, divisor) + 1;
}

static u128 req_quote_reserve(u128 uncov, u128 p_base, u128 p_quote, u128 stress_bp) {
    if (uncov == 0) return 0;
    u128 num = uncov * p_quote * ((u128)BPS + stress_bp);
    u128 den = p_base * (u128)BPS;
    return ceil_div_u128(num, den);
}

typedef struct {
    int ok;
    int code;
    i64 req_after; /* -1 when sell_exceeds_liability */
} exp_res_t;

static exp_res_t eval_exposure(const i64 req[13]) {
    exp_res_t res = {0, -1, -1};

    i64 liab       = req[0];
    i64 back       = req[1];
    i64 dep        = req[2];
    i64 comm_this  = req[3];
    i64 comm_other = req[4];
    i64 p_base     = req[5];
    i64 p_quote    = req[6];
    i64 max_liab   = req[7];
    i64 util_bp    = req[8];
    i64 single_bp  = req[9];
    i64 stress_bp  = req[10];
    i64 side       = req[11];
    i64 intent     = req[12];

    if (liab < 0 || back < 0 || dep < 0 || comm_this < 0 || comm_other < 0) return res;
    if (p_base <= 0 || p_quote <= 0) return res;
    if (max_liab <= 0) return res;
    if (util_bp < 1 || util_bp > 10000) return res;
    if (single_bp < 1 || single_bp > 10000) return res;
    if (stress_bp < 0 || stress_bp > MAX_STRESS_BP) return res;
    if (single_bp > util_bp) return res;
    if (side != 0 && side != 1) return res;
    if (intent <= 0) return res;

    int selling = (side == 1);
    u128 liab_before = (u128)(u64)liab;
    u128 back_u = (u128)(u64)back;
    u128 dep_u = (u128)(u64)dep;
    u128 comm_this_u = (u128)(u64)comm_this;
    u128 comm_other_u = (u128)(u64)comm_other;
    u128 intent_u = (u128)(u64)intent;
    u128 p_base_u = (u128)(u64)p_base;
    u128 p_quote_u = (u128)(u64)p_quote;
    u128 stress_u = (u128)(u64)stress_bp;

    int sell_exceeds = selling && (intent_u > liab_before);
    u128 liab_after = selling
        ? (sell_exceeds ? liab_before : (liab_before - intent_u))
        : (liab_before + intent_u);

    u128 uncov_before = liab_before > back_u ? (liab_before - back_u) : 0;
    u128 uncov_after  = liab_after > back_u ? (liab_after - back_u) : 0;

    u128 req_before = req_quote_reserve(uncov_before, p_base_u, p_quote_u, stress_u);
    u128 req_after  = req_quote_reserve(uncov_after, p_base_u, p_quote_u, stress_u);

    u128 reserve_limit = u128_div(dep_u * (u128)(u64)util_bp, (u128)BPS);
    u128 single_limit  = u128_div(dep_u * (u128)(u64)single_bp, (u128)BPS);

    u128 additional = (!selling && req_after > comm_this_u) ? (req_after - comm_this_u) : 0;
    u128 target_this = selling
        ? (comm_this_u < req_after ? comm_this_u : req_after)
        : (req_after > comm_this_u ? req_after : comm_this_u);
    u128 total_after = comm_other_u + target_this;
    int covered_before = (comm_this_u >= req_before);

    res.ok = 1;
    res.req_after = (i64)(u64)req_after;

    if (selling) {
        if (sell_exceeds) {
            res.code = 10; /* sell_exceeds_liability */
            res.req_after = -1;
            return res;
        }
        res.code = 1; /* risk_reducing */
        return res;
    }

    if (liab_after > (u128)(u64)max_liab) { res.code = 11; return res; }
    if (!covered_before) { res.code = 12; return res; }
    if (comm_other_u + comm_this_u > reserve_limit) { res.code = 13; return res; }
    if (total_after > reserve_limit) { res.code = 14; return res; }
    if (additional > single_limit) { res.code = 15; return res; }
    res.code = 2; /* reserve_covered */
    return res;
}

static int run_selftest(void) {
    struct { i64 req[13]; int exp_ok; int exp_code; } tests[] = {
        /* 1. sell risk_reducing even when under-reserved */
        {{1000, 200, 10000, 0, 99999, 100, 250, 5000, 8000, 2000, 500, 1, 400}, 1, 1},
        /* 2. sell exact liability */
        {{1000, 200, 10000, 0, 0, 100, 250, 5000, 8000, 2000, 500, 1, 1000}, 1, 1},
        /* 3. sell_exceeds_liability */
        {{1000, 200, 10000, 0, 0, 100, 250, 5000, 8000, 2000, 500, 1, 1001}, 1, 10},
        /* 4. buy gross_liability_limit */
        {{4500, 4500, 100000, 0, 0, 100, 100, 5000, 8000, 5000, 0, 0, 501}, 1, 11},
        /* 5. buy current_exposure_under_reserved */
        {{1000, 0, 100000, 999, 0, 100, 100, 5000, 8000, 5000, 0, 0, 100}, 1, 12},
        /* 6. buy reserve_utilization_already_exceeded */
        {{1000, 0, 10000, 1000, 7001, 100, 100, 5000, 8000, 5000, 0, 0, 100}, 1, 13},
        /* 7. buy hedge_reserve_limit */
        {{1000, 0, 10000, 1000, 6500, 100, 100, 5000, 8000, 5000, 0, 0, 600}, 1, 14},
        /* 8. buy single_trade_reserve_limit */
        {{1000, 0, 10000, 1100, 0, 100, 100, 5000, 8000, 1000, 1000, 0, 1000}, 1, 15},
        /* 9. buy reserve_covered (ceil div + stressBp > 0) */
        {{1000, 500, 100000, 600, 1000, 100, 105, 5000, 8000, 2000, 500, 0, 500}, 1, 2},
        /* 10. buy fully backed */
        {{1000, 2000, 1000, 0, 0, 100, 500, 5000, 5000, 5000, 5000, 0, 1000}, 1, 2},
        /* 11. invalid: singleBp > utilBp */
        {{0, 0, 100, 0, 0, 10, 10, 100, 1000, 2000, 0, 0, 1}, 0, -1},
        /* 12. invalid: stressBp > 5000 */
        {{0, 0, 100, 0, 0, 10, 10, 100, 1000, 1000, 5001, 0, 1}, 0, -1},
    };
    int n = (int)(sizeof(tests) / sizeof(tests[0]));
    int passed = 0;
    for (int i = 0; i < n; i++) {
        exp_res_t r = eval_exposure(tests[i].req);
        if (r.ok == tests[i].exp_ok && r.code == tests[i].exp_code) passed++;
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
    if (argc == 15 && str_eq(argv[1], "--eval")) {
        i64 req[13];
        for (int i = 0; i < 13; i++) {
            if (!parse_i64(argv[2 + i], &req[i])) {
                write_str(1, "{\"ok\":false,\"code\":-1,\"requiredReserveAfter\":-1}\n");
                return 2;
            }
        }
        exp_res_t r = eval_exposure(req);
        if (!r.ok) {
            write_str(1, "{\"ok\":false,\"code\":-1,\"requiredReserveAfter\":-1}\n");
            return 2;
        }
        write_str(1, "{\"ok\":true,\"code\":");
        write_i64(1, r.code);
        write_str(1, ",\"requiredReserveAfter\":");
        write_i64(1, r.req_after);
        write_str(1, "}\n");
        return 0;
    }
    write_str(2, "usage: gs_greenchat_external_market_exposure_policy.elf --selftest | --eval <13 i64 args>\n");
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
