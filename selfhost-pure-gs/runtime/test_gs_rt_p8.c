/* Zero-libc Phase 8 stdlib selftest (pure SysV AMD64 freestanding) */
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
extern int64_t gs_url_encode(const uint8_t *src, uint64_t src_len, Arena *out);
extern int64_t gs_url_decode(const uint8_t *src, uint64_t src_len, Arena *out);
extern int64_t gs_http_parse_query_param(const uint8_t *q, uint64_t qlen, const char *key,
                                         const uint8_t **val_out, uint64_t *vlen_out);
extern int64_t gs_json_skip_value(const uint8_t *buf, uint64_t len, uint64_t *pos_io);

static uint64_t g_pass = 0, g_fail = 0;

static uint64_t slen(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int eq_bytes(const uint8_t *a, uint64_t alen, const char *b) {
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
    uint8_t buf[256];
    Arena a;
    gs_arena_init(&a, buf, sizeof(buf));

    /* 1. gs_url_encode (RFC 3986) */
    const char *u1 = "aZ0-._~ /?&=+";
    chk(gs_url_encode((const uint8_t *)u1, slen(u1), &a) == 0);
    chk(eq_bytes(a.base, a.pos, "aZ0-._~%20%2F%3F%26%3D%2B"));

    /* overflow guard */
    uint8_t small[2];
    Arena sa;
    gs_arena_init(&sa, small, sizeof(small));
    chk(gs_url_encode((const uint8_t *)" ", 1, &sa) == -5);

    /* 2. gs_url_decode (case-insensitive %XX) */
    gs_arena_reset(&a);
    const char *d1 = "hello%20world%2f%3A%7e";
    chk(gs_url_decode((const uint8_t *)d1, slen(d1), &a) == 0);
    chk(eq_bytes(a.base, a.pos, "hello world/:~"));

    /* round-trip */
    gs_arena_reset(&a);
    const char *rt_enc = "foo%26bar%3Dbaz%20100%25";
    chk(gs_url_decode((const uint8_t *)rt_enc, slen(rt_enc), &a) == 0);
    chk(eq_bytes(a.base, a.pos, "foo&bar=baz 100%"));

    /* negative decode cases */
    gs_arena_reset(&a);
    chk(gs_url_decode((const uint8_t *)"abc%2", 5, &a) == -1);
    gs_arena_reset(&a);
    chk(gs_url_decode((const uint8_t *)"abc%ZZ", 6, &a) == -1);
    gs_arena_reset(&sa);
    chk(gs_url_decode((const uint8_t *)"abc", 3, &sa) == -5);

    /* 3. gs_http_parse_query_param */
    const char *q = "a=1&foo=bar%20baz&empty=&last=ok";
    const uint8_t *vp = 0;
    uint64_t vl = 0;
    chk(gs_http_parse_query_param((const uint8_t *)q, slen(q), "a", &vp, &vl) == 1 && eq_bytes(vp, vl, "1"));
    chk(gs_http_parse_query_param((const uint8_t *)q, slen(q), "foo", &vp, &vl) == 1 && eq_bytes(vp, vl, "bar%20baz"));
    chk(gs_http_parse_query_param((const uint8_t *)q, slen(q), "empty", &vp, &vl) == 1 && vl == 0);
    chk(gs_http_parse_query_param((const uint8_t *)q, slen(q), "last", &vp, &vl) == 1 && eq_bytes(vp, vl, "ok"));
    chk(gs_http_parse_query_param((const uint8_t *)q, slen(q), "fo", &vp, &vl) == 0);
    chk(gs_http_parse_query_param((const uint8_t *)q, slen(q), "missing", &vp, &vl) == 0);

    /* 4. gs_json_skip_value */
    const char *j = "  {\"a\":[1,-2.5e+3,true,false,null,\"x\\\"y\"],\"b\":{}} 99";
    uint64_t pos = 0;
    chk(gs_json_skip_value((const uint8_t *)j, slen(j), &pos) == 0);
    chk(pos == slen(j) - 3); /* stops right before " 99" */
    chk(gs_json_skip_value((const uint8_t *)j, slen(j), &pos) == 0);
    chk(pos == slen(j));

    /* negative skip cases */
    pos = 0;
    const char *j_bad = "{\"a\":}";
    chk(gs_json_skip_value((const uint8_t *)j_bad, slen(j_bad), &pos) == -1);
    pos = 0;
    const char j_ctrl[4] = { '"', 'a', 0x03, '"' };
    chk(gs_json_skip_value((const uint8_t *)j_ctrl, 4, &pos) == -4);

    /* depth > 32 guard */
    char deep[40];
    for (int i = 0; i < 35; i++) deep[i] = '[';
    deep[35] = ']';
    pos = 0;
    chk(gs_json_skip_value((const uint8_t *)deep, 36, &pos) == -3);

    /* emit summary */
    uint8_t obuf[128];
    Arena o;
    gs_arena_init(&o, obuf, sizeof(obuf));
    gs_arena_append_cstr(&o, g_fail == 0 ? "GS_RT_P8_SELFTEST=PASS " : "GS_RT_P8_SELFTEST=FAIL ");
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
