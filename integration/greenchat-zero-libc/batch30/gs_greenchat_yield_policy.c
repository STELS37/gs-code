/*
 * Standalone zero-libc ELF64 kernel for GreenChat yield_policy.ts
 * (batch30 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/yield-policy.gs.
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

static i64 deployable(i64 liab, i64 pend, i64 str, i64 op, i64 floor_bp) {
    if (liab < 0 || liab > 100000000 || pend < 0 || pend > 100000000 ||
        str < 0 || str > 100000000 || op < 0 || op > 100000000 ||
        floor_bp < 0 || floor_bp > 10000) return -1;
    i64 floor_res = (liab * floor_bp + 9999) / 10000;
    i64 wd_res = pend + str + op;
    i64 reserve = imin(liab, imax(floor_res, wd_res));
    return liab - reserve;
}

static i64 target_apr(i64 mkt, i64 prem, i64 vip, i64 loy, i64 adv, i64 pool, i64 risk, i64 margin) {
    if (mkt < 0 || mkt > 100000 || prem < 0 || prem > 100000 || vip < 0 || vip > 100000 ||
        loy < 0 || loy > 100000 || adv < 0 || adv > 100000 || pool < 0 || pool > 100000 ||
        risk < 0 || risk > 100000 || margin < 0 || margin > 100000) return -1;
    i64 comp = mkt + prem + vip + loy;
    i64 after_ch = imax(0, pool - risk - margin);
    i64 afford = imin(adv, after_ch);
    return imin(comp, afford);
}

static i64 settle_user(i64 real, i64 targ, i64 sm_avail, i64 sm_lim, i64 res_bp, i64 min_plat_bp) {
    if (real < 0 || real > 100000000 || targ < 0 || targ > 100000000 ||
        sm_avail < 0 || sm_avail > 100000000 || sm_lim < 0 || sm_lim > 100000000 ||
        res_bp < 0 || res_bp > 10000 || min_plat_bp < 0 || min_plat_bp > 10000 ||
        res_bp + min_plat_bp > 10000) return -1;
    i64 risk_res = (real * res_bp) / 10000;
    i64 min_plat = (real * min_plat_bp) / 10000;
    i64 org_cap = real - risk_res - min_plat;
    i64 org_user = imin(targ, org_cap);
    i64 rem = targ - org_user;
    i64 draw = imin(rem, imin(sm_avail, sm_lim));
    return org_user + draw;
}

static i64 settle_plat(i64 real, i64 targ, i64 res_bp, i64 min_plat_bp) {
    if (real < 0 || real > 100000000 || targ < 0 || targ > 100000000 ||
        res_bp < 0 || res_bp > 10000 || min_plat_bp < 0 || min_plat_bp > 10000 ||
        res_bp + min_plat_bp > 10000) return -1;
    i64 risk_res = (real * res_bp) / 10000;
    i64 min_plat = (real * min_plat_bp) / 10000;
    i64 org_cap = real - risk_res - min_plat;
    i64 org_user = imin(targ, org_cap);
    return real - risk_res - org_user;
}

static i64 borrow_apr(i64 util, i64 opt, i64 base, i64 bef, i64 aft, i64 max_bp) {
    if (util < 0 || util > 10000 || opt <= 0 || opt >= 10000 ||
        base < 0 || base > 100000 || bef < 0 || bef > 100000 ||
        aft < 0 || aft > 100000 || max_bp < 0 || max_bp > 100000) return -1;
    i64 raw = (util <= opt)
        ? (base + (bef * util) / opt)
        : (base + bef + (aft * (util - opt)) / (10000 - opt));
    return imin(raw, max_bp);
}

static int run_selftest(void) {
    if (deployable(10000, 500, 300, 200, 1500) != 8500) return 1;
    if (target_apr(400, 200, 100, 50, 900, 1000, 100, 100) != 750) return 1;
    if (settle_user(10000, 9000, 500, 300, 1000, 1000) != 8300) return 1;
    if (settle_plat(10000, 9000, 1000, 1000) != 1000) return 1;
    if (borrow_apr(5000, 8000, 200, 800, 5000, 4000) != 700) return 1;
    out_str("SELFTEST_OK=5/5\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) { out_str("ERR_USAGE\n"); return 2; }
    if (streq(argv[1], "--selftest")) return run_selftest();

    if (streq(argv[1], "deployable")) {
        i64 v[5];
        if (argc != 7) { out_str("ERR_ARGS\n"); return 2; }
        for (int i = 0; i < 5; i++) if (!parse_i64(argv[2+i], &v[i])) { out_str("ERR_ARGS\n"); return 2; }
        i64 r = deployable(v[0], v[1], v[2], v[3], v[4]);
        out_i64(r); out_str("\n"); return r < 0 ? 1 : 0;
    }
    if (streq(argv[1], "target-apr")) {
        i64 v[8];
        if (argc != 10) { out_str("ERR_ARGS\n"); return 2; }
        for (int i = 0; i < 8; i++) if (!parse_i64(argv[2+i], &v[i])) { out_str("ERR_ARGS\n"); return 2; }
        i64 r = target_apr(v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7]);
        out_i64(r); out_str("\n"); return r < 0 ? 1 : 0;
    }
    if (streq(argv[1], "settle-user")) {
        i64 v[6];
        if (argc != 8) { out_str("ERR_ARGS\n"); return 2; }
        for (int i = 0; i < 6; i++) if (!parse_i64(argv[2+i], &v[i])) { out_str("ERR_ARGS\n"); return 2; }
        i64 r = settle_user(v[0], v[1], v[2], v[3], v[4], v[5]);
        out_i64(r); out_str("\n"); return r < 0 ? 1 : 0;
    }
    if (streq(argv[1], "settle-plat")) {
        i64 v[4];
        if (argc != 6) { out_str("ERR_ARGS\n"); return 2; }
        for (int i = 0; i < 4; i++) if (!parse_i64(argv[2+i], &v[i])) { out_str("ERR_ARGS\n"); return 2; }
        i64 r = settle_plat(v[0], v[1], v[2], v[3]);
        out_i64(r); out_str("\n"); return r < 0 ? 1 : 0;
    }
    if (streq(argv[1], "borrow-apr")) {
        i64 v[6];
        if (argc != 8) { out_str("ERR_ARGS\n"); return 2; }
        for (int i = 0; i < 6; i++) if (!parse_i64(argv[2+i], &v[i])) { out_str("ERR_ARGS\n"); return 2; }
        i64 r = borrow_apr(v[0], v[1], v[2], v[3], v[4], v[5]);
        out_i64(r); out_str("\n"); return r < 0 ? 1 : 0;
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
