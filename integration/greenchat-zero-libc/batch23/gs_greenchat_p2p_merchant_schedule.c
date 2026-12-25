/*
 * Standalone zero-libc ELF64 kernel for GreenChat p2p_merchant_schedule.ts
 * (batch23 under integration/greenchat-zero-libc/).
 * 1:1 port of integration/greenchat/p2p-merchant-schedule.gs.
 * Links gs_rt_fs.s, gs_rt_proc.s, gs_rt_arena.s.
 */
typedef unsigned long u64;
typedef long i64;

extern i64 gs_sys_write_all(int fd, const void *buf, u64 len);
extern void gs_sys_exit_group(int code) __attribute__((noreturn));
extern u64 gs_cstr_len(const char *s);

static void out(const char *s) { gs_sys_write_all(1, s, gs_cstr_len(s)); }
static void ok(const char *s) { out(s); out("\n"); gs_sys_exit_group(0); }
static void fail(const char *s) { out(s); out("\n"); gs_sys_exit_group(1); }

static int streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) { if (a[i] != b[i]) return 0; i++; }
    return a[i] == b[i];
}

static int is_ws(unsigned char c) {
    return (c >= 9 && c <= 13) || c == 32;
}
static int is_digit(unsigned char c) { return c >= '0' && c <= '9'; }
static int is_sign(unsigned char c) { return c == '+' || c == '-'; }
static unsigned char ascii_lower(unsigned char c) {
    return (c >= 'A' && c <= 'Z') ? (unsigned char)(c + 32) : c;
}

static int is_numeric_offset(const char *s, u64 st, u64 m) {
    if (m == 3) return is_sign((unsigned char)s[st]) && is_digit((unsigned char)s[st + 1]) && is_digit((unsigned char)s[st + 2]);
    if (m == 5) return is_sign((unsigned char)s[st]) && is_digit((unsigned char)s[st + 1]) && is_digit((unsigned char)s[st + 2]) &&
                       is_digit((unsigned char)s[st + 3]) && is_digit((unsigned char)s[st + 4]);
    if (m == 6) return is_sign((unsigned char)s[st]) && is_digit((unsigned char)s[st + 1]) && is_digit((unsigned char)s[st + 2]) &&
                       s[st + 3] == ':' && is_digit((unsigned char)s[st + 4]) && is_digit((unsigned char)s[st + 5]);
    return 0;
}

static int is_etc_gmt_offset(const char *s, u64 st, u64 m) {
    if (m != 9 && m != 10) return 0;
    return ascii_lower((unsigned char)s[st]) == 'e' &&
           ascii_lower((unsigned char)s[st + 1]) == 't' &&
           ascii_lower((unsigned char)s[st + 2]) == 'c' &&
           s[st + 3] == '/' &&
           ascii_lower((unsigned char)s[st + 4]) == 'g' &&
           ascii_lower((unsigned char)s[st + 5]) == 'm' &&
           ascii_lower((unsigned char)s[st + 6]) == 't' &&
           is_sign((unsigned char)s[st + 7]) &&
           is_digit((unsigned char)s[st + 8]) &&
           (m == 9 || is_digit((unsigned char)s[st + 9]));
}

static int tz_admitted(const char *s) {
    u64 n = gs_cstr_len(s);
    if (n == 0 || n > 80) return 0;
    u64 st = 0;
    while (st < n && is_ws((unsigned char)s[st])) st++;
    if (st >= n) return 0;
    u64 en = n;
    while (en > st && is_ws((unsigned char)s[en - 1])) en--;
    u64 m = en - st;
    if (m == 0) return 0;
    if (is_numeric_offset(s, st, m) || is_etc_gmt_offset(s, st, m)) return 0;
    return 1;
}

static int parse_int_nonneg(const char *s, int *out_v) {
    u64 n = gs_cstr_len(s);
    if (n == 0 || n > 7) return 0;
    int v = 0;
    for (u64 i = 0; i < n; i++) {
        if (!is_digit((unsigned char)s[i])) return 0;
        v = v * 10 + (s[i] - '0');
    }
    *out_v = v;
    return 1;
}

/* eval <enabled:0|1> <weekday:1..7> <minute:0..1439> <w:s:e>... (<=28 windows)
 * Prints: invalid_policy (rc=1) | schedule_off | closed_window | open_window (rc=0) */
static void eval_sched(int argc, char **argv) {
    int enabled = 0, weekday = 0, minute = 0;
    if (!parse_int_nonneg(argv[2], &enabled) || (enabled != 0 && enabled != 1)) fail("invalid_policy");
    if (!parse_int_nonneg(argv[3], &weekday)) fail("invalid_policy");
    if (!parse_int_nonneg(argv[4], &minute)) fail("invalid_policy");
    int count = argc - 5;
    if (count < 0 || count > 28 || (enabled != 0 && count == 0)) fail("invalid_policy");

    int prev_key = 0;
    int hit = 0;
    for (int i = 0; i < count; i++) {
        const char *spec = argv[5 + i];
        int vals[3] = {0, 0, 0};
        int part = 0, has_dig = 0;
        for (u64 j = 0; spec[j]; j++) {
            if (spec[j] == ':') {
                if (!has_dig || part >= 2) fail("invalid_policy");
                part++; has_dig = 0;
            } else if (is_digit((unsigned char)spec[j])) {
                vals[part] = vals[part] * 10 + (spec[j] - '0');
                if (vals[part] > 2000) fail("invalid_policy");
                has_dig = 1;
            } else {
                fail("invalid_policy");
            }
        }
        if (part != 2 || !has_dig) fail("invalid_policy");
        int w = vals[0], s = vals[1], e = vals[2];
        if (w < 1 || w > 7 || s < 0 || s >= 1440 || e < 1 || e > 1440 || s >= e) fail("invalid_policy");
        int start_key = w * 2048 + s;
        if (start_key < prev_key) fail("invalid_policy");
        prev_key = w * 2048 + e;
        if (w == weekday && minute >= s && minute < e) hit = 1;
    }
    if (enabled == 0) ok("schedule_off");
    if (weekday < 1 || weekday > 7 || minute < 0 || minute >= 1440) fail("invalid_policy");
    if (hit) ok("open_window");
    ok("closed_window");
}

int gs_main(int argc, char **argv) {
    if (argc == 2 && streq(argv[1], "--selftest")) {
        if (!tz_admitted("Europe/Moscow")) fail("SELFTEST_FAIL");
        if (tz_admitted("+03:00") || tz_admitted("Etc/GMT+3")) fail("SELFTEST_FAIL");
        ok("SELFTEST_OK");
    }
    if (argc >= 3 && streq(argv[1], "tz") && argc == 3) {
        if (tz_admitted(argv[2])) ok("ALLOW");
        fail("DENY");
    }
    if (argc >= 5 && streq(argv[1], "eval")) {
        eval_sched(argc, argv);
    }
    fail("USAGE");
    return 1;
}

__asm__(
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %eax, %edi\n"
    "  call gs_sys_exit_group\n"
);
