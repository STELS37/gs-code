/* Zero-libc Phase 16 stdlib selftest (pure SysV AMD64 freestanding) */
typedef unsigned char uint8_t;
typedef long int64_t;
typedef unsigned long uint64_t;

typedef struct {
    uint8_t *base;
    uint64_t cap;
    uint64_t pos;
} Arena;

extern void gs_arena_init(Arena *a, uint8_t *buf, uint64_t cap);
extern void gs_arena_reset(Arena *a);
extern int64_t gs_arena_append_cstr(Arena *a, const char *s);
extern int64_t gs_arena_append_u64_dec(Arena *a, uint64_t v);
extern int64_t gs_sys_write(int64_t fd, const void *buf, uint64_t len);
extern void gs_sys_exit_group(int64_t code) __attribute__((noreturn));

/* New P16 exports in gs_rt_time.s */
extern int64_t gs_iso8601_format_utc(int64_t epoch_sec, uint8_t *out, uint64_t cap);
extern int64_t gs_iso8601_parse_utc(const uint8_t *s, uint64_t len, int64_t *out_epoch_sec);

/* Existing exports verified from gs_rt_http.s */
extern int64_t gs_url_encode(const uint8_t *src, uint64_t src_len, Arena *out);
extern int64_t gs_url_decode(const uint8_t *src, uint64_t src_len, Arena *out);

static uint64_t g_pass = 0, g_fail = 0;

static int eq_n(const uint8_t *a, uint64_t n, const char *b) {
    uint64_t i = 0;
    while (b[i]) i++;
    if (i != n) return 0;
    for (uint64_t j = 0; j < n; j++) {
        if (a[j] != (uint8_t)b[j]) return 0;
    }
    return 1;
}

static void chk(int cond) {
    if (cond) g_pass++; else g_fail++;
}

static void run_tests(void) {
    /* 1. gs_iso8601_format_utc & gs_iso8601_parse_utc */
    uint8_t ts[32];
    int64_t ep = 0;

    /* Unix epoch 0 -> 1970-01-01T00:00:00Z */
    chk(gs_iso8601_format_utc(0, ts, sizeof(ts)) == 20);
    chk(eq_n(ts, 20, "1970-01-01T00:00:00Z"));
    chk(gs_iso8601_parse_utc(ts, 20, &ep) == 0 && ep == 0);

    /* Leap day 2000-02-29T12:34:56Z = 951827696 */
    chk(gs_iso8601_format_utc(951827696LL, ts, 20) == 20);
    chk(eq_n(ts, 20, "2000-02-29T12:34:56Z"));
    chk(gs_iso8601_parse_utc((const uint8_t *)"2000-02-29T12:34:56Z", 20, &ep) == 0 && ep == 951827696LL);

    /* Leap day 2024-02-29T23:59:59Z = 1709251199 */
    chk(gs_iso8601_format_utc(1709251199LL, ts, 20) == 20);
    chk(eq_n(ts, 20, "2024-02-29T23:59:59Z"));
    chk(gs_iso8601_parse_utc((const uint8_t *)"2024-02-29T23:59:59Z", 20, &ep) == 0 && ep == 1709251199LL);

    /* Round-trip 2026-12-25T17:20:00Z */
    const char *s_cur = "2026-12-25T17:20:00Z";
    chk(gs_iso8601_parse_utc((const uint8_t *)s_cur, 20, &ep) == 0);
    chk(gs_iso8601_format_utc(ep, ts, 20) == 20 && eq_n(ts, 20, s_cur));

    /* Pre-epoch negative timestamp: 1969-12-31T23:59:59Z = -1 */
    chk(gs_iso8601_format_utc(-1LL, ts, 20) == 20 && eq_n(ts, 20, "1969-12-31T23:59:59Z"));
    chk(gs_iso8601_parse_utc((const uint8_t *)"1969-12-31T23:59:59Z", 20, &ep) == 0 && ep == -1LL);

    /* NULL / overflow / non-leap / bad calendar / separator guards */
    chk(gs_iso8601_format_utc(0, (uint8_t *)0, 20) == -1);
    chk(gs_iso8601_format_utc(0, ts, 19) == -5);
    chk(gs_iso8601_parse_utc((const uint8_t *)0, 20, &ep) == -1);
    chk(gs_iso8601_parse_utc((const uint8_t *)s_cur, 20, (int64_t *)0) == -1);
    chk(gs_iso8601_parse_utc((const uint8_t *)s_cur, 19, &ep) == -1);
    chk(gs_iso8601_parse_utc((const uint8_t *)"1900-02-29T00:00:00Z", 20, &ep) == -1);
    chk(gs_iso8601_parse_utc((const uint8_t *)"2023-02-29T00:00:00Z", 20, &ep) == -1);
    chk(gs_iso8601_parse_utc((const uint8_t *)"2024-04-31T00:00:00Z", 20, &ep) == -1);
    chk(gs_iso8601_parse_utc((const uint8_t *)"2024-13-01T00:00:00Z", 20, &ep) == -1);
    chk(gs_iso8601_parse_utc((const uint8_t *)"2024-01-01T24:00:00Z", 20, &ep) == -1);
    chk(gs_iso8601_parse_utc((const uint8_t *)"2024-01-01 00:00:00Z", 20, &ep) == -1);
    chk(gs_iso8601_parse_utc((const uint8_t *)"2024-01-01T00:00:00+", 20, &ep) == -1);

    /* 2. Verify existing gs_url_encode / gs_url_decode from gs_rt_http.s */
    uint8_t ob[64], tiny[4];
    Arena out, sm;
    gs_arena_init(&out, ob, sizeof(ob));
    gs_arena_init(&sm, tiny, sizeof(tiny));

    /* unreserved chars pass through unchanged */
    const char *unres = "AZaz09-._~";
    chk(gs_url_encode((const uint8_t *)unres, 10, &out) == 0 && eq_n(out.base, out.pos, unres));

    /* reserved chars percent-encoded uppercase */
    gs_arena_reset(&out);
    const char *raw = "a b/c?d=1&e=%";
    chk(gs_url_encode((const uint8_t *)raw, 13, &out) == 0);
    chk(eq_n(out.base, out.pos, "a%20b%2Fc%3Fd%3D1%26e%3D%25"));

    /* round-trip decode */
    uint8_t db[64];
    Arena dec;
    gs_arena_init(&dec, db, sizeof(dec));
    chk(gs_url_decode(out.base, out.pos, &dec) == 0 && eq_n(dec.base, dec.pos, raw));

    /* lowercase %xx accepted */
    gs_arena_reset(&dec);
    chk(gs_url_decode((const uint8_t *)"%2f%3a%7e", 9, &dec) == 0 && eq_n(dec.base, dec.pos, "/:~"));

    /* malformed % escapes rejected (-1) */
    gs_arena_reset(&dec);
    chk(gs_url_decode((const uint8_t *)"%", 1, &dec) == -1);
    gs_arena_reset(&dec);
    chk(gs_url_decode((const uint8_t *)"%2", 2, &dec) == -1);
    gs_arena_reset(&dec);
    chk(gs_url_decode((const uint8_t *)"%ZZ", 3, &dec) == -1);
    gs_arena_reset(&dec);
    chk(gs_url_decode((const uint8_t *)"ab%2g", 5, &dec) == -1);

    /* overflow guards (-5) */
    gs_arena_reset(&sm);
    chk(gs_url_encode((const uint8_t *)" /", 2, &sm) == -5);   /* needs 6 bytes */
    gs_arena_reset(&sm);
    chk(gs_url_decode((const uint8_t *)"abcde", 5, &sm) == -5); /* needs 5 bytes */
}

void _start(void) {
    run_tests();
    uint8_t ob[128];
    Arena out;
    gs_arena_init(&out, ob, sizeof(ob));
    gs_arena_append_cstr(&out, "GS_RT_P16_SELFTEST=");
    gs_arena_append_cstr(&out, g_fail == 0 ? "PASS " : "FAIL ");
    gs_arena_append_u64_dec(&out, g_pass);
    gs_arena_append_cstr(&out, "/");
    gs_arena_append_u64_dec(&out, g_pass + g_fail);
    gs_arena_append_cstr(&out, "\n");
    gs_sys_write(1, out.base, out.pos);
    gs_sys_exit_group(g_fail == 0 ? 0 : 1);
}
