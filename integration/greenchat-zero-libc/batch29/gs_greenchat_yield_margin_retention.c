/*
 * Standalone zero-libc ELF64 kernel for GreenChat yield_margin_retention.ts
 * (batch29 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/yield-margin-retention.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out_str(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static void out_i64(i64 v) {
    char buf[32]; int i = 0;
    if (v < 0) { out_str("-"); v = -v; }
    u64 u = (u64)v;
    if (u == 0) buf[i++] = '0';
    else while (u > 0) { buf[i++] = (char)('0' + (u % 10)); u /= 10; }
    char rev[32];
    for (int j = 0; j < i; j++) rev[j] = buf[i - 1 - j];
    gs_sys_write_all(1, rev, (u64)i);
}
static int streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}
static int parse_i64(const char *s, i64 *out) {
    if (!s || !s[0]) return 0;
    int neg = 0; u64 i = 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return 0; }
    i64 v = 0;
    for (; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10 + (i64)(s[i] - '0');
    }
    *out = neg ? -v : v;
    return 1;
}

static i64 imin(i64 a, i64 b) { return a < b ? a : b; }
static i64 imax(i64 a, i64 b) { return a > b ? a : b; }

static int valid_retention_inputs(const i64 req[18]) {
    return req[0] >= 0 && req[0] <= 100000000
        && req[1] >= 0 && req[1] <= 100000
        && req[2] >= 0 && req[2] <= 100000
        && req[3] >= 0 && req[3] <= 100000
        && req[4] >= 0 && req[4] <= 100000
        && req[5] >= 0 && req[5] <= 100000
        && req[6] >= 0 && req[6] <= 10000
        && req[7] >= 0 && req[7] <= 100000
        && req[8] >= 1 && req[8] <= 100000000
        && req[9] >= 0 && req[9] <= 100000
        && req[10] >= 0 && req[10] <= 100000
        && req[11] >= 0 && req[11] <= 100000
        && req[12] >= 0 && req[12] <= 100000000
        && req[13] >= 0 && req[13] <= 100000000
        && req[14] >= 0 && req[14] <= 100000
        && req[15] >= 0 && req[15] <= 1
        && req[16] >= 0 && req[16] <= 10000
        && req[17] >= 0 && req[17] <= 100000000;
}

static i64 stable_ratio_bp(i64 stable_twap, i64 eligible_aum) {
    if (eligible_aum <= 0 || eligible_aum > 100000000 || stable_twap < 0 || stable_twap > 100000000) return 0;
    return imin(10000, (stable_twap * 10000) / eligible_aum);
}

static i64 cohort_published_apr_bp(
    i64 market_bp, i64 premium_bp, i64 vip_bp, i64 max_loyalty_bp,
    i64 advertised_bp, i64 pool_bp, i64 risk_bp, i64 margin_bp,
    i64 eligible_aum, i64 stable_twap
) {
    i64 ratio = stable_ratio_bp(stable_twap, eligible_aum);
    i64 loyalty = (max_loyalty_bp * ratio) / 10000;
    i64 competitive = market_bp + premium_bp + vip_bp + loyalty;
    i64 after_charges = imax(0, pool_bp - risk_bp - margin_bp);
    i64 affordable = imin(advertised_bp, after_charges);
    return imin(competitive, affordable);
}

static i64 cohort_shortfall_bp(
    i64 market_bp, i64 premium_bp, i64 vip_bp, i64 max_loyalty_bp,
    i64 advertised_bp, i64 pool_bp, i64 risk_bp, i64 margin_bp,
    i64 eligible_aum, i64 stable_twap
) {
    i64 ratio = stable_ratio_bp(stable_twap, eligible_aum);
    i64 loyalty = (max_loyalty_bp * ratio) / 10000;
    i64 competitive = market_bp + premium_bp + vip_bp + loyalty;
    i64 published = cohort_published_apr_bp(
        market_bp, premium_bp, vip_bp, max_loyalty_bp,
        advertised_bp, pool_bp, risk_bp, margin_bp, eligible_aum, stable_twap
    );
    return imax(0, competitive - published);
}

static i64 cohort_retained_aum(
    i64 as_of_sec, i64 max_age_sec, i64 eligible_aum,
    i64 has_forecast, i64 retained_bp, i64 forecast_as_of
) {
    if (has_forecast != 1 || eligible_aum < 0 || eligible_aum > 100000000 ||
        retained_bp < 0 || retained_bp > 10000 ||
        forecast_as_of > as_of_sec || as_of_sec - forecast_as_of > max_age_sec) {
        return 0;
    }
    return (eligible_aum * retained_bp) / 10000;
}

static void eval_retention(const i64 req[18], i64 *out_res, i64 *out_mask, i64 *out_pub, i64 *out_sf) {
    if (!valid_retention_inputs(req)) {
        *out_res = -1; *out_mask = -1; *out_pub = -1; *out_sf = -1; return;
    }
    i64 as_of = req[0], mkt = req[1], pool_bp = req[2], risk_bp = req[3], margin_bp = req[4];
    i64 min_prem = req[5], min_ret = req[6], max_short = req[7], max_age = req[8];
    i64 prem_bp = req[9], adv_bp = req[10], max_loy = req[11], aum = req[12], twap = req[13];
    i64 vip_bp = req[14], has_fc = req[15], fc_ret = req[16], fc_as_of = req[17];

    i64 retained = cohort_retained_aum(as_of, max_age, aum, has_fc, fc_ret, fc_as_of);
    i64 published = cohort_published_apr_bp(mkt, prem_bp, vip_bp, max_loy, adv_bp, pool_bp, risk_bp, margin_bp, aum, twap);
    i64 shortfall = cohort_shortfall_bp(mkt, prem_bp, vip_bp, max_loy, adv_bp, pool_bp, risk_bp, margin_bp, aum, twap);
    i64 pool_yield = (retained * pool_bp) / 10000;
    i64 user_reward = (retained * published) / 10000;
    i64 risk_charge = (retained * risk_bp) / 10000;
    i64 min_margin = (retained * margin_bp) / 10000;
    i64 residual = imax(0, pool_yield - user_reward - risk_charge);
    i64 port_ret_bp = (aum == 0) ? 10000 : (retained * 10000) / aum;
    i64 w_shortfall = (retained == 0) ? 0 : shortfall;

    i64 mask = 0;
    if (prem_bp < min_prem) mask |= 1;
    if (has_fc == 0 && aum > 0) mask |= 2;
    if (has_fc == 1 && fc_as_of > as_of) mask |= 4;
    if (has_fc == 1 && fc_as_of <= as_of && as_of - fc_as_of > max_age) mask |= 8;
    if (retained > 0 && residual < min_margin) mask |= 16;
    if (port_ret_bp < min_ret) mask |= 32;
    if (w_shortfall > max_short) mask |= 64;
    if (aum == 0) mask |= 128;

    *out_res = residual;
    *out_mask = mask;
    *out_pub = published;
    *out_sf = shortfall;
}

static int run_selftest(void) {
    /* Healthy cohort: zero blockers */
    i64 req[18] = {
        1000, 400, 1000, 100, 100, 100, 8000, 50, 300,
        200, 900, 100, 100000, 50000, 50, 1, 9000, 900
    };
    i64 res = 0, mask = 0, pub = 0, sf = 0;
    eval_retention(req, &res, &mask, &pub, &sf);
    if (mask != 0 || pub != 700 || sf != 0 || res <= 0) { out_str("SELFTEST_FAIL\n"); return 1; }
    /* Invalid cohort: max_age=0 */
    req[8] = 0;
    eval_retention(req, &res, &mask, &pub, &sf);
    if (res != -1 || mask != -1) { out_str("SELFTEST_FAIL\n"); return 1; }
    out_str("SELFTEST_OK=2/2\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { out_str("ERR_USAGE\n"); return 2; }
    if (streq(argv[1], "--selftest")) return run_selftest();
    if (streq(argv[1], "eval")) {
        if (argc != 20) { out_str("ERR_ARGS\n"); return 2; }
        i64 req[18];
        for (int i = 0; i < 18; i++) {
            if (!parse_i64(argv[2 + i], &req[i])) { out_str("ERR_ARGS\n"); return 2; }
        }
        i64 res = 0, mask = 0, pub = 0, sf = 0;
        eval_retention(req, &res, &mask, &pub, &sf);
        out_i64(res); out_str(","); out_i64(mask); out_str(",");
        out_i64(pub); out_str(","); out_i64(sf); out_str("\n");
        return (mask == -1) ? 1 : 0;
    }
    out_str("ERR_OP\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call gs_main\n"
        "mov %eax, %edi\n"
        "call gs_sys_exit_group\n"
    );
}
