/* Zero-libc Phase 13 stdlib selftest (pure SysV AMD64 freestanding) */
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

extern int64_t gs_str_eq_ci(const uint8_t *a, const uint8_t *b, uint64_t len);
extern int64_t gs_str_starts_with(const uint8_t *s, uint64_t slen, const uint8_t *p, uint64_t plen);
extern int64_t gs_str_ends_with(const uint8_t *s, uint64_t slen, const uint8_t *suf, uint64_t suflen);
extern int64_t gs_str_find_byte(const uint8_t *s, uint64_t slen, uint8_t needle);
extern int64_t gs_csv_escape_field(const uint8_t *src, uint64_t src_len, uint8_t *out, uint64_t cap);
extern int64_t gs_csv_parse_field(const uint8_t *src, uint64_t src_len,
                                  uint64_t *consumed, uint8_t *out, uint64_t cap);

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
    uint8_t out[128];
    uint8_t esc[128];
    uint64_t cons = 0;
    int64_t n;

    /* 1. String helpers */
    chk(gs_str_eq_ci((const uint8_t *)"Content-Type", (const uint8_t *)"content-type", 12) == 1);
    chk(gs_str_eq_ci((const uint8_t *)"ABC", (const uint8_t *)"abd", 3) == 0);
    chk(gs_str_eq_ci((const uint8_t *)"", (const uint8_t *)"", 0) == 1);

    chk(gs_str_starts_with((const uint8_t *)"/api/v1/ping", 12, (const uint8_t *)"/api/", 5) == 1);
    chk(gs_str_starts_with((const uint8_t *)"/api", 4, (const uint8_t *)"/api/v1", 7) == 0);
    chk(gs_str_starts_with((const uint8_t *)"abc", 3, (const uint8_t *)"", 0) == 1);

    chk(gs_str_ends_with((const uint8_t *)"report.csv", 10, (const uint8_t *)".csv", 4) == 1);
    chk(gs_str_ends_with((const uint8_t *)"report.txt", 10, (const uint8_t *)".csv", 4) == 0);
    chk(gs_str_ends_with((const uint8_t *)"a", 1, (const uint8_t *)"ab", 2) == 0);

    chk(gs_str_find_byte((const uint8_t *)"a,b,c", 5, ',') == 1);
    chk(gs_str_find_byte((const uint8_t *)"abc", 3, ',') == -1);
    chk(gs_str_find_byte((const uint8_t *)"", 0, 'a') == -1);

    /* 2. gs_csv_escape_field */
    n = gs_csv_escape_field((const uint8_t *)"plain", 5, esc, sizeof(esc));
    chk(n == 5 && eq_n(esc, 5, "plain"));

    n = gs_csv_escape_field((const uint8_t *)"a,b", 3, esc, sizeof(esc));
    chk(n == 5 && eq_n(esc, 5, "\"a,b\""));

    const char *qsrc = "say \"hi\"\r\nbye";
    n = gs_csv_escape_field((const uint8_t *)qsrc, 13, esc, sizeof(esc));
    chk(n == 17 && eq_n(esc, 17, "\"say \"\"hi\"\"\r\nbye\""));

    /* overflow guard -5 */
    uint8_t tiny[4];
    chk(gs_csv_escape_field((const uint8_t *)"a,b", 3, tiny, 4) == -5);
    chk(gs_csv_escape_field((const uint8_t *)"plain", 5, tiny, 4) == -5);

    /* 3. gs_csv_parse_field */
    /* unquoted followed by comma */
    n = gs_csv_parse_field((const uint8_t *)"alpha,beta", 10, &cons, out, sizeof(out));
    chk(n == 5 && cons == 5 && eq_n(out, 5, "alpha"));

    /* unquoted at CRLF */
    n = gs_csv_parse_field((const uint8_t *)"end\r\nnext", 9, &cons, out, sizeof(out));
    chk(n == 3 && cons == 3 && eq_n(out, 3, "end"));

    /* quoted with doubled quotes and comma/CRLF inside */
    n = gs_csv_parse_field(esc, 17, &cons, out, sizeof(out));
    chk(n == 13 && cons == 17 && eq_n(out, 13, qsrc));

    /* quoted followed by comma */
    const char *qrow = "\"x,y\",z";
    n = gs_csv_parse_field((const uint8_t *)qrow, 7, &cons, out, sizeof(out));
    chk(n == 3 && cons == 5 && eq_n(out, 3, "x,y"));

    /* empty field at comma */
    n = gs_csv_parse_field((const uint8_t *)",rest", 5, &cons, out, sizeof(out));
    chk(n == 0 && cons == 0);

    /* negative: unterminated quote, junk after quote, bare quote in unquoted, overflow */
    chk(gs_csv_parse_field((const uint8_t *)"\"unterminated", 13, &cons, out, sizeof(out)) == -1);
    chk(gs_csv_parse_field((const uint8_t *)"\"ok\"junk", 8, &cons, out, sizeof(out)) == -1);
    chk(gs_csv_parse_field((const uint8_t *)"bad\"quote", 9, &cons, out, sizeof(out)) == -1);
    chk(gs_csv_parse_field((const uint8_t *)"abcdef", 6, &cons, out, 3) == -5);

    /* emit summary */
    uint8_t obuf[128];
    Arena o;
    gs_arena_init(&o, obuf, sizeof(obuf));
    gs_arena_append_cstr(&o, g_fail == 0 ? "GS_RT_P13_SELFTEST=PASS " : "GS_RT_P13_SELFTEST=FAIL ");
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
