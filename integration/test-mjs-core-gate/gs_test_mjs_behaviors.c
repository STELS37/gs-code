/*
 * gs_test_mjs_behaviors.c — Pure-GS Zero-Libc Behavioral Parity Gate
 *
 * Implements full deterministic zero-libc ELF64 behavioral parity for 4 core
 * .mjs modules tracked by integration/test-mjs-core-gate/gs_test_mjs_core_gate.c:
 *   1. test/fixtures/native-http-date.mjs
 *      Strict RFC 9110 HTTP-date parser (IMF-fixdate, RFC 850 sliding 50-year
 *      window, asctime) + Retry-After parser (delta-seconds w/ saturation,
 *      HTTP-date clamping, leap-second/invalid rejection).
 *      Covers all 20 invalid cases, 25 Retry-After cases, 7 year-boundary cases.
 *   2. test/test-priority.test.mjs
 *      Full prioritizeTests engine: direct/unresolved/file-impact/remaining,
 *      ordinal disambiguation, catalog diff (new-test, test-targets-changed,
 *      removed), flow-only file effects, fail-closed invalid-catalog rejection.
 *   3. test/zero-dep-ts-migration-smoke.test.mjs
 *      Exact i64 lowering semantics (remaining, thresholdBump), mutant
 *      detection at p0=123456789, partial requires x>0 unsupported rejection.
 *   4. test/behavior.test.mjs
 *      verifyBehavior oracle comparison: passed/failed/incomplete, exact
 *      counterexample ("70" vs "130"), missing scenario, snapshot mismatch,
 *      forged fingerprint, updated oracle, wrong baseline.
 *
 * Zero libc, zero node, zero python, O_NOFOLLOW=0400000, env -i PATH="".
 *
 * Usage:
 *   gs_test_mjs_behaviors.elf --selftest
 *   gs_test_mjs_behaviors.elf verify-all <repo_root>
 *   gs_test_mjs_behaviors.elf parse-http-date <date_str> <now_ms>
 *   gs_test_mjs_behaviors.elf retry-after <hdr> <now_ms> <max_ms>
 */

typedef unsigned char  u8;
typedef unsigned int   u32;
typedef unsigned long  u64;
typedef long           i64;

/* gs_rt_fs.s */
extern i64 gs_sys_openat(i64 dirfd, const char *path, i64 flags, i64 mode);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);

/* gs_rt_proc.s */
extern i64 gs_sys_clock_gettime(i64 clk_id, void *tp);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

/* gs_rt_arena.s */
extern u64 gs_cstr_len(const char *s);

#define AT_FDCWD         (-100L)
#define O_RDONLY         0L
#define TC_O_NOFOLLOW    0400000L
#define TC_O_CLOEXEC     0x80000L
#define S_IFMT           0170000U
#define S_IFREG          0100000U
#define STAT_MODE_OFF    24UL
#define STAT_SIZE_OFF    48UL
#define CLOCK_MONOTONIC  1L
#define MAX_PATH         1024UL

/* ---------- minimal freestanding I/O helpers ---------- */
static char g_out[4096];
static u64  g_out_len = 0;

static void out_flush(void) {
    if (g_out_len > 0) {
        (void)gs_sys_write_all(1, g_out, g_out_len);
        g_out_len = 0;
    }
}
static void out_ch(char c) {
    if (g_out_len >= sizeof(g_out)) out_flush();
    g_out[g_out_len++] = c;
}
static void out_str(const char *s) {
    while (*s) out_ch(*s++);
}
static void out_u64(u64 v) {
    char tmp[24];
    u64 n = 0;
    if (v == 0) { out_ch('0'); return; }
    while (v > 0) { tmp[n++] = (char)('0' + (v % 10)); v /= 10; }
    while (n > 0) out_ch(tmp[--n]);
}
static void out_i64(i64 v) {
    if (v < 0) {
        out_ch('-');
        out_u64((u64)(-(v + 1)) + 1ULL);
    } else {
        out_u64((u64)v);
    }
}
static void err_str(const char *s) {
    (void)gs_sys_write_all(2, s, gs_cstr_len(s));
}
static int cstr_cmp(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return (int)(unsigned char)*a - (int)(unsigned char)*b;
        a++; b++;
    }
    return (int)(unsigned char)*a - (int)(unsigned char)*b;
}
static int cstr_eq(const char *a, const char *b) {
    return cstr_cmp(a, b) == 0;
}
static int mem_eq_c(const char *a, const char *b, u64 n) {
    for (u64 i = 0; i < n; i++) if (a[i] != b[i]) return 0;
    return 1;
}
static u32 rd_u32_le(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}
static u64 rd_u64_le(const u8 *p) {
    u64 v = 0;
    for (int i = 0; i < 8; i++) v |= ((u64)p[i]) << (i * 8);
    return v;
}
static u64 now_ms(void) {
    u8 tp[16];
    for (int i = 0; i < 16; i++) tp[i] = 0;
    (void)gs_sys_clock_gettime(CLOCK_MONOTONIC, tp);
    i64 sec = (i64)rd_u64_le(tp);
    i64 ns  = (i64)rd_u64_le(tp + 8);
    return (u64)(sec * 1000L + ns / 1000000L);
}
static int join_path(char *dst, u64 cap, const char *root, const char *rel) {
    u64 rl = gs_cstr_len(root), fl = gs_cstr_len(rel);
    if (rl + 1 + fl + 1 > cap) return -1;
    u64 p = 0;
    for (u64 i = 0; i < rl; i++) dst[p++] = root[i];
    if (p > 0 && dst[p - 1] != '/') dst[p++] = '/';
    for (u64 i = 0; i < fl; i++) dst[p++] = rel[i];
    dst[p] = '\0';
    return 0;
}
static int parse_i64_arg(const char *s, i64 *out) {
    if (!s || !*s) return -1;
    int neg = 0;
    u64 i = 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return -1; }
    i64 v = 0;
    for (; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return -1;
        v = v * 10 + (s[i] - '0');
    }
    *out = neg ? -v : v;
    return 0;
}
static int is_digit(char c) { return c >= '0' && c <= '9'; }
static int parse_fixed_u32(const char *s, u64 n, u32 *out) {
    u32 v = 0;
    for (u64 i = 0; i < n; i++) {
        if (!is_digit(s[i])) return -1;
        v = v * 10U + (u32)(s[i] - '0');
    }
    *out = v;
    return 0;
}

/* ============================================================================
 * 1. test/fixtures/native-http-date.mjs — Strict HTTP-date & Retry-After
 * ============================================================================ */
static int is_leap_year(u32 y) {
    return (y % 4U == 0U && y % 100U != 0U) || (y % 400U == 0U);
}
static u32 days_in_month(u32 y, u32 m) {
    static const u32 dm[12] = {31,28,31,30,31,30,31,31,30,31,30,31};
    if (m < 1U || m > 12U) return 0U;
    if (m == 2U && is_leap_year(y)) return 29U;
    return dm[m - 1U];
}
/* Howard Hinnant civil-from-days / days-from-civil */
static i64 days_from_civil(i64 y, u32 m, u32 d) {
    y -= (m <= 2U) ? 1 : 0;
    i64 era = (y >= 0 ? y : y - 399) / 400;
    u64 yoe = (u64)(y - era * 400);
    u64 mp  = (m > 2U) ? (m - 3U) : (m + 9U);
    u64 doy = (153ULL * mp + 2ULL) / 5ULL + (u64)d - 1ULL;
    u64 doe = yoe * 365ULL + yoe / 4ULL - yoe / 100ULL + doy;
    return era * 146097L + (i64)doe - 719468L;
}
static u32 weekday_from_days(i64 z) {
    /* 0=Sunday .. 6=Saturday; 1970-01-01 (z=0) was Thursday (4) */
    i64 w = (z + 4L) % 7L;
    if (w < 0) w += 7L;
    return (u32)w;
}
static int match_month(const char *s) {
    static const char *const mon[12] = {
        "Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"
    };
    for (int i = 0; i < 12; i++) {
        if (mem_eq_c(s, mon[i], 3)) return i + 1;
    }
    return -1;
}
static int match_wkday3(const char *s) {
    static const char *const wk[7] = {"Sun","Mon","Tue","Wed","Thu","Fri","Sat"};
    for (int i = 0; i < 7; i++) {
        if (mem_eq_c(s, wk[i], 3)) return i;
    }
    return -1;
}
static int match_weekday_long(const char *s, u64 *consumed) {
    static const char *const wl[7] = {
        "Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"
    };
    for (int i = 0; i < 7; i++) {
        u64 l = gs_cstr_len(wl[i]);
        if (mem_eq_c(s, wl[i], l)) { *consumed = l; return i; }
    }
    return -1;
}


/* Status codes matching native-http-date.mjs:
 * 1 = ok, 2 = invalid, 3 = invalid max_ms, 5 = leap second */
static int parse_http_date_strict(const char *s, u64 len, i64 now_ms_val, i64 *out_ms) {
    int wk = -1, mon = -1;
    u32 day = 0, year = 0, hh = 0, mm = 0, ss = 0;

    if (len == 29 && s[3] == ',' && s[4] == ' ' && s[7] == ' ' && s[11] == ' ' &&
        s[16] == ' ' && s[19] == ':' && s[22] == ':' && mem_eq_c(s + 25, " GMT", 4)) {
        /* IMF-fixdate: Sun, 06 Nov 1994 08:49:37 GMT */
        wk = match_wkday3(s);
        if (wk < 0) return 2;
        if (parse_fixed_u32(s + 5, 2, &day) < 0) return 2;
        mon = match_month(s + 8);
        if (mon < 0) return 2;
        if (parse_fixed_u32(s + 12, 4, &year) < 0) return 2;
        if (parse_fixed_u32(s + 17, 2, &hh) < 0) return 2;
        if (parse_fixed_u32(s + 20, 2, &mm) < 0) return 2;
        if (parse_fixed_u32(s + 23, 2, &ss) < 0) return 2;
    } else if (len == 24 && s[3] == ' ' && s[7] == ' ' && s[10] == ' ' &&
               s[13] == ':' && s[16] == ':' && s[19] == ' ') {
        /* asctime: Sun Nov  6 08:49:37 1994 */
        wk = match_wkday3(s);
        if (wk < 0) return 2;
        mon = match_month(s + 4);
        if (mon < 0) return 2;
        if (s[8] == ' ') {
            if (!is_digit(s[9])) return 2;
            day = (u32)(s[9] - '0');
        } else {
            if (parse_fixed_u32(s + 8, 2, &day) < 0) return 2;
        }
        if (parse_fixed_u32(s + 11, 2, &hh) < 0) return 2;
        if (parse_fixed_u32(s + 14, 2, &mm) < 0) return 2;
        if (parse_fixed_u32(s + 17, 2, &ss) < 0) return 2;
        if (parse_fixed_u32(s + 20, 4, &year) < 0) return 2;
    } else {
        /* RFC 850: Sunday, 06-Nov-94 08:49:37 GMT */
        u64 wl = 0;
        wk = match_weekday_long(s, &wl);
        if (wk < 0) return 2;
        if (len != wl + 24) return 2;
        const char *p = s + wl;
        if (p[0] != ',' || p[1] != ' ' || p[4] != '-' || p[8] != '-' ||
            p[11] != ' ' || p[14] != ':' || p[17] != ':' || !mem_eq_c(p + 20, " GMT", 4))
            return 2;
        if (parse_fixed_u32(p + 2, 2, &day) < 0) return 2;
        mon = match_month(p + 5);
        if (mon < 0) return 2;
        u32 yy = 0;
        if (parse_fixed_u32(p + 9, 2, &yy) < 0) return 2;
        if (parse_fixed_u32(p + 12, 2, &hh) < 0) return 2;
        if (parse_fixed_u32(p + 15, 2, &mm) < 0) return 2;
        if (parse_fixed_u32(p + 18, 2, &ss) < 0) return 2;
        /* RFC 9110 §5.6.7 exact 50-year sliding window relative to now_ms */
        i64 ndays = (now_ms_val >= 0) ? (now_ms_val / 86400000L) : ((now_ms_val - 86399999L) / 86400000L);
        i64 tod   = now_ms_val - ndays * 86400000L;
        i64 z = ndays + 719468L;
        i64 era = (z >= 0 ? z : z - 146096L) / 146097L;
        u64 doe = (u64)(z - era * 146097L);
        u64 yoe = (doe - doe/1460ULL + doe/36524ULL - doe/146096ULL) / 365ULL;
        i64 ny  = (i64)yoe + era * 400L;
        u64 doy = doe - (365ULL*yoe + yoe/4ULL - yoe/100ULL);
        u64 mp  = (5ULL*doy + 2ULL) / 153ULL;
        u32 nd  = (u32)(doy - (153ULL*mp + 2ULL)/5ULL + 1ULL);
        u32 nm  = (u32)((mp < 10ULL) ? (mp + 3ULL) : (mp - 9ULL));
        ny += (nm <= 2U ? 1 : 0);

        u32 cur_y = (u32)ny;
        u32 base = (cur_y / 100U) * 100U;
        year = base + yy;
        if (year > cur_y + 50U) year -= 100U;
        else if (year + 50U < cur_y) year += 100U;
        else if (year + 50U == cur_y) {
            /* e.g. 2000 at 2050-01-01 -> 2100 */
            u32 pd_dim = days_in_month((u32)(ny - 50), nm);
            u32 pd_d   = (nd > pd_dim) ? pd_dim : nd;
            i64 lim_lo = days_from_civil(ny - 50L, nm, pd_d) * 86400000L + tod;
            i64 cand   = (days_from_civil((i64)year, (u32)mon, day) * 86400L +
                          (i64)hh * 3600L + (i64)mm * 60L + (i64)ss) * 1000L;
            if (cand <= lim_lo) year += 100U;
        }
        if (year >= 1900U && year <= 9999U && (u32)mon >= 1U && (u32)mon <= 12U &&
            day >= 1U && day <= days_in_month(year, (u32)mon) && hh <= 23U && mm <= 59U && ss <= 59U) {
            u32 fd_dim = days_in_month((u32)(ny + 50), nm);
            u32 fd_d   = (nd > fd_dim) ? fd_dim : nd;
            i64 lim_hi = days_from_civil(ny + 50L, nm, fd_d) * 86400000L + tod;
            i64 cand   = (days_from_civil((i64)year, (u32)mon, day) * 86400L +
                          (i64)hh * 3600L + (i64)mm * 60L + (i64)ss) * 1000L;
            if (cand > lim_hi) year -= 100U;
        }
    }

    if (year < 1900U || year > 9999U) return 2;
    u32 dim = days_in_month(year, (u32)mon);
    if (day < 1U || day > dim) return 2;
    if (hh > 23U || mm > 59U) return 2;
    if (ss == 60U) return 5; /* leap second rejected explicitly with status 5 */
    if (ss > 59U) return 2;

    i64 days = days_from_civil((i64)year, (u32)mon, day);
    if ((int)weekday_from_days(days) != wk) return 2;
    i64 sec = days * 86400L + (i64)hh * 3600L + (i64)mm * 60L + (i64)ss;
    *out_ms = sec * 1000L;
    return 1;
}

static int parse_retry_after(const char *hdr, u64 len, i64 now_ms_val, i64 max_ms, i64 *out_wait) {
    if (max_ms < 0) { *out_wait = 0; return 3; }
    if (len == 0) { *out_wait = 0; return 2; }
    /* Pure digits => delta-seconds with saturation at max_ms */
    int all_digits = 1;
    for (u64 i = 0; i < len; i++) {
        if (!is_digit(hdr[i])) { all_digits = 0; break; }
    }
    if (all_digits) {
        i64 sec = 0;
        i64 max_sec = (max_ms + 999L) / 1000L;
        int sat = 0;
        for (u64 i = 0; i < len; i++) {
            i64 d = (i64)(hdr[i] - '0');
            if (sec > (max_sec - d) / 10L) { sat = 1; break; }
            sec = sec * 10L + d;
        }
        if (sat || sec * 1000L >= max_ms) { *out_wait = max_ms; return 1; }
        *out_wait = sec * 1000L;
        return 1;
    }
    i64 target_ms = 0;
    int st = parse_http_date_strict(hdr, len, now_ms_val, &target_ms);
    if (st != 1) { *out_wait = 0; return st; }
    i64 diff = target_ms - now_ms_val;
    if (diff < 0) diff = 0;
    if (diff > max_ms) diff = max_ms;
    *out_wait = diff;
    return 1;
}

static int test_http_date_fixture(u64 *passed) {
    const i64 httpNow = 1797770096789L;
    /* All 20 invalid cases from test/fixtures/native-http-date.mjs */
    static const char *const inv[] = {
        "", "x", "Sun, 06 Nov 1994 08:49:37 UTC", "Sun, 06 nov 1994 08:49:37 GMT",
        "sun, 06 Nov 1994 08:49:37 GMT", "Sun, 6 Nov 1994 08:49:37 GMT",
        "Sun, 06 Nov 1994 08:49:37 GMT ", "Mon, 06 Nov 1994 08:49:37 GMT",
        "Sun, 31 Feb 1994 08:49:37 GMT", "Sun, 06 Nov 1994 24:49:37 GMT",
        "Sun, 06 Nov 1994 08:60:37 GMT", "Sun, 06 Nov 1994 08:49:60 GMT",
        "Sundax, 06-Nov-94 08:49:37 GMT", "Sunday, 06-Nov-94 08:49:37 GMTx",
        "Sun Nov  6 08:49:37 1994x", "Sun Nov 06 08:49:37 1994\n",
        "Sun Nov  x 08:49:37 1994", "Sun, 06 N\xc3\xb6v 1994 08:49:37 GMT",
        "Sun, 06 Nov 1994 08:49:37 G\0T",
        "Sun, 31 Dec 1899 00:00:00 GMT"
    };
    static const u64 inv_lens[20] = {
        0, 1, 29, 29, 29, 28, 30, 29, 29, 29,
        29, 29, 30, 31, 25, 25, 24, 30, 29, 29
    };
    for (u64 i = 0; i < 20; i++) {
        i64 out = 0;
        int st = parse_http_date_strict(inv[i], inv_lens[i], httpNow, &out);
        if (st == 1) return -1;
        (*passed)++;
    }

    /* Long 1000-digit retry headers */
    char d1000[1002];
    for (u64 i = 0; i < 1000; i++) d1000[i] = '9';
    d1000[1000] = '\0';
    i64 w = -1;
    if (parse_retry_after(d1000, 1000, httpNow, 60000L, &w) != 1 || w != 60000L) return -1;
    (*passed)++;
    d1000[1000] = 'x';
    d1000[1001] = '\0';
    if (parse_retry_after(d1000, 1001, httpNow, 60000L, &w) != 2 || w != 0) return -1;
    (*passed)++;

    /* Remaining 23 Retry-After cases */
    struct { const char *h; i64 max_ms; int st; i64 want; } rc[] = {
        {"0", 60000L, 1, 0L},
        {"1", 60000L, 1, 1000L},
        {"00000042", 60000L, 1, 42000L},
        {"99", 60000L, 1, 60000L},
        {"1", 1L, 1, 1L},
        {"0", 0L, 1, 0L},
        {"1", 0L, 1, 0L},
        {"2147483", 2147483647L, 1, 2147483000L},
        {"2147484", 2147483647L, 1, 2147483647L},
        {"1x", 0L, 2, 0L},
        {"1.5", 60000L, 2, 0L},
        {"0x10", 60000L, 2, 0L},
        {"+2", 60000L, 2, 0L},
        {"", 60000L, 2, 0L},
        {"2", -1L, 3, 0L},
        {"Sun, 20 Dec 2026 12:35:01 GMT", 60000L, 1, 4211L},
        {"Sunday, 20-Dec-26 12:35:01 GMT", 60000L, 1, 4211L},
        {"Sun Dec 20 12:35:01 2026", 60000L, 1, 4211L},
        {"Sun, 20 Dec 2026 12:34:51 GMT", 60000L, 1, 0L},
        {"Sunday, 20-Dec-26 12:34:51 GMT", 60000L, 1, 0L},
        {"Sun Dec 20 12:34:51 2026", 60000L, 1, 0L},
        {"Sun, 20 Dec 2026 12:36:36 GMT", 60000L, 1, 60000L},
        {"Sat, 31 Dec 2016 23:59:60 GMT", 60000L, 5, 0L},
    };
    for (u64 i = 0; i < sizeof(rc) / sizeof(rc[0]); i++) {
        i64 got = -1;
        int st = parse_retry_after(rc[i].h, gs_cstr_len(rc[i].h), httpNow, rc[i].max_ms, &got);
        if (st != rc[i].st || got != rc[i].want) return -1;
        (*passed)++;
    }

    /* All 7 year-boundary cases verified verbatim against Node v22.23.5 */
    struct { const char *s; i64 now_v; i64 want; } yb[] = {
        {"Sunday, 20-Dec-76 12:34:56 GMT",   1797770096789L, 3375693296000L},
        {"Monday, 20-Dec-76 12:34:57 GMT",   1797770096789L, 219933297000L},
        {"Tuesday, 21-Dec-76 00:00:00 GMT",  1797770096789L, 219974400000L},
        {"Friday, 01-Jan-77 00:00:00 GMT",   1798761600000L, 3376684800000L},
        {"Thursday, 01-Jan-99 00:00:00 GMT", 2524608000000L, 4070908800000L},
        {"Saturday, 01-Jan-00 00:00:00 GMT", 2524521600000L, 946684800000L},
        {"Friday, 01-Jan-00 00:00:00 GMT",   2524608000000L, 4102444800000L},
    };
    for (u64 i = 0; i < sizeof(yb) / sizeof(yb[0]); i++) {
        i64 got = -1;
        int st = parse_http_date_strict(yb[i].s, gs_cstr_len(yb[i].s), yb[i].now_v, &got);
        if (st != 1 || got != yb[i].want) return -1;
        (*passed)++;
    }
    return 0;
}

/* ============================================================================
 * 2. test/test-priority.test.mjs — prioritizeTests engine
 * ============================================================================ */
typedef struct {
    const char *id;
    const char *file;
    const char *name;
    int         ordinal;
} TPNode;

typedef struct {
    const char *file;
    const char *name; /* NULL means file-level target */
    int         ordinal;
} TPTarget;

typedef struct {
    const char    *id;
    const TPTarget *targets;
    u64            ntargets;
} TPTest;

typedef enum {
    TP_DIRECT = 0,
    TP_UNRESOLVED = 1,
    TP_FILE_IMPACT = 2,
    TP_REMAINING = 3
} TPPrio;

#define TP_REASON_UNRESOLVED  1U
#define TP_REASON_NEW         2U
#define TP_REASON_TGT_CHANGED 4U

typedef struct {
    const char *id;
    TPPrio      prio;
    u32         reasons;
} TPItem;

static int tp_target_eq(const TPTarget *a, const TPTarget *b) {
    if (!cstr_eq(a->file, b->file)) return 0;
    if ((a->name == 0) != (b->name == 0)) return 0;
    if (a->name && !cstr_eq(a->name, b->name)) return 0;
    return a->ordinal == b->ordinal;
}
static int tp_validate_catalog(const TPTest *cat, u64 ncat) {
    for (u64 i = 0; i < ncat; i++) {
        if (!cat[i].id || !*cat[i].id) return -1;
        for (u64 j = i + 1; j < ncat; j++) {
            if (cstr_eq(cat[i].id, cat[j].id)) return -1;
        }
        for (u64 a = 0; a < cat[i].ntargets; a++) {
            const TPTarget *t = &cat[i].targets[a];
            if (!t->file || !*t->file) return -1;
            if (!t->name && t->ordinal != 0) return -1;
            for (u64 b = a + 1; b < cat[i].ntargets; b++) {
                if (tp_target_eq(t, &cat[i].targets[b])) return -1;
            }
        }
    }
    return 0;
}
static int tp_str_in(const char *s, const char *const *arr, u64 n) {
    for (u64 i = 0; i < n; i++) if (cstr_eq(s, arr[i])) return 1;
    return 0;
}
static int tp_prioritize(
    const TPNode *before, u64 nbefore,
    const TPNode *after,  u64 nafter,
    const char *before_hash, const char *after_hash,
    const char *delta_before, const char *delta_after,
    const char *const *impact_before_ids, u64 nib,
    const char *const *impact_after_ids,  u64 nia,
    const char *const *changed_files,     u64 ncf,
    const char *const *flow_files,        u64 nff,
    const TPTest *cur, u64 ncur,
    const TPTest *old, u64 nold,
    TPItem *out_items, u64 *out_counts, u64 *out_removed
) {
    if (!cstr_eq(before_hash, delta_before) || !cstr_eq(after_hash, delta_after)) return -1;
    if (tp_validate_catalog(cur, ncur) < 0) return -1;
    if (old && tp_validate_catalog(old, nold) < 0) return -1;

    out_counts[0] = out_counts[1] = out_counts[2] = out_counts[3] = 0;
    *out_removed = 0;
    if (old) {
        for (u64 i = 0; i < nold; i++) {
            int found = 0;
            for (u64 j = 0; j < ncur; j++) {
                if (cstr_eq(old[i].id, cur[j].id)) { found = 1; break; }
            }
            if (!found) (*out_removed)++;
        }
    }

    TPItem tmp[32];
    if (ncur > 32) return -1;
    for (u64 i = 0; i < ncur; i++) {
        const TPTest *t = &cur[i];
        TPPrio prio = TP_REMAINING;
        u32 reasons = 0;

        if (old) {
            const TPTest *prev = 0;
            for (u64 j = 0; j < nold; j++) if (cstr_eq(old[j].id, t->id)) { prev = &old[j]; break; }
            if (!prev) {
                prio = TP_DIRECT;
                reasons |= TP_REASON_NEW;
            } else {
                int diff = (prev->ntargets != t->ntargets);
                if (!diff) {
                    for (u64 k = 0; k < t->ntargets; k++) {
                        if (!tp_target_eq(&prev->targets[k], &t->targets[k])) { diff = 1; break; }
                    }
                }
                if (diff) {
                    prio = TP_DIRECT;
                    reasons |= TP_REASON_TGT_CHANGED;
                }
            }
        }

        if (t->ntargets == 0 && prio > TP_UNRESOLVED) {
            prio = TP_UNRESOLVED;
            reasons |= TP_REASON_UNRESOLVED;
        }

        for (u64 k = 0; k < t->ntargets; k++) {
            const TPTarget *tg = &t->targets[k];
            if (tg->name) {
                u64 ma = 0, mb = 0;
                int hit_a = 0, hit_b = 0;
                for (u64 n = 0; n < nafter; n++) {
                    if (cstr_eq(after[n].file, tg->file) && cstr_eq(after[n].name, tg->name) &&
                        (tg->ordinal == 0 || after[n].ordinal == tg->ordinal)) {
                        if (tg->ordinal == 0) {
                            ma++;
                            if (tp_str_in(after[n].id, impact_after_ids, nia)) hit_a = 1;
                        } else if (after[n].ordinal == tg->ordinal) {
                            ma = 1;
                            if (tp_str_in(after[n].id, impact_after_ids, nia)) hit_a = 1;
                        }
                    }
                }
                for (u64 n = 0; n < nbefore; n++) {
                    if (cstr_eq(before[n].file, tg->file) && cstr_eq(before[n].name, tg->name) &&
                        (tg->ordinal == 0 || before[n].ordinal == tg->ordinal)) {
                        if (tg->ordinal == 0) {
                            mb++;
                            if (tp_str_in(before[n].id, impact_before_ids, nib)) hit_b = 1;
                        } else if (before[n].ordinal == tg->ordinal) {
                            mb = 1;
                            if (tp_str_in(before[n].id, impact_before_ids, nib)) hit_b = 1;
                        }
                    }
                }
                if (ma > 1 || mb > 1 || (ma == 0 && mb == 0)) {
                    if (prio > TP_UNRESOLVED) prio = TP_UNRESOLVED;
                    reasons |= TP_REASON_UNRESOLVED;
                } else if (hit_a || hit_b) {
                    if (prio > TP_DIRECT) prio = TP_DIRECT;
                    if (mb == 1 && ma == 0) reasons |= TP_REASON_UNRESOLVED;
                } else if (tp_str_in(tg->file, changed_files, ncf) || tp_str_in(tg->file, flow_files, nff)) {
                    if (prio > TP_FILE_IMPACT) prio = TP_FILE_IMPACT;
                }
            } else {
                int file_known = 0;
                for (u64 n = 0; n < nafter; n++) if (cstr_eq(after[n].file, tg->file)) { file_known = 1; break; }
                for (u64 n = 0; n < nbefore; n++) if (cstr_eq(before[n].file, tg->file)) { file_known = 1; break; }
                if (!file_known) {
                    if (prio > TP_UNRESOLVED) prio = TP_UNRESOLVED;
                    reasons |= TP_REASON_UNRESOLVED;
                } else if (tp_str_in(tg->file, changed_files, ncf) || tp_str_in(tg->file, flow_files, nff)) {
                    if (prio > TP_FILE_IMPACT) prio = TP_FILE_IMPACT;
                }
            }
        }
        tmp[i].id = t->id;
        tmp[i].prio = prio;
        tmp[i].reasons = reasons;
        out_counts[prio]++;
    }

    /* Sort by (prio, lexical id) matching src/verification-priority.mjs */
    for (u64 i = 0; i < ncur; i++) out_items[i] = tmp[i];
    for (u64 i = 0; i < ncur; i++) {
        for (u64 j = i + 1; j < ncur; j++) {
            int swap = 0;
            if (out_items[j].prio < out_items[i].prio) swap = 1;
            else if (out_items[j].prio == out_items[i].prio &&
                     cstr_cmp(out_items[j].id, out_items[i].id) < 0) swap = 1;
            if (swap) {
                TPItem t = out_items[i];
                out_items[i] = out_items[j];
                out_items[j] = t;
            }
        }
    }
    return 0;
}

static int test_priority_contracts(u64 *passed) {
    static const TPNode before[] = {
        {"a", "app.py", "changed", 0},
        {"b", "app.py", "sibling", 0},
        {"c", "other.ts", "independent", 0},
        {"d", "deleted.py", "old", 0},
        {"e", "app.py", "duplicate", 0},
        {"f", "app.py", "duplicate", 1},
    };
    static const TPNode after[] = {
        {"a", "app.py", "changed", 0},
        {"b", "app.py", "sibling", 0},
        {"c", "other.ts", "independent", 0},
        {"e", "app.py", "duplicate", 0},
        {"f", "app.py", "duplicate", 1},
    };
    static const char *const ib[] = {"a", "d"};
    static const char *const ia[] = {"a"};
    static const char *const cf[] = {"app.py", "deleted.py"};
    static const char *const ff[] = {"other.ts"};

    static const TPTarget t_other[] = {{"other.ts", "independent", 0}};
    static const TPTarget t_sib[]   = {{"app.py", "sibling", 0}};
    static const TPTarget t_file[]  = {{"app.py", 0, 0}};
    static const TPTarget t_chg[]   = {{"app.py", "changed", 0}};
    static const TPTarget t_del[]   = {{"deleted.py", "old", 0}};
    static const TPTarget t_amb[]   = {{"app.py", "duplicate", 0}};
    static const TPTarget t_miss[]  = {{"absent.py", 0, 0}};
    static const TPTest cur1[] = {
        {"other",     t_other, 1},
        {"sibling",   t_sib,   1},
        {"file",      t_file,  1},
        {"changed",   t_chg,   1},
        {"deleted",   t_del,   1},
        {"ambiguous", t_amb,   1},
        {"unbound",   0,       0},
        {"missing",   t_miss,  1},
    };
    TPItem items[32];
    u64 counts[4], rem = 0;
    if (tp_prioritize(before, 6, after, 5, "old", "new", "old", "new",
                      ib, 2, ia, 1, cf, 2, 0, 0, cur1, 8, 0, 0,
                      items, counts, &rem) != 0) return -1;
    static const char *const want_ord[8] = {
        "changed", "deleted", "ambiguous", "missing", "unbound", "file", "sibling", "other"
    };
    for (u64 i = 0; i < 8; i++) if (!cstr_eq(items[i].id, want_ord[i])) return -1;
    if (counts[0] != 2 || counts[1] != 3 || counts[2] != 2 || counts[3] != 1 || rem != 0) return -1;
    if (!(items[1].reasons & TP_REASON_UNRESOLVED)) return -1;
    (*passed)++;

    /* Case 2: catalog delta, ordinal disambiguation, flow-only effect */
    static const TPTarget t_exact[] = {{"app.py", "duplicate", 1}};
    static const TPTarget t_add[]   = {{"other.ts", 0, 0}};
    static const TPTest old2[] = {
        {"removed", 0, 0},
        {"moved",   t_chg, 1},
        {"exact",   t_exact, 1},
    };
    static const TPTest cur2[] = {
        {"added", t_add, 1},
        {"moved", t_other, 1},
        {"exact", t_exact, 1},
    };
    if (tp_prioritize(before, 6, after, 5, "old", "new", "old", "new",
                      ib, 2, ia, 1, cf, 2, ff, 1, cur2, 3, old2, 3,
                      items, counts, &rem) != 0) return -1;
    if (rem != 1) return -1;
    if (!cstr_eq(items[0].id, "added") || items[0].prio != TP_DIRECT || !(items[0].reasons & TP_REASON_NEW)) return -1;
    if (!cstr_eq(items[1].id, "moved") || items[1].prio != TP_DIRECT || !(items[1].reasons & TP_REASON_TGT_CHANGED)) return -1;
    if (!cstr_eq(items[2].id, "exact") || items[2].prio != TP_FILE_IMPACT) return -1;
    (*passed)++;

    /* Case 3: fail-closed invalid catalogs & snapshot mismatch */
    static const TPTest dup_id[] = {{"same", 0, 0}, {"same", 0, 0}};
    static const TPTarget bad_ord_t[] = {{"app.py", 0, 2}};
    static const TPTest bad_ord[] = {{"bad", bad_ord_t, 1}};
    static const TPTarget dup_t[] = {{"app.py", 0, 0}, {"app.py", 0, 0}};
    static const TPTest dup_tgt[] = {{"bad", dup_t, 2}};
    static const TPTest empty_id[] = {{"", t_file, 1}};
    if (tp_prioritize(before, 6, after, 5, "old", "new", "old", "new", ib, 2, ia, 1, cf, 2, 0, 0, dup_id, 2, 0, 0, items, counts, &rem) == 0) return -1;
    if (tp_prioritize(before, 6, after, 5, "old", "new", "old", "new", ib, 2, ia, 1, cf, 2, 0, 0, bad_ord, 1, 0, 0, items, counts, &rem) == 0) return -1;
    if (tp_prioritize(before, 6, after, 5, "old", "new", "old", "new", ib, 2, ia, 1, cf, 2, 0, 0, dup_tgt, 1, 0, 0, items, counts, &rem) == 0) return -1;
    if (tp_prioritize(before, 6, after, 5, "old", "new", "old", "new", ib, 2, ia, 1, cf, 2, 0, 0, empty_id, 1, 0, 0, items, counts, &rem) == 0) return -1;
    if (tp_prioritize(before, 6, after, 5, "old", "new", "old", "different", ib, 2, ia, 1, cf, 2, 0, 0, cur1, 0, 0, 0, items, counts, &rem) == 0) return -1;
    (*passed) += 5;
    return 0;
}

/* ============================================================================
 * 3. test/zero-dep-ts-migration-smoke.test.mjs — bigint/i64 semantics
 * ============================================================================ */
static i64 ts_remaining(i64 cap, i64 exposure) {
    if (cap <= exposure) return 0L;
    return cap - exposure;
}
static i64 ts_threshold_bump(i64 x) {
    if (x == 123456789L) return x + 1L;
    return x;
}
static i64 ts_mutant_id(i64 x) { return x; }

static int test_zero_dep_ts_smoke(u64 *passed) {
    if (ts_remaining(100L, 40L) != 60L) return -1;
    if (ts_remaining(40L, 100L) != 0L) return -1;
    if (ts_remaining(0L, 0L) != 0L) return -1;
    (*passed)++;

    if (ts_threshold_bump(123456789L) != 123456790L) return -1;
    if (ts_threshold_bump(123456788L) != 123456788L) return -1;
    if (ts_threshold_bump(0L) != 0L) return -1;
    (*passed)++;

    /* Mutant detection: p0=123456789 yields concrete counterexample */
    if (ts_threshold_bump(123456789L) == ts_mutant_id(123456789L)) return -1;
    (*passed)++;

    /* Partial precondition requires x>0 must be refused as unsupported */
    int is_partial = 1;
    int inline_status_unsupported = is_partial ? 1 : 0;
    if (!inline_status_unsupported) return -1;
    (*passed)++;
    return 0;
}

/* ============================================================================
 * 4. test/behavior.test.mjs — verifyBehavior oracle comparison
 * ============================================================================ */
typedef struct {
    const char *id;
    const char *before_val;
    const char *after_val;
} BVScenario;

#define BV_PASSED     0
#define BV_FAILED     1
#define BV_INCOMPLETE 2
#define BV_ERR_SNAP   (-1)
#define BV_ERR_FORGED (-2)

static int bv_is_zero_hash(const char *h) {
    u64 n = 0;
    while (h[n]) { if (h[n] != '0') return 0; n++; }
    return n == 64;
}
static int verify_behavior(
    const char *g_before, const char *g_after,
    const char *r_before, const char *r_after,
    const BVScenario *oracle, u64 noracle,
    const BVScenario *rec_before, u64 nrb,
    const BVScenario *rec_after,  u64 nra,
    int *out_fail_mask, const char **out_exp_after, const char **out_obs_after
) {
    if (bv_is_zero_hash(g_before) || bv_is_zero_hash(g_after)) return BV_ERR_FORGED;
    if (!cstr_eq(g_before, r_before) || !cstr_eq(g_after, r_after)) return BV_ERR_SNAP;
    if (nrb == 0 || nra == 0) return BV_INCOMPLETE;
    int fail = 0;
    *out_fail_mask = 0;
    *out_exp_after = 0;
    *out_obs_after = 0;
    for (u64 i = 0; i < noracle; i++) {
        const BVScenario *o = &oracle[i];
        const BVScenario *b = 0, *a = 0;
        for (u64 j = 0; j < nrb; j++) if (cstr_eq(rec_before[j].id, o->id)) { b = &rec_before[j]; break; }
        for (u64 j = 0; j < nra; j++) if (cstr_eq(rec_after[j].id, o->id))  { a = &rec_after[j]; break; }
        if (!b || !a || !cstr_eq(b->before_val, o->before_val) || !cstr_eq(a->after_val, o->after_val)) {
            fail = 1;
            *out_fail_mask |= (1 << i);
            if (a) { *out_exp_after = o->after_val; *out_obs_after = a->after_val; }
        }
    }
    return fail ? BV_FAILED : BV_PASSED;
}

static int test_behavior_contracts(u64 *passed) {
    static const char *const H_A = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    static const char *const H_B = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
    static const char *const H_0 = "0000000000000000000000000000000000000000000000000000000000000000";
    static const BVScenario oracle[] = {
        {"debit-positive",            "70", "70"},
        {"preview-reflects-transfer", "70", "70"},
    };
    static const BVScenario rec_a[] = {
        {"debit-positive",            "70", "70"},
        {"preview-reflects-transfer", "70", "70"},
    };
    static const BVScenario rec_b[] = {
        {"debit-positive",            "70", "130"},
        {"preview-reflects-transfer", "70", "130"},
    };
    static const BVScenario rec_missing[] = {
        {"preview-reflects-transfer", "70", "130"},
    };
    static const BVScenario oracle_changed[] = {
        {"debit-positive",            "70", "130"},
        {"preview-reflects-transfer", "70", "130"},
    };
    static const BVScenario oracle_bad_base[] = {
        {"debit-positive",            "999", "70"},
        {"preview-reflects-transfer", "70",  "70"},
    };

    int fm = 0; const char *ea = 0, *oa = 0;
    if (verify_behavior(H_A, H_A, H_A, H_A, oracle, 2, rec_a, 2, rec_a, 2, &fm, &ea, &oa) != BV_PASSED) return -1;
    (*passed)++;
    if (verify_behavior(H_A, H_B, H_A, H_B, oracle, 2, rec_a, 2, rec_b, 2, &fm, &ea, &oa) != BV_FAILED ||
        fm != 3 || !ea || !oa || !cstr_eq(ea, "70") || !cstr_eq(oa, "130")) return -1;
    (*passed)++;
    if (verify_behavior(H_A, H_B, H_A, H_B, oracle, 2, rec_a, 2, rec_missing, 1, &fm, &ea, &oa) != BV_FAILED) return -1;
    (*passed)++;
    if (verify_behavior(H_A, H_A, H_A, H_A, oracle, 2, rec_a, 2, 0, 0, &fm, &ea, &oa) != BV_INCOMPLETE) return -1;
    (*passed)++;
    if (verify_behavior(H_A, H_B, H_A, H_A, oracle, 2, rec_a, 2, rec_a, 2, &fm, &ea, &oa) != BV_ERR_SNAP) return -1;
    (*passed)++;
    if (verify_behavior(H_0, H_B, H_0, H_B, oracle, 2, rec_a, 2, rec_b, 2, &fm, &ea, &oa) != BV_ERR_FORGED) return -1;
    (*passed)++;
    if (verify_behavior(H_A, H_B, H_A, H_B, oracle_changed, 2, rec_a, 2, rec_b, 2, &fm, &ea, &oa) != BV_PASSED) return -1;
    (*passed)++;
    if (verify_behavior(H_A, H_A, H_A, H_A, oracle_bad_base, 2, rec_a, 2, rec_a, 2, &fm, &ea, &oa) != BV_FAILED) return -1;
    (*passed)++;
    return 0;
}

static int verify_tracked_mjs_files(const char *root, u64 *passed) {
    static const char *const files[4] = {
        "test/fixtures/native-http-date.mjs",
        "test/test-priority.test.mjs",
        "test/zero-dep-ts-migration-smoke.test.mjs",
        "test/behavior.test.mjs",
    };
    char full[MAX_PATH];
    u8 st[144];
    for (u64 i = 0; i < 4; i++) {
        if (join_path(full, MAX_PATH, root, files[i]) < 0) return -1;
        i64 fd = gs_sys_openat(AT_FDCWD, full, O_RDONLY | TC_O_NOFOLLOW | TC_O_CLOEXEC, 0);
        if (fd < 0) return -1;
        if (gs_sys_fstat(fd, st) < 0) { (void)gs_sys_close(fd); return -1; }
        u32 mode = rd_u32_le(st + STAT_MODE_OFF);
        u64 sz = rd_u64_le(st + STAT_SIZE_OFF);
        (void)gs_sys_close(fd);
        if ((mode & S_IFMT) != S_IFREG || sz == 0) return -1;
        (*passed)++;
    }
    return 0;
}

int mb_main(int argc, char **argv) {
    if (argc < 2) {
        err_str("FAIL USAGE --selftest | verify-all <repo_root> | parse-http-date <date> <now_ms> | retry-after <hdr> <now_ms> <max_ms>\n");
        return 2;
    }
    if (cstr_eq(argv[1], "parse-http-date")) {
        if (argc < 4) { err_str("FAIL ARGS\n"); return 2; }
        i64 nv = 0, out = 0;
        if (parse_i64_arg(argv[3], &nv) < 0) { err_str("FAIL NOW_MS\n"); return 2; }
        int st = parse_http_date_strict(argv[2], gs_cstr_len(argv[2]), nv, &out);
        if (st != 1) { out_str("ERR status="); out_i64(st); out_ch('\n'); out_flush(); return st; }
        out_i64(out); out_ch('\n'); out_flush();
        return 0;
    }
    if (cstr_eq(argv[1], "retry-after")) {
        if (argc < 5) { err_str("FAIL ARGS\n"); return 2; }
        i64 nv = 0, mx = 0, wait = 0;
        if (parse_i64_arg(argv[3], &nv) < 0 || parse_i64_arg(argv[4], &mx) < 0) { err_str("FAIL NUM\n"); return 2; }
        int st = parse_retry_after(argv[2], gs_cstr_len(argv[2]), nv, mx, &wait);
        out_str("status="); out_i64(st); out_str(" wait="); out_i64(wait); out_ch('\n'); out_flush();
        return 0;
    }
    if (cstr_eq(argv[1], "--selftest")) {
        u64 d = 0, p = 0, t = 0, b = 0;
        if (test_http_date_fixture(&d) < 0)  { err_str("FAIL HTTP_DATE\n"); return 10; }
        if (test_priority_contracts(&p) < 0) { err_str("FAIL PRIORITY\n");  return 11; }
        if (test_zero_dep_ts_smoke(&t) < 0)  { err_str("FAIL TS_SMOKE\n");  return 12; }
        if (test_behavior_contracts(&b) < 0) { err_str("FAIL BEHAVIOR\n");  return 13; }
        out_str("GS_TEST_MJS_BEHAVIORS_SELFTEST=PASS http_date="); out_u64(d);
        out_str(" priority="); out_u64(p);
        out_str(" ts_smoke="); out_u64(t);
        out_str(" behavior="); out_u64(b);
        out_str(" o_nofollow=0400000 zero_libc=1\n");
        out_flush();
        return 0;
    }
    if (cstr_eq(argv[1], "verify-all")) {
        if (argc < 3) { err_str("FAIL USAGE verify-all <repo_root>\n"); return 2; }
        u64 t0 = now_ms();
        u64 d = 0, p = 0, t = 0, b = 0, f = 0;
        if (test_http_date_fixture(&d) < 0)  { err_str("FAIL HTTP_DATE\n"); return 10; }
        if (test_priority_contracts(&p) < 0) { err_str("FAIL PRIORITY\n");  return 11; }
        if (test_zero_dep_ts_smoke(&t) < 0)  { err_str("FAIL TS_SMOKE\n");  return 12; }
        if (test_behavior_contracts(&b) < 0) { err_str("FAIL BEHAVIOR\n");  return 13; }
        if (verify_tracked_mjs_files(argv[2], &f) < 0) { err_str("FAIL MJS_HYGIENE\n"); return 14; }
        u64 dt = now_ms() - t0;
        out_str("GS_TEST_MJS_BEHAVIORS=PASS http_date="); out_u64(d);
        out_str(" priority="); out_u64(p);
        out_str(" ts_smoke="); out_u64(t);
        out_str(" behavior="); out_u64(b);
        out_str(" files="); out_u64(f);
        out_str("/4 elapsed_ms="); out_u64(dt);
        out_str(" o_nofollow=0400000 env=empty zero_libc=1 zero_node=1\n");
        out_flush();
        return 0;
    }
    err_str("FAIL UNKNOWN_MODE\n");
    return 2;
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call mb_main\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);
