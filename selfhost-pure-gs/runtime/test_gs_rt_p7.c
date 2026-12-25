/* Zero-libc Phase 7 stdlib selftest (pure SysV AMD64 freestanding) */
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
extern int64_t gs_http_decode_chunked(const uint8_t *src, uint64_t src_len, Arena *out);
extern int64_t gs_json_parse_i64(const uint8_t *buf, uint64_t len, int64_t *out);
extern int64_t gs_json_unescape_str(const uint8_t *src, uint64_t src_len, Arena *out);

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

    /* 1. gs_http_decode_chunked: single + multi chunk + chunk-ext + trailer */
    const char *c1 = "5\r\nhello\r\n6;ext=1\r\n world\r\n0\r\n\r\n";
    chk(gs_http_decode_chunked((const uint8_t *)c1, slen(c1), &a) == 0);
    chk(eq_bytes(a.base, a.pos, "hello world"));

    gs_arena_reset(&a);
    const char *c2 = "a\r\n0123456789\r\n0\r\nX-Trailer: ok\r\n\r\n";
    chk(gs_http_decode_chunked((const uint8_t *)c2, slen(c2), &a) == 0);
    chk(eq_bytes(a.base, a.pos, "0123456789"));

    gs_arena_reset(&a);
    const char *c3 = "0\r\n\r\n";
    chk(gs_http_decode_chunked((const uint8_t *)c3, slen(c3), &a) == 0);
    chk(a.pos == 0);

    /* negative HTTP chunked cases */
    const char *bad_hex = "Z\r\n\r\n";
    chk(gs_http_decode_chunked((const uint8_t *)bad_hex, slen(bad_hex), &a) == -1);
    const char *trunc = "5\r\nhel";
    chk(gs_http_decode_chunked((const uint8_t *)trunc, slen(trunc), &a) == -1);
    const char *bad_crlf = "2\r\nabXX0\r\n\r\n";
    chk(gs_http_decode_chunked((const uint8_t *)bad_crlf, slen(bad_crlf), &a) == -1);

    uint8_t small[4];
    Arena sa;
    gs_arena_init(&sa, small, sizeof(small));
    const char *too_big = "5\r\nhello\r\n0\r\n\r\n";
    chk(gs_http_decode_chunked((const uint8_t *)too_big, slen(too_big), &sa) == -5);

    /* 2. gs_json_parse_i64 */
    int64_t v = 99;
    chk(gs_json_parse_i64((const uint8_t *)"0", 1, &v) == 0 && v == 0);
    chk(gs_json_parse_i64((const uint8_t *)"-0", 2, &v) == 0 && v == 0);
    chk(gs_json_parse_i64((const uint8_t *)"42", 2, &v) == 0 && v == 42);
    chk(gs_json_parse_i64((const uint8_t *)"-123456", 7, &v) == 0 && v == -123456);
    chk(gs_json_parse_i64((const uint8_t *)"9223372036854775807", 19, &v) == 0 && v == 9223372036854775807L);
    const char *imin = "-9223372036854775808";
    chk(gs_json_parse_i64((const uint8_t *)imin, 20, &v) == 0 && (uint64_t)v == 0x8000000000000000UL);
    /* negative integer cases */
    chk(gs_json_parse_i64((const uint8_t *)"01", 2, &v) == -1);
    chk(gs_json_parse_i64((const uint8_t *)"-01", 3, &v) == -1);
    chk(gs_json_parse_i64((const uint8_t *)"9223372036854775808", 19, &v) == -1);
    chk(gs_json_parse_i64((const uint8_t *)"-9223372036854775809", 20, &v) == -1);
    chk(gs_json_parse_i64((const uint8_t *)"12a", 3, &v) == -1);
    chk(gs_json_parse_i64((const uint8_t *)"", 0, &v) == -1);

    /* 3. gs_json_unescape_str */
    gs_arena_reset(&a);
    const char *u1 = "a\\\"b\\\\c\\/d\\ne\\tf\\u0041";
    chk(gs_json_unescape_str((const uint8_t *)u1, slen(u1), &a) == 0);
    chk(eq_bytes(a.base, a.pos, "a\"b\\c/d\ne\tfA"));

    gs_arena_reset(&a);
    const char *u_bad_esc = "abc\\xdef";
    chk(gs_json_unescape_str((const uint8_t *)u_bad_esc, slen(u_bad_esc), &a) == -4);

    gs_arena_reset(&a);
    const char *u_non_ascii = "\\u0080";
    chk(gs_json_unescape_str((const uint8_t *)u_non_ascii, slen(u_non_ascii), &a) == -4);

    gs_arena_reset(&a);
    const char u_ctrl[2] = { 'a', 0x05 };
    chk(gs_json_unescape_str((const uint8_t *)u_ctrl, 2, &a) == -4);

    /* emit summary */
    uint8_t obuf[128];
    Arena o;
    gs_arena_init(&o, obuf, sizeof(obuf));
    gs_arena_append_cstr(&o, g_fail == 0 ? "GS_RT_P7_SELFTEST=PASS " : "GS_RT_P7_SELFTEST=FAIL ");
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
