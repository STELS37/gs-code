/* Standalone zero-libc ELF64 GreenChat Batch 5 validator bundle.
 * Contracts:
 *   1. sched-eval      (integration/greenchat/p2p-merchant-schedule.gs)
 *   2. tz-check        (integration/greenchat/p2p-merchant-schedule.gs)
 *   3. yield-retention (integration/greenchat/yield-margin-retention.gs)
 *   4. yield-deploy    (integration/greenchat/yield-policy.gs)
 *   5. yield-apr       (integration/greenchat/yield-policy.gs)
 *   6. yield-settle    (integration/greenchat/yield-policy.gs)
 *   7. yield-borrow    (integration/greenchat/yield-policy.gs)
 *
 * Links /srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s.
 */

typedef signed long i64;
typedef unsigned long u64;
typedef unsigned char u8;

static inline i64 sys_write(int fd, const char *buf, u64 len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(1UL), "D"((u64)fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static inline __attribute__((noreturn)) void sys_exit(int code) {
    __asm__ volatile(
        "syscall"
        :
        : "a"(60UL), "D"((u64)code)
        : "rcx", "r11", "memory"
    );
    __builtin_unreachable();
}

static u64 c_strlen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int c_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(int fd, const char *s) {
    (void)sys_write(fd, s, c_strlen(s));
}

static void write_u64(int fd, u64 v) {
    char buf[32];
    int i = 31;
    buf[i] = 0;
    if (v == 0) {
        buf[--i] = '0';
    } else {
        while (v > 0) {
            buf[--i] = (char)('0' + (v % 10UL));
            v /= 10UL;
        }
    }
    (void)sys_write(fd, buf + i, (u64)(31 - i));
}

static void write_i64(int fd, i64 v) {
    if (v < 0) {
        char m = '-';
        (void)sys_write(fd, &m, 1);
        write_u64(fd, (u64)(-(v + 1)) + 1UL);
    } else {
        write_u64(fd, (u64)v);
    }
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    u64 i = 0;
    if (s[i] == '-') {
        neg = 1;
        i++;
    }
    if (!s[i]) return 0;
    u64 acc = 0;
    u64 limit = neg ? (9223372036854775807UL + 1UL) : 9223372036854775807UL;
    while (s[i]) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        u64 d = (u64)(c - '0');
        if (acc > (limit - d) / 10UL) return 0;
        acc = acc * 10UL + d;
        i++;
    }
    if (neg) {
        if (acc == (9223372036854775807UL + 1UL)) {
            *out = (i64)(-9223372036854775807L - 1L);
        } else {
            *out = -(i64)acc;
        }
    } else {
        *out = (i64)acc;
    }
    return 1;
}

static i64 i64_min(i64 a, i64 b) { return a < b ? a : b; }
static i64 i64_max(i64 a, i64 b) { return a > b ? a : b; }

static int is_ascii_ws(u8 c) {
    return c == 9 || c == 10 || c == 11 || c == 12 || c == 13 || c == 32;
}
static int is_digit(u8 c) { return c >= '0' && c <= '9'; }
static int is_sign(u8 c) { return c == '+' || c == '-'; }
static u8 ascii_lower(u8 c) { return (c >= 'A' && c <= 'Z') ? (u8)(c + 32) : c; }

static int is_numeric_offset(const u8 *s, u64 st, u64 m) {
    if (m == 3) {
        return is_sign(s[st]) && is_digit(s[st + 1]) && is_digit(s[st + 2]);
    }
    if (m == 5) {
        return is_sign(s[st]) && is_digit(s[st + 1]) && is_digit(s[st + 2]) &&
               is_digit(s[st + 3]) && is_digit(s[st + 4]);
    }
    if (m == 6) {
        return is_sign(s[st]) && is_digit(s[st + 1]) && is_digit(s[st + 2]) &&
               s[st + 3] == ':' && is_digit(s[st + 4]) && is_digit(s[st + 5]);
    }
    return 0;
}

static int is_etc_gmt_offset(const u8 *s, u64 st, u64 m) {
    if (m != 9 && m != 10) return 0;
    return ascii_lower(s[st]) == 'e' &&
           ascii_lower(s[st + 1]) == 't' &&
           ascii_lower(s[st + 2]) == 'c' &&
           s[st + 3] == '/' &&
           ascii_lower(s[st + 4]) == 'g' &&
           ascii_lower(s[st + 5]) == 'm' &&
           ascii_lower(s[st + 6]) == 't' &&
           is_sign(s[st + 7]) &&
           is_digit(s[st + 8]) &&
           (m == 9 || is_digit(s[st + 9]));
}

/* 1. tz-check */
static void cmd_tz_check(int argc, char **argv) {
    if (argc != 3) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    const u8 *s = (const u8 *)argv[2];
    u64 n = c_strlen(argv[2]);
    if (n == 0 || n > 80) {
        write_str(1, "-1\n");
        sys_exit(0);
    }
    u64 st = 0;
    while (st < n && is_ascii_ws(s[st])) st++;
    if (st >= n) {
        write_str(1, "-1\n");
        sys_exit(0);
    }
    u64 en = n;
    while (en > st && is_ascii_ws(s[en - 1])) en--;
    u64 m = en - st;
    if (m == 0 || is_numeric_offset(s, st, m) || is_etc_gmt_offset(s, st, m)) {
        write_str(1, "-1\n");
        sys_exit(0);
    }
    write_u64(1, st * 256UL + en);
    write_str(1, "\n");
    sys_exit(0);
}

/* 2. sched-eval <count> <enabled> <weekday> <minute> [w s e ...] */
static void cmd_sched_eval(int argc, char **argv) {
    if (argc < 6) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 count = 0, enabled = 0, weekday = 0, minute = 0;
    if (!parse_i64(argv[2], &count) ||
        !parse_i64(argv[3], &enabled) ||
        !parse_i64(argv[4], &weekday) ||
        !parse_i64(argv[5], &minute)) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    if (count < 0 || count > 28 || argc != (int)(6 + count * 3) || (enabled != 0 && count == 0)) {
        write_str(1, "0\n");
        sys_exit(0);
    }
    i64 ws[28], ss[28], es[28];
    i64 prev_key = 0;
    for (i64 i = 0; i < count; i++) {
        if (!parse_i64(argv[6 + i * 3], &ws[i]) ||
            !parse_i64(argv[6 + i * 3 + 1], &ss[i]) ||
            !parse_i64(argv[6 + i * 3 + 2], &es[i])) {
            write_str(2, "ERR_INT\n");
            sys_exit(1);
        }
        i64 w = ws[i], s = ss[i], e = es[i];
        if (!(w >= 1 && w <= 7 && s >= 0 && s < 1440 && e >= 1 && e <= 1440 && s < e &&
              w * 2048L + s >= prev_key)) {
            write_str(1, "0\n");
            sys_exit(0);
        }
        prev_key = w * 2048L + e;
    }
    if (enabled == 0) {
        write_str(1, "1\n");
        sys_exit(0);
    }
    if (weekday < 1 || weekday > 7 || minute < 0 || minute >= 1440) {
        write_str(1, "0\n");
        sys_exit(0);
    }
    int hit = 0;
    for (i64 i = 0; i < count; i++) {
        if (ws[i] == weekday && minute >= ss[i] && minute < es[i]) {
            hit = 1;
            break;
        }
    }
    write_str(1, hit ? "3\n" : "2\n");
    sys_exit(0);
}

/* 3. yield-retention <r0..r17> */
static i64 stable_ratio_bp(i64 stable_twap, i64 eligible_aum) {
    if (eligible_aum <= 0 || eligible_aum > 100000000L || stable_twap < 0 || stable_twap > 100000000L) {
        return 0;
    }
    return i64_min(10000L, (stable_twap * 10000L) / eligible_aum);
}

static i64 cohort_published_apr_bp(i64 market_bp, i64 premium_bp, i64 vip_bp, i64 max_loyalty_bp,
                                   i64 advertised_bp, i64 pool_bp, i64 risk_bp, i64 margin_bp,
                                   i64 eligible_aum, i64 stable_twap) {
    i64 ratio = stable_ratio_bp(stable_twap, eligible_aum);
    i64 loyalty = (max_loyalty_bp * ratio) / 10000L;
    i64 competitive = market_bp + premium_bp + vip_bp + loyalty;
    i64 after_charges = i64_max(0L, pool_bp - risk_bp - margin_bp);
    i64 affordable = i64_min(advertised_bp, after_charges);
    return i64_min(competitive, affordable);
}

static i64 cohort_shortfall_bp(i64 market_bp, i64 premium_bp, i64 vip_bp, i64 max_loyalty_bp,
                               i64 advertised_bp, i64 pool_bp, i64 risk_bp, i64 margin_bp,
                               i64 eligible_aum, i64 stable_twap) {
    i64 ratio = stable_ratio_bp(stable_twap, eligible_aum);
    i64 loyalty = (max_loyalty_bp * ratio) / 10000L;
    i64 competitive = market_bp + premium_bp + vip_bp + loyalty;
    i64 after_charges = i64_max(0L, pool_bp - risk_bp - margin_bp);
    i64 affordable = i64_min(advertised_bp, after_charges);
    i64 published = i64_min(competitive, affordable);
    return i64_max(0L, competitive - published);
}

static i64 cohort_retained_aum(i64 as_of_sec, i64 max_age_sec, i64 eligible_aum,
                               i64 has_forecast, i64 retained_bp, i64 forecast_as_of) {
    if (has_forecast != 1 || eligible_aum < 0 || eligible_aum > 100000000L ||
        retained_bp < 0 || retained_bp > 10000L ||
        forecast_as_of > as_of_sec || (as_of_sec - forecast_as_of) > max_age_sec) {
        return 0;
    }
    return (eligible_aum * retained_bp) / 10000L;
}

static void cmd_yield_retention(int argc, char **argv) {
    if (argc != 20) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 r[18];
    for (int i = 0; i < 18; i++) {
        if (!parse_i64(argv[i + 2], &r[i])) {
            write_str(2, "ERR_INT\n");
            sys_exit(1);
        }
    }
    if (r[0] < 0 || r[0] > 100000000L ||
        r[1] < 0 || r[1] > 100000L || r[2] < 0 || r[2] > 100000L ||
        r[3] < 0 || r[3] > 100000L || r[4] < 0 || r[4] > 100000L ||
        r[5] < 0 || r[5] > 100000L || r[6] < 0 || r[6] > 10000L ||
        r[7] < 0 || r[7] > 100000L || r[8] < 1 || r[8] > 100000000L ||
        r[9] < 0 || r[9] > 100000L || r[10] < 0 || r[10] > 100000L ||
        r[11] < 0 || r[11] > 100000L || r[12] < 0 || r[12] > 100000000L ||
        r[13] < 0 || r[13] > 100000000L || r[14] < 0 || r[14] > 100000L ||
        r[15] < 0 || r[15] > 1L || r[16] < 0 || r[16] > 10000L ||
        r[17] < 0 || r[17] > 100000000L) {
        write_str(1, "-1 -1\n");
        sys_exit(1);
    }
    i64 as_of = r[0], mkt = r[1], pool_bp = r[2], risk_bp = r[3], margin_bp = r[4];
    i64 min_prem = r[5], min_ret = r[6], max_short = r[7], max_age = r[8];
    i64 prem_bp = r[9], adv_bp = r[10], max_loy = r[11], aum = r[12];
    i64 twap = r[13], vip_bp = r[14], has_fc = r[15], fc_ret = r[16], fc_as_of = r[17];

    i64 retained = cohort_retained_aum(as_of, max_age, aum, has_fc, fc_ret, fc_as_of);
    i64 published = cohort_published_apr_bp(mkt, prem_bp, vip_bp, max_loy, adv_bp, pool_bp, risk_bp, margin_bp, aum, twap);
    i64 shortfall = cohort_shortfall_bp(mkt, prem_bp, vip_bp, max_loy, adv_bp, pool_bp, risk_bp, margin_bp, aum, twap);
    i64 pool_yield = (retained * pool_bp) / 10000L;
    i64 user_reward = (retained * published) / 10000L;
    i64 risk_charge = (retained * risk_bp) / 10000L;
    i64 min_margin = (retained * margin_bp) / 10000L;
    i64 residual = i64_max(0L, pool_yield - user_reward - risk_charge);
    i64 port_ret_bp = (aum == 0) ? 10000L : ((retained * 10000L) / aum);
    i64 w_shortfall = (retained == 0) ? 0L : shortfall;

    i64 mask = 0;
    if (prem_bp < min_prem) mask += 1;
    if (has_fc == 0 && aum > 0) mask += 2;
    if (has_fc == 1 && fc_as_of > as_of) mask += 4;
    if (has_fc == 1 && fc_as_of <= as_of && (as_of - fc_as_of) > max_age) mask += 8;
    if (retained > 0 && residual < min_margin) mask += 16;
    if (port_ret_bp < min_ret) mask += 32;
    if (w_shortfall > max_short) mask += 64;
    if (aum == 0) mask += 128;

    write_i64(1, residual);
    write_str(1, " ");
    write_i64(1, mask);
    write_str(1, "\n");
    sys_exit(0);
}

/* 4. yield-deploy */
static void cmd_yield_deploy(int argc, char **argv) {
    if (argc != 7) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 liab = 0, pend = 0, strd = 0, oper = 0, fbp = 0;
    if (!parse_i64(argv[2], &liab) || !parse_i64(argv[3], &pend) ||
        !parse_i64(argv[4], &strd) || !parse_i64(argv[5], &oper) ||
        !parse_i64(argv[6], &fbp)) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    if (liab < 0 || liab > 100000000L || pend < 0 || pend > 100000000L ||
        strd < 0 || strd > 100000000L || oper < 0 || oper > 100000000L ||
        fbp < 0 || fbp > 10000L) {
        write_str(1, "-1\n");
        sys_exit(1);
    }
    i64 floor_res = (liab * fbp + 9999L) / 10000L;
    i64 wd_res = pend + strd + oper;
    i64 reserve = i64_min(liab, i64_max(floor_res, wd_res));
    write_i64(1, liab - reserve);
    write_str(1, "\n");
    sys_exit(0);
}

/* 5. yield-apr */
static void cmd_yield_apr(int argc, char **argv) {
    if (argc != 10) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 r[8];
    for (int i = 0; i < 8; i++) {
        if (!parse_i64(argv[i + 2], &r[i]) || r[i] < 0 || r[i] > 100000L) {
            write_str(1, "-1\n");
            sys_exit(1);
        }
    }
    i64 competitive = r[0] + r[1] + r[2] + r[3];
    i64 after_charges = i64_max(0L, r[5] - r[6] - r[7]);
    i64 affordable = i64_min(r[4], after_charges);
    write_i64(1, i64_min(competitive, affordable));
    write_str(1, "\n");
    sys_exit(0);
}

/* 6. yield-settle */
static void cmd_yield_settle(int argc, char **argv) {
    if (argc != 8) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 real = 0, tgt = 0, savail = 0, slim = 0, rshare = 0, pshare = 0;
    if (!parse_i64(argv[2], &real) || !parse_i64(argv[3], &tgt) ||
        !parse_i64(argv[4], &savail) || !parse_i64(argv[5], &slim) ||
        !parse_i64(argv[6], &rshare) || !parse_i64(argv[7], &pshare)) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    if (real < 0 || real > 100000000L || tgt < 0 || tgt > 100000000L ||
        savail < 0 || savail > 100000000L || slim < 0 || slim > 100000000L ||
        rshare < 0 || rshare > 10000L || pshare < 0 || pshare > 10000L ||
        rshare + pshare > 10000L) {
        write_str(1, "-1 -1\n");
        sys_exit(1);
    }
    i64 risk_res = (real * rshare) / 10000L;
    i64 min_plat = (real * pshare) / 10000L;
    i64 org_cap = real - risk_res - min_plat;
    i64 org_user = i64_min(tgt, org_cap);
    i64 rem_tgt = tgt - org_user;
    i64 draw = i64_min(rem_tgt, i64_min(savail, slim));
    write_i64(1, org_user + draw);
    write_str(1, " ");
    write_i64(1, real - risk_res - org_user);
    write_str(1, "\n");
    sys_exit(0);
}

/* 7. yield-borrow */
static void cmd_yield_borrow(int argc, char **argv) {
    if (argc != 8) {
        write_str(2, "ERR_ARGC\n");
        sys_exit(1);
    }
    i64 util = 0, opt = 0, base = 0, bef = 0, aft = 0, mx = 0;
    if (!parse_i64(argv[2], &util) || !parse_i64(argv[3], &opt) ||
        !parse_i64(argv[4], &base) || !parse_i64(argv[5], &bef) ||
        !parse_i64(argv[6], &aft) || !parse_i64(argv[7], &mx)) {
        write_str(2, "ERR_INT\n");
        sys_exit(1);
    }
    if (util < 0 || util > 10000L || opt <= 0 || opt >= 10000L ||
        base < 0 || base > 100000L || bef < 0 || bef > 100000L ||
        aft < 0 || aft > 100000L || mx < 0 || mx > 100000L) {
        write_str(1, "-1\n");
        sys_exit(1);
    }
    i64 raw = (util <= opt)
                  ? (base + (bef * util) / opt)
                  : (base + bef + (aft * (util - opt)) / (10000L - opt));
    write_i64(1, i64_min(raw, mx));
    write_str(1, "\n");
    sys_exit(0);
}

void c_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "ERR_CMD\n");
        sys_exit(1);
    }
    const char *cmd = argv[1];
    if (c_streq(cmd, "tz-check")) {
        cmd_tz_check(argc, argv);
    } else if (c_streq(cmd, "sched-eval")) {
        cmd_sched_eval(argc, argv);
    } else if (c_streq(cmd, "yield-retention")) {
        cmd_yield_retention(argc, argv);
    } else if (c_streq(cmd, "yield-deploy")) {
        cmd_yield_deploy(argc, argv);
    } else if (c_streq(cmd, "yield-apr")) {
        cmd_yield_apr(argc, argv);
    } else if (c_streq(cmd, "yield-settle")) {
        cmd_yield_settle(argc, argv);
    } else if (c_streq(cmd, "yield-borrow")) {
        cmd_yield_borrow(argc, argv);
    } else {
        write_str(2, "ERR_CMD\n");
        sys_exit(1);
    }
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "    xor %rbp, %rbp\n"
    "    mov (%rsp), %edi\n"
    "    lea 8(%rsp), %rsi\n"
    "    and $-16, %rsp\n"
    "    call c_main\n"
    "    mov %eax, %edi\n"
    "    mov $60, %eax\n"
    "    syscall\n"
);
