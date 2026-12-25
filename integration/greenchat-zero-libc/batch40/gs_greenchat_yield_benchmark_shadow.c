/*
 * Standalone zero-libc ELF64 kernel for GreenChat yield_benchmark_shadow.ts
 * (batch40 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/yield-benchmark-shadow.gs.
 * Links gs_rt_arena.s, gs_rt_fs.s, gs_rt_proc.s.
 */
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out_str(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static void out_i64(i64 v) {
    if (v < 0) { out_str("-"); v = -v; }
    u64 u = (u64)v;
    char buf[32]; int i = 0;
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
    int neg = 0;
    u64 i = 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return 0; }
    u64 acc = 0;
    for (; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        if (acc > (9223372036854775807ULL - d) / 10ULL) return 0;
        acc = acc * 10ULL + d;
    }
    *out = neg ? -(i64)acc : (i64)acc;
    return 1;
}

static i64 i_min(i64 a, i64 b) { return a < b ? a : b; }
static i64 i_max(i64 a, i64 b) { return a > b ? a : b; }

static i64 row_blocker_mask(const i64 p[11]) {
    i64 as_of = p[0], obs = p[1], fetched = p[2];
    i64 max_age = p[3], max_lag = p[4], max_skew = p[5];
    i64 promo = p[6], cap = p[7], min_cap = p[8];
    i64 row_liq = p[9], pol_liq = p[10];
    if (as_of < 0 || obs < 0 || fetched < obs ||
        max_age < 0 || max_lag < 0 || max_skew < 0 ||
        cap < 0 || min_cap < 0 ||
        row_liq < 1 || row_liq > 3 || pol_liq < 0 || pol_liq > 3) {
        return -1;
    }
    i64 m = 0;
    if (obs > as_of + max_skew) m += 1;
    if (fetched > as_of + max_skew) m += 2;
    if (as_of >= obs && as_of - obs > max_age) m += 4;
    if (fetched - obs > max_lag) m += 8;
    if (promo != 0) m += 16;
    if (cap <= 0) m += 32;
    if (cap < min_cap) m += 64;
    if (pol_liq != 0 && row_liq != pol_liq) m += 128;
    return m;
}

static i64 readiness_mask(const i64 p[9]) {
    i64 sources = p[0], min_sources = p[1];
    i64 domains = p[2], min_domains = p[3];
    i64 max_spread = p[4], cnt = p[5];
    i64 a0 = p[6], a1 = p[7], a2 = p[8];
    if (sources < 0 || min_sources < 1 || domains < 0 || min_domains < 1 ||
        max_spread < 0 || max_spread > 100000 || cnt < 0 || cnt > 3 ||
        a0 < 0 || a0 > 100000 || a1 < 0 || a1 > 100000 || a2 < 0 || a2 > 100000) {
        return -1;
    }
    i64 b_src = sources < min_sources ? 1 : 0;
    i64 b_dom = domains < min_domains ? 2 : 0;
    i64 spread = 0;
    if (cnt == 2) spread = i_max(a0, a1) - i_min(a0, a1);
    else if (cnt == 3) spread = i_max(i_max(a0, a1), a2) - i_min(i_min(a0, a1), a2);
    i64 b_spr = (cnt >= 2 && spread > max_spread) ? 4 : 0;
    return b_src + b_dom + b_spr;
}

static int run_selftest(void) {
    i64 r_ok[11] = {1000, 990, 995, 60, 30, 10, 0, 1000, 500, 1, 1};
    i64 r_promo[11] = {1000, 990, 995, 60, 30, 10, 1, 1000, 500, 1, 1};
    if (row_blocker_mask(r_ok) != 0) return 1;
    if (row_blocker_mask(r_promo) != 16) return 1;
    i64 q_ok[9] = {3, 2, 2, 2, 50, 3, 400, 420, 450};
    i64 q_bad[9] = {1, 2, 1, 2, 50, 3, 400, 420, 480};
    if (readiness_mask(q_ok) != 0) return 1;
    if (readiness_mask(q_bad) != 7) return 1;
    out_str("SELFTEST_OK=4/4\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) return run_selftest();
    if (argc == 13 && streq(argv[1], "row")) {
        i64 p[11];
        for (int i = 0; i < 11; i++) {
            if (!parse_i64(argv[2 + i], &p[i])) { out_str("ERR_INT\n"); return 2; }
        }
        i64 m = row_blocker_mask(p);
        out_i64(m); out_str("\n");
        return m == 0 ? 0 : 1;
    }
    if (argc == 11 && streq(argv[1], "ready")) {
        i64 p[9];
        for (int i = 0; i < 9; i++) {
            if (!parse_i64(argv[2 + i], &p[i])) { out_str("ERR_INT\n"); return 2; }
        }
        i64 m = readiness_mask(p);
        out_i64(m); out_str("\n");
        return m == 0 ? 0 : 1;
    }
    out_str("ERR_USAGE\n");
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
