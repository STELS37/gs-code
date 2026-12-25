/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-yield-margin-retention.mjs
 * Canonical GS source: integration/greenchat/yield-margin-retention.gs
 * Oracle: /srv/projects/green_chat/server/src/core/yield_margin_retention.ts
 *
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 * -ffreestanding -nostdlib -nostartfiles -static
 */

#include <stdint.h>
#include <stddef.h>

#define SYS_write   1
#define SYS_exit_g  231

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}

static size_t my_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int my_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; }
    return *a == *b;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }

static void write_i64(int fd, int64_t v) {
    char buf[32]; size_t n = 0; uint64_t u;
    if (v < 0) { buf[n++] = '-'; u = (uint64_t)(-(v + 1)) + 1u; } else { u = (uint64_t)v; }
    if (u == 0) buf[n++] = '0';
    else {
        char tmp[32]; size_t t = 0;
        while (u > 0) { tmp[t++] = (char)('0' + (u % 10u)); u /= 10u; }
        while (t > 0) buf[n++] = tmp[--t];
    }
    buf[n++] = '\n';
    sc3(SYS_write, fd, (long)buf, (long)n);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') { neg = 1; s++; }
    if (!*s) return 0;
    uint64_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        uint64_t d = (uint64_t)(*s - '0');
        if (v > (9223372036854775807ULL - d) / 10ULL) return 0;
        v = v * 10ULL + d;
        s++;
    }
    *out = neg ? ((v == 9223372036854775808ULL) ? (-9223372036854775807LL - 1LL) : -(int64_t)v) : (int64_t)v;
    return 1;
}

static int64_t ints_get(const int64_t *req, int len, int idx, int64_t defv) {
    return (idx < 0 || idx >= len) ? defv : req[idx];
}
static int64_t int_min(int64_t a, int64_t b) { return a < b ? a : b; }
static int64_t int_max(int64_t a, int64_t b) { return a > b ? a : b; }

static int valid_retention_inputs(const int64_t *req, int len) {
    if (len < 18) return 0;
    static const int64_t LO[18] = {0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0};
    static const int64_t HI[18] = {
        100000000LL, 100000, 100000, 100000, 100000, 100000, 10000, 100000, 100000000LL,
        100000, 100000, 100000, 100000000LL, 100000000LL, 100000, 1, 10000, 100000000LL
    };
    for (int i = 0; i < 18; i++) {
        int64_t v = ints_get(req, len, i, -1);
        if (v < LO[i] || v > HI[i]) return 0;
    }
    return 1;
}

static int64_t stable_ratio_bp(int64_t stable_twap, int64_t eligible_aum) {
    if (eligible_aum <= 0 || eligible_aum > 100000000LL || stable_twap < 0 || stable_twap > 100000000LL) return 0;
    return int_min(10000, (stable_twap * 10000LL) / eligible_aum);
}

static int64_t cohort_published_apr_bp(
    int64_t market_bp, int64_t premium_bp, int64_t vip_bp, int64_t max_loyalty_bp,
    int64_t advertised_bp, int64_t pool_bp, int64_t risk_bp, int64_t margin_bp,
    int64_t eligible_aum, int64_t stable_twap
) {
    int64_t ratio = stable_ratio_bp(stable_twap, eligible_aum);
    int64_t loyalty = (max_loyalty_bp * ratio) / 10000LL;
    int64_t competitive = market_bp + premium_bp + vip_bp + loyalty;
    int64_t after_charges = int_max(0, pool_bp - risk_bp - margin_bp);
    int64_t affordable = int_min(advertised_bp, after_charges);
    return int_min(competitive, affordable);
}

static int64_t cohort_shortfall_bp(
    int64_t market_bp, int64_t premium_bp, int64_t vip_bp, int64_t max_loyalty_bp,
    int64_t advertised_bp, int64_t pool_bp, int64_t risk_bp, int64_t margin_bp,
    int64_t eligible_aum, int64_t stable_twap
) {
    int64_t ratio = stable_ratio_bp(stable_twap, eligible_aum);
    int64_t loyalty = (max_loyalty_bp * ratio) / 10000LL;
    int64_t competitive = market_bp + premium_bp + vip_bp + loyalty;
    int64_t after_charges = int_max(0, pool_bp - risk_bp - margin_bp);
    int64_t affordable = int_min(advertised_bp, after_charges);
    int64_t published = int_min(competitive, affordable);
    return int_max(0, competitive - published);
}

static int64_t cohort_retained_aum(
    int64_t as_of_sec, int64_t max_age_sec, int64_t eligible_aum,
    int64_t has_forecast, int64_t retained_bp, int64_t forecast_as_of
) {
    if (has_forecast != 1 || eligible_aum < 0 || eligible_aum > 100000000LL ||
        retained_bp < 0 || retained_bp > 10000 ||
        forecast_as_of > as_of_sec || as_of_sec - forecast_as_of > max_age_sec) return 0;
    return (eligible_aum * retained_bp) / 10000LL;
}

static int64_t yield_retention_residual(const int64_t *req, int len) {
    if (!valid_retention_inputs(req, len)) return -1;
    int64_t retained = cohort_retained_aum(req[0], req[8], req[12], req[15], req[16], req[17]);
    int64_t published = cohort_published_apr_bp(req[1], req[9], req[14], req[11], req[10], req[2], req[3], req[4], req[12], req[13]);
    int64_t pool_yield = (retained * req[2]) / 10000LL;
    int64_t user_reward = (retained * published) / 10000LL;
    int64_t risk_charge = (retained * req[3]) / 10000LL;
    return int_max(0, pool_yield - user_reward - risk_charge);
}

static int64_t yield_retention_blocker_mask(const int64_t *req, int len) {
    if (!valid_retention_inputs(req, len)) return -1;
    int64_t as_of = req[0], pool_bp = req[2], risk_bp = req[3], margin_bp = req[4];
    int64_t min_prem = req[5], min_ret = req[6], max_short = req[7], max_age = req[8];
    int64_t prem_bp = req[9], aum = req[12], has_fc = req[15], fc_ret = req[16], fc_as_of = req[17];
    int64_t retained = cohort_retained_aum(as_of, max_age, aum, has_fc, fc_ret, fc_as_of);
    int64_t published = cohort_published_apr_bp(req[1], prem_bp, req[14], req[11], req[10], pool_bp, risk_bp, margin_bp, aum, req[13]);
    int64_t shortfall = cohort_shortfall_bp(req[1], prem_bp, req[14], req[11], req[10], pool_bp, risk_bp, margin_bp, aum, req[13]);
    int64_t pool_yield = (retained * pool_bp) / 10000LL;
    int64_t user_reward = (retained * published) / 10000LL;
    int64_t risk_charge = (retained * risk_bp) / 10000LL;
    int64_t min_margin = (retained * margin_bp) / 10000LL;
    int64_t residual = int_max(0, pool_yield - user_reward - risk_charge);
    int64_t port_ret_bp = (aum == 0) ? 10000 : (retained * 10000LL) / aum;
    int64_t w_shortfall = (retained == 0) ? 0 : shortfall;
    return (prem_bp < min_prem ? 1 : 0)
         + (has_fc == 0 && aum > 0 ? 2 : 0)
         + (has_fc == 1 && fc_as_of > as_of ? 4 : 0)
         + (has_fc == 1 && fc_as_of <= as_of && as_of - fc_as_of > max_age ? 8 : 0)
         + (retained > 0 && residual < min_margin ? 16 : 0)
         + (port_ret_bp < min_ret ? 32 : 0)
         + (w_shortfall > max_short ? 64 : 0)
         + (aum == 0 ? 128 : 0);
}

static int run_selftest(void) {
    int ok = 0;
    int64_t base[18] = {
        1000, 400, 900, 100, 150, 50, 7000, 50, 300,
        100, 800, 50, 100000, 50000, 50, 1, 8000, 950
    };
    /* retained=80000, ratio=5000, loyalty=25, comp=575, after_ch=650, aff=650, pub=575
     * pool_yield=7200, user_reward=4600, risk_charge=800 => residual=1800, min_margin=1200 => ok */
    if (yield_retention_residual(base, 18) == 1800) ok++;
    if (yield_retention_blocker_mask(base, 18) == 0) ok++;

    int64_t no_fc[18]; for (int i = 0; i < 18; i++) no_fc[i] = base[i];
    no_fc[15] = 0; /* missing forecast => b1(2) + b5(32) = 34 */
    if (yield_retention_blocker_mask(no_fc, 18) == 34) ok++;
    if (yield_retention_residual(no_fc, 18) == 0) ok++;

    if (ok == 4) { write_str(1, "SELFTEST_OK=4/4\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { write_str(2, "usage: --selftest | --residual <18 ints> | --blocker-mask <18 ints>\n"); return 2; }
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    int n = argc - 2; int64_t args[24];
    if (n > 24) return 2;
    for (int i = 0; i < n; i++) {
        if (!parse_i64(argv[2 + i], &args[i])) { write_str(2, "invalid_int\n"); return 2; }
    }
    if (my_streq(argv[1], "--residual")) { write_i64(1, yield_retention_residual(args, n)); return 0; }
    if (my_streq(argv[1], "--blocker-mask")) { write_i64(1, yield_retention_blocker_mask(args, n)); return 0; }
    write_str(2, "invalid_mode\n"); return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
