/* Zero-libc Phase 19 stdlib selftest (pure SysV AMD64 freestanding) */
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

/* New exports from gs_rt_p19.s */
extern int64_t gs_glob_match(const uint8_t *pat, uint64_t plen,
                             const uint8_t *str, uint64_t slen);
extern int64_t gs_env_parse_line(const uint8_t *line, uint64_t len,
                                 uint8_t *kout, uint64_t kcap,
                                 uint8_t *vout, uint64_t vcap,
                                 uint64_t *klen_out, uint64_t *vlen_out);

static uint64_t g_pass = 0, g_fail = 0;

static uint64_t slen(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int eq_n(const uint8_t *a, uint64_t n, const char *b) {
    if (slen(b) != n) return 0;
    for (uint64_t j = 0; j < n; j++) {
        if (a[j] != (uint8_t)b[j]) return 0;
    }
    return 1;
}

static void chk(int cond) {
    if (cond) g_pass++; else g_fail++;
}

static int64_t gmatch(const char *p, const char *s) {
    return gs_glob_match((const uint8_t *)p, slen(p), (const uint8_t *)s, slen(s));
}

static void run_tests(void) {
    /* 1. gs_glob_match */
    chk(gmatch("", "") == 1);
    chk(gmatch("*", "") == 1);
    chk(gmatch("***", "") == 1);
    chk(gmatch("?", "") == 0);
    chk(gmatch("abc", "abc") == 1);
    chk(gmatch("abc", "abd") == 0);
    chk(gmatch("a?c", "abc") == 1);
    chk(gmatch("a?c", "ac") == 0);
    chk(gmatch("*.elf", "test_gs_rt_p19.elf") == 1);
    chk(gmatch("*.elf", "test_gs_rt_p19.c") == 0);
    chk(gmatch("gs_*_p1?", "gs_rt_p19") == 1);
    chk(gmatch("gs_*_p1?", "gs_rt_p20") == 0);
    chk(gmatch("a*b*c", "axxbxxbxxc") == 1);
    chk(gmatch("a*b*c", "axxbxxd") == 0);
    /* Non-backtracking ReDoS stress test (would blow up naive recursion) */
    chk(gmatch("*a*a*a*a*a*a*a*b", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa") == 0);
    /* NULL guards */
    chk(gs_glob_match((const uint8_t *)0, 0, (const uint8_t *)"a", 1) == -1);
    chk(gs_glob_match((const uint8_t *)"a", 1, (const uint8_t *)0, 0) == -1);

    /* 2. gs_env_parse_line */
    uint8_t kb[64], vb[64];
    uint64_t kl = 99, vl = 99;
    int64_t rc;

    /* Blank and comment lines */
    rc = gs_env_parse_line((const uint8_t *)"", 0, kb, sizeof(kb), vb, sizeof(vb), &kl, &vl);
    chk(rc == 0 && kl == 0 && vl == 0);
    rc = gs_env_parse_line((const uint8_t *)"   \t  \r", 7, kb, sizeof(kb), vb, sizeof(vb), &kl, &vl);
    chk(rc == 0 && kl == 0 && vl == 0);
    rc = gs_env_parse_line((const uint8_t *)"  # full comment", 16, kb, sizeof(kb), vb, sizeof(vb), &kl, &vl);
    chk(rc == 0 && kl == 0 && vl == 0);

    /* Simple unquoted + trailing whitespace + inline comment */
    const char *l1 = "FOO_1=bar_baz   # inline comment";
    rc = gs_env_parse_line((const uint8_t *)l1, slen(l1), kb, sizeof(kb), vb, sizeof(vb), &kl, &vl);
    chk(rc == 1 && eq_n(kb, kl, "FOO_1") && eq_n(vb, vl, "bar_baz"));

    /* Unquoted hash without preceding space is literal */
    const char *l2 = "URL=http://a#b";
    rc = gs_env_parse_line((const uint8_t *)l2, slen(l2), kb, sizeof(kb), vb, sizeof(vb), &kl, &vl);
    chk(rc == 1 && eq_n(kb, kl, "URL") && eq_n(vb, vl, "http://a#b"));

    /* export prefix + CRLF */
    const char *l3 = "  export  GS_MODE=strict\r";
    rc = gs_env_parse_line((const uint8_t *)l3, slen(l3), kb, sizeof(kb), vb, sizeof(vb), &kl, &vl);
    chk(rc == 1 && eq_n(kb, kl, "GS_MODE") && eq_n(vb, vl, "strict"));

    /* Empty value */
    const char *l4 = "EMPTY=";
    rc = gs_env_parse_line((const uint8_t *)l4, slen(l4), kb, sizeof(kb), vb, sizeof(vb), &kl, &vl);
    chk(rc == 1 && eq_n(kb, kl, "EMPTY") && vl == 0);

    /* Single-quoted literal (preserves backslash and #) */
    const char *l5 = "SQ='a\\nb # raw'  # tail";
    rc = gs_env_parse_line((const uint8_t *)l5, slen(l5), kb, sizeof(kb), vb, sizeof(vb), &kl, &vl);
    chk(rc == 1 && eq_n(kb, kl, "SQ") && eq_n(vb, vl, "a\\nb # raw"));

    /* Double-quoted with valid escapes */
    const char *l6 = "DQ=\"hi\\n\\t\\\"\\\\!\" # ok";
    rc = gs_env_parse_line((const uint8_t *)l6, slen(l6), kb, sizeof(kb), vb, sizeof(vb), &kl, &vl);
    chk(rc == 1 && eq_n(kb, kl, "DQ") && eq_n(vb, vl, "hi\n\t\"\\!"));

    /* Key starting with "export" but no space */
    const char *l7 = "export_dir=/tmp";
    rc = gs_env_parse_line((const uint8_t *)l7, slen(l7), kb, sizeof(kb), vb, sizeof(vb), &kl, &vl);
    chk(rc == 1 && eq_n(kb, kl, "export_dir") && eq_n(vb, vl, "/tmp"));

    /* Negative cases: invalid key, missing '=', bad escape, unterminated quote, trailing garbage, ctrl, overflow, NULL */
    chk(gs_env_parse_line((const uint8_t *)"1BAD=x", 6, kb, sizeof(kb), vb, sizeof(vb), &kl, &vl) == -1);
    chk(gs_env_parse_line((const uint8_t *)"BAD-KEY=x", 9, kb, sizeof(kb), vb, sizeof(vb), &kl, &vl) == -1);
    chk(gs_env_parse_line((const uint8_t *)"NOEQUALS", 8, kb, sizeof(kb), vb, sizeof(vb), &kl, &vl) == -1);
    chk(gs_env_parse_line((const uint8_t *)"A=\"\\q\"", 6, kb, sizeof(kb), vb, sizeof(vb), &kl, &vl) == -1);
    chk(gs_env_parse_line((const uint8_t *)"A='unterm", 9, kb, sizeof(kb), vb, sizeof(vb), &kl, &vl) == -1);
    chk(gs_env_parse_line((const uint8_t *)"A=\"ok\" junk", 11, kb, sizeof(kb), vb, sizeof(vb), &kl, &vl) == -1);
    chk(gs_env_parse_line((const uint8_t *)"A=b\x01c", 5, kb, sizeof(kb), vb, sizeof(vb), &kl, &vl) == -1);
    chk(gs_env_parse_line((const uint8_t *)"A=b\0c", 5, kb, sizeof(kb), vb, sizeof(vb), &kl, &vl) == -1);
    chk(gs_env_parse_line((const uint8_t *)"LONGKEY=1", 9, kb, 4, vb, sizeof(vb), &kl, &vl) == -5);
    chk(gs_env_parse_line((const uint8_t *)"A=longval", 9, kb, sizeof(kb), vb, 4, &kl, &vl) == -5);
    chk(gs_env_parse_line((const uint8_t *)0, 1, kb, sizeof(kb), vb, sizeof(vb), &kl, &vl) == -1);
    chk(gs_env_parse_line((const uint8_t *)"A=1", 3, (uint8_t *)0, sizeof(kb), vb, sizeof(vb), &kl, &vl) == -1);
}

void _start(void) {
    run_tests();
    uint8_t ob[128];
    Arena out;
    gs_arena_init(&out, ob, sizeof(ob));
    gs_arena_append_cstr(&out, "GS_RT_P19_SELFTEST=");
    gs_arena_append_cstr(&out, g_fail == 0 ? "PASS " : "FAIL ");
    gs_arena_append_u64_dec(&out, g_pass);
    gs_arena_append_cstr(&out, "/");
    gs_arena_append_u64_dec(&out, g_pass + g_fail);
    gs_arena_append_cstr(&out, "\n");
    gs_sys_write(1, out.base, out.pos);
    gs_sys_exit_group(g_fail == 0 ? 0 : 1);
}
