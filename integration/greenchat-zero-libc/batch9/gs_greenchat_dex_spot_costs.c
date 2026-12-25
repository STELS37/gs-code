/*
 * gs_greenchat_dex_spot_costs.c — Standalone zero-libc ELF64 pure-logic core
 * for GreenChat DEX spot cost certificate budgeting:
 *   Source: integration/greenchat/verify-dex-spot-costs.mjs
 *           (server/src/core/dex_spot_costs.ts)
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

static u64 fee_ceil_bps(u64 amount, u64 bp) {
    if (amount == 0 || bp == 0) return 0;
    u128 num = (u128)amount * (u128)bp;
    return (u64)u128_div_u64(num + (u128)(BPS - 1ULL), BPS);
}

static u64 ceil_ratio(u128 value, u64 numer, u64 denom) {
    u128 prod = value * (u128)numer;
    return (u64)u128_div_u64(prod + (u128)(denom - 1ULL), denom);
}

typedef struct {
    int ok;
    i64 total;
    i64 earmarked;
} cost_res_t;

static cost_res_t eval_dex_costs(const i64 req[20]) {
    cost_res_t res = {0, -1, -1};

    i64 buy_u         = req[0];
    i64 taker_bp      = req[1];
    i64 swap_gas      = req[2];
    i64 swap_max_fee  = req[3];
    i64 swap_extra    = req[4];
    i64 app_count     = req[5];
    i64 app0_gas      = req[6];
    i64 app0_max_fee  = req[7];
    i64 app0_extra    = req[8];
    i64 app1_gas      = req[9];
    i64 app1_max_fee  = req[10];
    i64 app1_extra    = req[11];
    i64 fail_res      = req[12];
    i64 val_nat       = req[13];
    i64 val_buy       = req[14];
    i64 infra_u       = req[15];
    i64 fixed_partner = req[16];
    i64 partner_bp    = req[17];
    i64 ear_bp        = req[18];
    i64 fee_class     = req[19];

    if (buy_u <= 0) return res;
    if (taker_bp < 0 || taker_bp >= 10000) return res;
    if (swap_gas <= 0 || swap_max_fee <= 0 || swap_extra < 0) return res;
    if (app_count < 0 || app_count > 2) return res;
    if (fail_res < 0 || val_nat <= 0 || val_buy <= 0) return res;
    if (infra_u < 0 || fixed_partner < 0) return res;
    if (partner_bp < 0 || partner_bp > 10000) return res;
    if (ear_bp < 0 || ear_bp > 10000) return res;
    if (partner_bp + ear_bp > 10000) return res;
    if (fee_class < 0 || fee_class > 3) return res;

    u128 swap_nat = (u128)(u64)swap_gas * (u128)(u64)swap_max_fee + (u128)(u64)swap_extra;
    u128 app_nat = 0;
    if (app_count >= 1) {
        if (app0_gas <= 0 || app0_max_fee <= 0 || app0_extra < 0) return res;
        app_nat += (u128)(u64)app0_gas * (u128)(u64)app0_max_fee + (u128)(u64)app0_extra;
    }
    if (app_count >= 2) {
        if (app1_gas <= 0 || app1_max_fee <= 0 || app1_extra < 0) return res;
        app_nat += (u128)(u64)app1_gas * (u128)(u64)app1_max_fee + (u128)(u64)app1_extra;
    }

    u64 net_u = ceil_ratio(swap_nat, (u64)val_buy, (u64)val_nat);
    u64 app_u = ceil_ratio(app_nat, (u64)val_buy, (u64)val_nat);
    u64 fail_u = ceil_ratio((u128)(u64)fail_res, (u64)val_buy, (u64)val_nat);

    u64 expected_fee = fee_ceil_bps((u64)buy_u, (u64)taker_bp);
    /* Canonical GCOIN split: toRevenue = floor(fee / 6), toFees = fee - toRevenue */
    u64 canon_earmark = (fee_class == 1) ? (expected_fee - (expected_fee / 6ULL)) : 0ULL;
    u64 alloc_earmark = fee_ceil_bps(expected_fee, (u64)ear_bp);
    u64 earmarked = (canon_earmark > alloc_earmark) ? canon_earmark : alloc_earmark;

    u64 partner_u = (u64)fixed_partner + fee_ceil_bps(expected_fee, (u64)partner_bp);
    u64 total = net_u + app_u + fail_u + (u64)infra_u + partner_u + earmarked;

    res.ok = 1;
    res.total = (i64)total;
    res.earmarked = (i64)earmarked;
    return res;
}

static int run_selftest(void) {
    struct { i64 req[20]; int exp_ok; i64 exp_ear; } tests[] = {
        /* 0: GCOIN canonical 5/6 earmark (fee=150 -> toFees=125) */
        {{15000, 100, 1000, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1}, 1, 125},
        /* 1: GCOIN allocated earmark (9000 bp) > canonical 5/6 */
        {{1000000, 150, 120000, 80, 0, 2, 50000, 80, 1000, 30000, 80, 500, 5000, 1000, 3000, 10, 20, 1000, 9000, 1}, 1, 13500},
        /* 2: invalid partnerBp + earBp > 10000 */
        {{1000000, 30, 150000, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1000, 2500, 0, 0, 6000, 4001, 0}, 0, -1},
        /* 3: invalid valNat == 0 */
        {{1000000, 30, 150000, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2500, 0, 0, 0, 0, 0}, 0, -1},
        /* 4: invalid takerBp == 10000 */
        {{1000000, 10000, 150000, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1000, 2500, 0, 0, 0, 0, 0}, 0, -1},
        /* 5: invalid bad feeAssetClass */
        {{1000000, 30, 150000, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1000, 2500, 0, 0, 0, 0, 4}, 0, -1},
        /* 6: invalid appCount > 2 */
        {{1000000, 30, 150000, 100, 0, 3, 1, 1, 0, 1, 1, 0, 0, 1000, 2500, 0, 0, 0, 0, 0}, 0, -1},
        /* 7: zero fees, ETH class */
        {{1000, 0, 100, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0}, 1, 0},
    };
    int n = (int)(sizeof(tests) / sizeof(tests[0]));
    int passed = 0;
    for (int i = 0; i < n; i++) {
        cost_res_t r = eval_dex_costs(tests[i].req);
        if (r.ok == tests[i].exp_ok && r.earmarked == tests[i].exp_ear) passed++;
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
                write_str(1, "{\"ok\":false,\"total\":-1,\"earmarked\":-1}\n");
                return 2;
            }
        }
        cost_res_t r = eval_dex_costs(req);
        if (!r.ok) {
            write_str(1, "{\"ok\":false,\"total\":-1,\"earmarked\":-1}\n");
            return 2;
        }
        write_str(1, "{\"ok\":true,\"total\":");
        write_i64(1, r.total);
        write_str(1, ",\"earmarked\":");
        write_i64(1, r.earmarked);
        write_str(1, "}\n");
        return 0;
    }
    write_str(2, "usage: gs_greenchat_dex_spot_costs.elf --selftest | --eval <20 i64 args>\n");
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
