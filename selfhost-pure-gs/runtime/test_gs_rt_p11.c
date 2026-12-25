/* Zero-libc Phase 11 stdlib selftest (pure SysV AMD64 freestanding) */
typedef unsigned char uint8_t;
typedef long int64_t;
typedef unsigned long uint64_t;

typedef struct {
    uint8_t *base;
    uint64_t cap;
    uint64_t pos;
} Arena;

struct gs_timespec {
    int64_t tv_sec;
    int64_t tv_nsec;
};

extern void gs_arena_init(Arena *a, uint8_t *buf, uint64_t cap);
extern int64_t gs_arena_append_cstr(Arena *a, const char *s);
extern int64_t gs_arena_append_u64_dec(Arena *a, uint64_t v);
extern int64_t gs_sys_write(int64_t fd, const void *buf, uint64_t len);
extern void gs_sys_exit_group(int64_t code) __attribute__((noreturn));
extern int64_t gs_sys_clock_gettime(int64_t clk_id, struct gs_timespec *tp);

extern int64_t gs_path_is_safe_rel(const uint8_t *p, uint64_t len);
extern int64_t gs_path_join(const uint8_t *base, uint64_t base_len,
                            const uint8_t *rel, uint64_t rel_len,
                            uint8_t *out, uint64_t cap);
extern int64_t gs_fmt_i64(int64_t v, uint8_t *out, uint64_t cap);
extern int64_t gs_parse_i64_strict(const uint8_t *s, uint64_t len, int64_t *out);

static uint64_t g_pass = 0, g_fail = 0;

static uint64_t slen(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int eq_n(const uint8_t *a, uint64_t alen, const char *b) {
    uint64_t blen = slen(b);
    if (alen != blen) return 0;
    for (uint64_t i = 0; i < alen; i++) {
        if (a[i] != (uint8_t)b[i]) return 0;
    }
    return 1;
}

static void chk(int cond) {
    if (cond) g_pass++; else g_fail++;
}

static void run_tests(void) {
    uint8_t out[128];
    int64_t v = 0;
    int64_t n = 0;

    /* 1. gs_path_is_safe_rel */
    chk(gs_path_is_safe_rel((const uint8_t *)"a/b/c.txt", 9) == 1);
    chk(gs_path_is_safe_rel((const uint8_t *)"foo..bar", 8) == 1);
    chk(gs_path_is_safe_rel((const uint8_t *)"a/.hidden", 9) == 1);
    chk(gs_path_is_safe_rel((const uint8_t *)"", 0) == 0);
    chk(gs_path_is_safe_rel((const uint8_t *)"/etc/passwd", 11) == 0);
    chk(gs_path_is_safe_rel((const uint8_t *)"..", 2) == 0);
    chk(gs_path_is_safe_rel((const uint8_t *)"../secret", 9) == 0);
    chk(gs_path_is_safe_rel((const uint8_t *)"a/../b", 6) == 0);
    chk(gs_path_is_safe_rel((const uint8_t *)"a/..", 4) == 0);
    chk(gs_path_is_safe_rel((const uint8_t *)"a\0b", 3) == 0);
    chk(gs_path_is_safe_rel((const uint8_t *)"a\nb", 3) == 0);
    chk(gs_path_is_safe_rel((const uint8_t *)"a\x7f" "b", 3) == 0);

    /* 2. gs_path_join */
    n = gs_path_join((const uint8_t *)"/srv/app", 8, (const uint8_t *)"data/db.bin", 11, out, sizeof(out));
    chk(n == 20 && eq_n(out, (uint64_t)n, "/srv/app/data/db.bin"));

    /* trailing slash normalization */
    n = gs_path_join((const uint8_t *)"/srv/app/", 9, (const uint8_t *)"x.txt", 5, out, sizeof(out));
    chk(n == 14 && eq_n(out, (uint64_t)n, "/srv/app/x.txt"));

    /* root base */
    n = gs_path_join((const uint8_t *)"/", 1, (const uint8_t *)"tmp/a", 5, out, sizeof(out));
    chk(n == 6 && eq_n(out, (uint64_t)n, "/tmp/a"));

    /* empty base */
    n = gs_path_join((const uint8_t *)"", 0, (const uint8_t *)"a/b", 3, out, sizeof(out));
    chk(n == 3 && eq_n(out, (uint64_t)n, "a/b"));

    /* unsafe rel rejected */
    chk(gs_path_join((const uint8_t *)"/srv", 4, (const uint8_t *)"../etc", 6, out, sizeof(out)) == -1);
    chk(gs_path_join((const uint8_t *)"/srv", 4, (const uint8_t *)"/abs", 4, out, sizeof(out)) == -1);

    /* overflow guard -5 */
    chk(gs_path_join((const uint8_t *)"/srv/app", 8, (const uint8_t *)"data/db.bin", 11, out, 19) == -5);

    /* 3. gs_fmt_i64 & gs_parse_i64_strict */
    n = gs_fmt_i64(0, out, sizeof(out));
    chk(n == 1 && eq_n(out, 1, "0"));
    chk(gs_parse_i64_strict(out, 1, &v) == 0 && v == 0);

    n = gs_fmt_i64(42, out, sizeof(out));
    chk(n == 2 && eq_n(out, 2, "42"));
    chk(gs_parse_i64_strict(out, 2, &v) == 0 && v == 42);

    n = gs_fmt_i64(-12345, out, sizeof(out));
    chk(n == 6 && eq_n(out, 6, "-12345"));
    chk(gs_parse_i64_strict(out, 6, &v) == 0 && v == -12345);

    int64_t imax = 9223372036854775807LL;
    int64_t imin = (-9223372036854775807LL - 1LL);

    n = gs_fmt_i64(imax, out, sizeof(out));
    chk(n == 19 && eq_n(out, 19, "9223372036854775807"));
    chk(gs_parse_i64_strict(out, 19, &v) == 0 && v == imax);

    n = gs_fmt_i64(imin, out, sizeof(out));
    chk(n == 20 && eq_n(out, 20, "-9223372036854775808"));
    chk(gs_parse_i64_strict(out, 20, &v) == 0 && v == imin);

    /* buffer overflow guard on fmt */
    chk(gs_fmt_i64(imin, out, 19) == -5);
    chk(gs_fmt_i64(0, out, 0) == -5);

    /* strict parse rejections */
    chk(gs_parse_i64_strict((const uint8_t *)"", 0, &v) == -1);
    chk(gs_parse_i64_strict((const uint8_t *)"-", 1, &v) == -1);
    chk(gs_parse_i64_strict((const uint8_t *)"+1", 2, &v) == -1);
    chk(gs_parse_i64_strict((const uint8_t *)"01", 2, &v) == -1);
    chk(gs_parse_i64_strict((const uint8_t *)"-0", 2, &v) == -1);
    chk(gs_parse_i64_strict((const uint8_t *)"9223372036854775808", 19, &v) == -1);
    chk(gs_parse_i64_strict((const uint8_t *)"-9223372036854775809", 20, &v) == -1);
    chk(gs_parse_i64_strict((const uint8_t *)"12a", 3, &v) == -1);

    /* 4. gs_sys_clock_gettime (CLOCK_REALTIME=0, CLOCK_MONOTONIC=1) */
    struct gs_timespec rt = {0, 0}, mt = {0, 0};
    chk(gs_sys_clock_gettime(0, &rt) == 0 && rt.tv_sec > 1700000000LL);
    chk(gs_sys_clock_gettime(1, &mt) == 0 && mt.tv_sec >= 0 && mt.tv_nsec >= 0 && mt.tv_nsec < 1000000000LL);

    /* emit summary */
    uint8_t obuf[128];
    Arena o;
    gs_arena_init(&o, obuf, sizeof(obuf));
    gs_arena_append_cstr(&o, g_fail == 0 ? "GS_RT_P11_SELFTEST=PASS " : "GS_RT_P11_SELFTEST=FAIL ");
    gs_arena_append_u64_dec(&o, g_pass);
    gs_arena_append_cstr(&o, "/");
    gs_arena_append_u64_dec(&o, g_pass + g_fail);
    gs_arena_append_cstr(&o, "\n");
    gs_sys_write(1, o.base, o.pos);
    gs_sys_exit_group(g_fail == 0 ? 0 : 1);
}

void _start(void) {
    run_tests();
}
