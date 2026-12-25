/*
 * gs_greenchat_dex_spot_economics.c — Standalone zero-libc ELF64 pure-logic
 * core for GreenChat DEX spot economics gate:
 *   Source: integration/greenchat/verify-dex-spot-economics.mjs
 *           (server/src/core/dex_spot_economics.ts)
 *
 * Links selfhost-pure-gs/runtime/gs_rt_{arena,fs,json,crypto}.s.
 * No libc, no dynamic linker, no heap allocations, no __udivti3.
 */

typedef unsigned long long u64;
typedef signed long long   i64;
typedef unsigned __int128  u128;

extern long gs_sys_write_all(long fd, const void *buf, unsigned long count);

static const u64 BPS = 10000ULL;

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

/* Zero-__udivti3 128-by-64 unsigned division returning quotient. */
static u128 u128_div_u64(u128 num, u64 den) {
    if (den == 0) return 0;
    if (num <= 0xFFFFFFFFFFFFFFFFULL) {
        return (u128)((u64)num / den);
    }
    u128 q = 0;
    u128 r = 0;
    for (int i = 127; i >= 0; i--) {
        r = (r << 1) | ((num >> i) & 1);
        if (r >= (u128)den) {
            r -= (u128)den;
            q |= ((u128)1 << i);
        }
    }
    return q;
}

/* GreenChat money.fee(): ceil(amount * bp / 10000) */
static u64 fee_ceil_bps(u64 amount, u64 bp) {
    if (amount == 0 || bp == 0) return 0;
    u128 num = (u128)amount * (u128)bp;
    return (u64)u128_div_u64(num + (u128)(BPS - 1ULL), BPS);
}

typedef struct {
    int ok;
    int reason; /* 0..6, -1 invalid */
    int has_min_contrib;
    i64 min_contrib;
} dex_res_t;

static dex_res_t eval_dex_spot(const i64 req[19]) {
    dex_res_t res = {0, -1, 0, -1000000000LL};

    i64 buy_u       = req[0];
    i64 min_buy_u   = req[1];
    i64 q_obs       = req[2];
    i64 q_exp       = req[3];
    i64 now         = req[4];
    i64 taker_bp    = req[5];
    i64 target_bp   = req[6];
    i64 has_min_net = req[7];
    i64 min_net_buy = req[8];
    i64 has_budget  = req[9];
    i64 payer_code  = req[10];
    i64 c_obs       = req[11];
    i64 c_exp       = req[12];
    i64 net_u       = req[13];
    i64 app_u       = req[14];
    i64 fail_u      = req[15];
    i64 infra_u     = req[16];
    i64 part_u      = req[17];
    i64 ear_u       = req[18];

    if (buy_u <= 0 || min_buy_u <= 0 || min_buy_u > buy_u) return res;
    if (q_obs < 0 || q_exp < 0 || q_exp <= q_obs) return res;
    if (now < 0 || q_obs > now) return res;
    if (taker_bp < 0 || taker_bp >= 10000) return res;
    if (target_bp < 0 || target_bp >= 10000) return res;
    if (has_min_net != 0 && has_min_net != 1) return res;
    if (has_min_net == 1 && min_net_buy <= 0) return res;
    if (has_budget != 0 && has_budget != 1) return res;

    u64 min_fee_u = fee_ceil_bps((u64)min_buy_u, (u64)taker_bp);
    i64 min_net_out = (i64)min_buy_u - (i64)min_fee_u;
    u64 target_contrib_u = fee_ceil_bps((u64)buy_u, (u64)target_bp);

    i64 has_mc = 0;
    i64 mc = -1000000000LL;

    if (has_budget == 1) {
        if (c_obs < 0 || c_exp < 0 || c_exp <= c_obs) return res;
        if (payer_code != 0 && payer_code != 1) return res;
        if (net_u < 0 || app_u < 0 || fail_u < 0 || infra_u < 0 || part_u < 0 || ear_u < 0) return res;
        if (c_obs > now) return res;
        u128 total = (u128)(u64)net_u + (u128)(u64)app_u + (u128)(u64)fail_u
                   + (u128)(u64)infra_u + (u128)(u64)part_u + (u128)(u64)ear_u;
        u128 cust_native = (payer_code == 1)
            ? ((u128)(u64)net_u + (u128)(u64)app_u + (u128)(u64)fail_u)
            : 0;
        u128 plat_cost = total - cust_native;
        has_mc = 1;
        mc = (i64)((__int128)(u128)min_fee_u - (__int128)plat_cost);
    }

    int reason = 0;
    if (q_exp <= now) {
        reason = 1; /* quote_expired */
    } else if (min_net_out <= 0) {
        reason = 2; /* amount_too_small */
    } else if (has_min_net == 1 && min_net_out < min_net_buy) {
        reason = 3; /* customer_limit */
    } else if (has_budget == 0) {
        reason = 4; /* costs_unknown */
    } else if (c_exp <= now) {
        reason = 5; /* costs_expired */
    } else if (!has_mc || mc <= 0 || mc < (i64)target_contrib_u) {
        reason = 6; /* margin_below_target */
    }

    res.ok = 1;
    res.reason = reason;
    res.has_min_contrib = (int)has_mc;
    res.min_contrib = mc;
    return res;
}

static int run_selftest(void) {
    struct { i64 req[19]; int exp_ok; int exp_reason; } tests[] = {
        /* 0: eligible (platform payer) */
        {{1000000, 990000, 1000, 2000, 1500, 30, 3, 0, 0, 1, 0, 1000, 2000, 500, 200, 100, 100, 50, 50}, 1, 0},
        /* 1: eligible (customer payer) */
        {{1000000, 990000, 1000, 2000, 1500, 30, 3, 0, 0, 1, 1, 1000, 2000, 50000, 20000, 10000, 100, 50, 50}, 1, 0},
        /* 2: margin_below_target (platform payer) */
        {{1000000, 990000, 1000, 2000, 1500, 30, 3, 0, 0, 1, 0, 1000, 2000, 50000, 20000, 10000, 100, 50, 50}, 1, 6},
        /* 3: quote_expired */
        {{1000000, 990000, 1000, 1500, 1500, 30, 3, 0, 0, 1, 0, 1000, 2000, 10, 10, 10, 10, 10, 10}, 1, 1},
        /* 4: amount_too_small */
        {{100, 1, 1000, 2000, 1500, 1, 0, 0, 0, 1, 0, 1000, 2000, 0, 0, 0, 0, 0, 0}, 1, 2},
        /* 5: customer_limit */
        {{1000000, 990000, 1000, 2000, 1500, 30, 3, 1, 988000, 1, 0, 1000, 2000, 10, 10, 10, 10, 10, 10}, 1, 3},
        /* 6: costs_unknown */
        {{1000000, 990000, 1000, 2000, 1500, 30, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0}, 1, 4},
        /* 7: costs_expired */
        {{1000000, 990000, 1000, 2000, 1500, 30, 3, 0, 0, 1, 0, 1000, 1500, 10, 10, 10, 10, 10, 10}, 1, 5},
        /* 8: contrib == 0 with targetBp == 0 -> margin_below_target */
        {{10000, 10000, 1000, 2000, 1500, 10, 0, 0, 0, 1, 0, 1000, 2000, 10, 0, 0, 0, 0, 0}, 1, 6},
        /* 9: contrib == 1 with targetBp == 0 -> eligible */
        {{10000, 10000, 1000, 2000, 1500, 10, 0, 0, 0, 1, 0, 1000, 2000, 9, 0, 0, 0, 0, 0}, 1, 0},
        /* 10: invalid minBuy > buy */
        {{1000, 1001, 1000, 2000, 1500, 30, 3, 0, 0, 1, 0, 1000, 2000, 0, 0, 0, 0, 0, 0}, 0, -1},
        /* 11: invalid takerBp == 10000 */
        {{1000, 900, 1000, 2000, 1500, 10000, 3, 0, 0, 1, 0, 1000, 2000, 0, 0, 0, 0, 0, 0}, 0, -1},
        /* 12: invalid bad payer */
        {{1000, 900, 1000, 2000, 1500, 30, 3, 0, 0, 1, 2, 1000, 2000, 0, 0, 0, 0, 0, 0}, 0, -1},
    };
    int n = (int)(sizeof(tests) / sizeof(tests[0]));
    int passed = 0;
    for (int i = 0; i < n; i++) {
        dex_res_t r = eval_dex_spot(tests[i].req);
        if (r.ok == tests[i].exp_ok && r.reason == tests[i].exp_reason) passed++;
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
    if (argc == 21 && str_eq(argv[1], "--eval")) {
        i64 req[19];
        for (int i = 0; i < 19; i++) {
            if (!parse_i64(argv[2 + i], &req[i])) {
                write_str(1, "{\"ok\":false,\"reason\":-1,\"minContribution\":-1000000000}\n");
                return 2;
            }
        }
        dex_res_t r = eval_dex_spot(req);
        if (!r.ok) {
            write_str(1, "{\"ok\":false,\"reason\":-1,\"minContribution\":-1000000000}\n");
            return 2;
        }
        write_str(1, "{\"ok\":true,\"reason\":");
        write_i64(1, r.reason);
        write_str(1, ",\"minContribution\":");
        write_i64(1, r.min_contrib);
        write_str(1, "}\n");
        return 0;
    }
    write_str(2, "usage: gs_greenchat_dex_spot_economics.elf --selftest | --eval <19 i64 args>\n");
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
