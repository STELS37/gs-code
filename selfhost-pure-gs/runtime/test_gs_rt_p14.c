/* Zero-libc Phase 14 stdlib selftest (pure SysV AMD64 freestanding) */
typedef unsigned char uint8_t;
typedef long int64_t;
typedef unsigned long uint64_t;

typedef struct {
    uint8_t *base;
    uint64_t cap;
    uint64_t pos;
} Arena;

extern void gs_arena_init(Arena *a, uint8_t *buf, uint64_t cap);
extern int64_t gs_arena_append_cstr(Arena *a, const char *s);
extern int64_t gs_arena_append_u64_dec(Arena *a, uint64_t v);
extern int64_t gs_sys_write(int64_t fd, const void *buf, uint64_t len);
extern void gs_sys_exit_group(int64_t code) __attribute__((noreturn));

extern int64_t gs_kv_parse_line(const uint8_t *line, uint64_t len, Arena *key_out, Arena *val_out);
extern int64_t gs_b64url_encode(const uint8_t *src, uint64_t len, uint8_t *dst, uint64_t cap);
extern int64_t gs_b64url_decode(const uint8_t *src, uint64_t len, uint8_t *dst, uint64_t cap);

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
    uint8_t kb[64], vb[64];
    Arena k, v;
    gs_arena_init(&k, kb, sizeof(kb));
    gs_arena_init(&v, vb, sizeof(vb));

    /* 1. gs_kv_parse_line */
    /* blank & comment lines */
    chk(gs_kv_parse_line((const uint8_t *)"", 0, &k, &v) == 0);
    chk(gs_kv_parse_line((const uint8_t *)"   \t\r\n", 6, &k, &v) == 0);
    chk(gs_kv_parse_line((const uint8_t *)"  # comment line\n", 17, &k, &v) == 0);

    /* simple unquoted */
    chk(gs_kv_parse_line((const uint8_t *)"PORT=8080\r\n", 11, &k, &v) == 1);
    chk(eq_n(k.base, k.pos, "PORT") && eq_n(v.base, v.pos, "8080"));

    /* whitespace around key & val */
    chk(gs_kv_parse_line((const uint8_t *)"  HOST =  127.0.0.1  ", 21, &k, &v) == 1);
    chk(eq_n(k.base, k.pos, "HOST") && eq_n(v.base, v.pos, "127.0.0.1"));

    /* double-quoted value preserving spaces & '=' */
    chk(gs_kv_parse_line((const uint8_t *)"MSG=\" hello = world \"", 21, &k, &v) == 1);
    chk(eq_n(k.base, k.pos, "MSG") && eq_n(v.base, v.pos, " hello = world "));

    /* single-quoted value */
    chk(gs_kv_parse_line((const uint8_t *)"TOKEN='abc123'", 14, &k, &v) == 1);
    chk(eq_n(k.base, k.pos, "TOKEN") && eq_n(v.base, v.pos, "abc123"));

    /* empty value */
    chk(gs_kv_parse_line((const uint8_t *)"EMPTY=", 6, &k, &v) == 1);
    chk(eq_n(k.base, k.pos, "EMPTY") && v.pos == 0);

    /* negative: missing '=', empty key, NUL, ctrl char, unterminated quote, overflow */
    chk(gs_kv_parse_line((const uint8_t *)"NOEQUALS", 8, &k, &v) == -1);
    chk(gs_kv_parse_line((const uint8_t *)"=val", 4, &k, &v) == -1);
    chk(gs_kv_parse_line((const uint8_t *)"A\0B=1", 5, &k, &v) == -1);
    chk(gs_kv_parse_line((const uint8_t *)"A=1\x01", 4, &k, &v) == -1);
    chk(gs_kv_parse_line((const uint8_t *)"A=\"unterminated", 15, &k, &v) == -1);
    chk(gs_kv_parse_line((const uint8_t *)"A='ok'junk", 10, &k, &v) == -1);

    uint8_t tiny[2];
    Arena tk;
    gs_arena_init(&tk, tiny, sizeof(tiny));
    chk(gs_kv_parse_line((const uint8_t *)"LONGKEY=1", 9, &tk, &v) == -5);
    chk(gs_kv_parse_line((const uint8_t *)"K=LONGVAL", 9, &k, &tk) == -5);

    /* 2. RFC 4648 Section 5 Base64URL (no padding) */
    uint8_t enc[64], dec[64];
    int64_t n;

    /* empty */
    chk(gs_b64url_encode((const uint8_t *)"", 0, enc, sizeof(enc)) == 0);
    chk(gs_b64url_decode((const uint8_t *)"", 0, dec, sizeof(dec)) == 0);

    /* RFC 4648 vectors (unpadded) */
    n = gs_b64url_encode((const uint8_t *)"f", 1, enc, sizeof(enc));
    chk(n == 2 && eq_n(enc, 2, "Zg"));
    n = gs_b64url_decode(enc, 2, dec, sizeof(dec));
    chk(n == 1 && eq_n(dec, 1, "f"));

    n = gs_b64url_encode((const uint8_t *)"fo", 2, enc, sizeof(enc));
    chk(n == 3 && eq_n(enc, 3, "Zm8"));
    n = gs_b64url_decode(enc, 3, dec, sizeof(dec));
    chk(n == 2 && eq_n(dec, 2, "fo"));

    n = gs_b64url_encode((const uint8_t *)"foobar", 6, enc, sizeof(enc));
    chk(n == 8 && eq_n(enc, 8, "Zm9vYmFy"));
    n = gs_b64url_decode(enc, 8, dec, sizeof(dec));
    chk(n == 6 && eq_n(dec, 6, "foobar"));

    /* URL-safe alphabet check: 0xfb 0xff 0xfe -> "-__-" */
    const uint8_t url_raw[] = { 0xfb, 0xff, 0xfe };
    n = gs_b64url_encode(url_raw, 3, enc, sizeof(enc));
    chk(n == 4 && eq_n(enc, 4, "-__-"));
    n = gs_b64url_decode(enc, 4, dec, sizeof(dec));
    chk(n == 3 && dec[0] == 0xfb && dec[1] == 0xff && dec[2] == 0xfe);

    /* negative: padding '=', '+', '/', invalid len%4==1, overflow -5 */
    chk(gs_b64url_decode((const uint8_t *)"Zg==", 4, dec, sizeof(dec)) == -1);
    chk(gs_b64url_decode((const uint8_t *)"ab+c", 4, dec, sizeof(dec)) == -1);
    chk(gs_b64url_decode((const uint8_t *)"ab/c", 4, dec, sizeof(dec)) == -1);
    chk(gs_b64url_decode((const uint8_t *)"abcde", 5, dec, sizeof(dec)) == -1);
    chk(gs_b64url_encode((const uint8_t *)"foobar", 6, enc, 7) == -5);
    chk(gs_b64url_decode((const uint8_t *)"Zm9vYmFy", 8, dec, 5) == -5);

    /* emit summary */
    uint8_t obuf[128];
    Arena o;
    gs_arena_init(&o, obuf, sizeof(obuf));
    gs_arena_append_cstr(&o, g_fail == 0 ? "GS_RT_P14_SELFTEST=PASS " : "GS_RT_P14_SELFTEST=FAIL ");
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
