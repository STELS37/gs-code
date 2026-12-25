/* Zero-libc Phase 9 stdlib selftest (pure SysV AMD64 freestanding) */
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
extern int64_t gs_json_escape_str(Arena *a, const uint8_t *s, uint64_t len);
extern int64_t gs_json_unescape_str(const uint8_t *src, uint64_t src_len, Arena *out);
extern int64_t gs_http_build_request(Arena *req, const char *method, const char *host,
                                     const char *path, int64_t content_len);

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
    uint8_t buf[512];
    uint8_t buf2[512];
    Arena a, b;
    gs_arena_init(&a, buf, sizeof(buf));
    gs_arena_init(&b, buf2, sizeof(buf2));

    /* 1. gs_json_escape_str: quotes, backslash, b/f/n/r/t, and control char < 0x20 -> \u00xx */
    const uint8_t raw1[] = { 'a', '"', '\\', '\b', '\f', '\n', '\r', '\t', 0x01, 0x1f, 'z' };
    chk(gs_json_escape_str(&a, raw1, sizeof(raw1)) == 0);
    chk(eq_bytes(a.base, a.pos, "a\\\"\\\\\\b\\f\\n\\r\\t\\u0001\\u001fz"));

    /* round-trip escape -> unescape */
    chk(gs_json_unescape_str(a.base, a.pos, &b) == 0);
    chk(b.pos == sizeof(raw1));
    int rt_ok = 1;
    for (uint64_t i = 0; i < sizeof(raw1); i++) {
        if (b.base[i] != raw1[i]) rt_ok = 0;
    }
    chk(rt_ok);

    /* overflow guard */
    uint8_t tiny[3];
    Arena ta;
    gs_arena_init(&ta, tiny, sizeof(tiny));
    const uint8_t ctrl = 0x05;
    chk(gs_json_escape_str(&ta, &ctrl, 1) == -6);

    /* 2. gs_http_build_request: GET without Content-Length */
    gs_arena_reset(&a);
    chk(gs_http_build_request(&a, "GET", "example.com", "/v1/ping", -1) == 0);
    const char *exp_get =
        "GET /v1/ping HTTP/1.1\r\n"
        "Host: example.com\r\n"
        "Connection: close\r\n"
        "User-Agent: gs-zero-libc/1.0\r\n\r\n";
    chk(eq_bytes(a.base, a.pos, exp_get));

    /* POST with Content-Length */
    gs_arena_reset(&a);
    chk(gs_http_build_request(&a, "POST", "api.local:8080", "/submit", 42) == 0);
    const char *exp_post =
        "POST /submit HTTP/1.1\r\n"
        "Host: api.local:8080\r\n"
        "Content-Length: 42\r\n"
        "Connection: close\r\n"
        "User-Agent: gs-zero-libc/1.0\r\n\r\n";
    chk(eq_bytes(a.base, a.pos, exp_post));

    /* POST with Content-Length: 0 */
    gs_arena_reset(&a);
    chk(gs_http_build_request(&a, "POST", "h", "/p", 0) == 0);
    const char *exp_post0 =
        "POST /p HTTP/1.1\r\n"
        "Host: h\r\n"
        "Content-Length: 0\r\n"
        "Connection: close\r\n"
        "User-Agent: gs-zero-libc/1.0\r\n\r\n";
    chk(eq_bytes(a.base, a.pos, exp_post0));

    /* negative CRLF / control / empty rejection */
    chk(gs_http_build_request(&a, "GET\r\nX-Evil: 1", "h", "/p", -1) == -1);
    chk(gs_http_build_request(&a, "GET", "h\r\nInject: 1", "/p", -1) == -1);
    chk(gs_http_build_request(&a, "GET", "h", "/p\nEvil", -1) == -1);
    chk(gs_http_build_request(&a, "", "h", "/p", -1) == -1);
    chk(gs_http_build_request(&a, "GET", "", "/p", -1) == -1);
    chk(gs_http_build_request(&a, "GET", "h", "", -1) == -1);

    /* bounded arena overflow */
    uint8_t small[16];
    Arena sa;
    gs_arena_init(&sa, small, sizeof(small));
    chk(gs_http_build_request(&sa, "GET", "example.com", "/path", -1) == -5);

    /* emit summary */
    uint8_t obuf[128];
    Arena o;
    gs_arena_init(&o, obuf, sizeof(obuf));
    gs_arena_append_cstr(&o, g_fail == 0 ? "GS_RT_P9_SELFTEST=PASS " : "GS_RT_P9_SELFTEST=FAIL ");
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
