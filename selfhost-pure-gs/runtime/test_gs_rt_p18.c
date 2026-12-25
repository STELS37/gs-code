/* Zero-libc Phase 18 stdlib selftest (pure SysV AMD64 freestanding) */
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

/* Existing exports verified from gs_rt_json.s & gs_rt_path.s */
extern int64_t gs_json_validate_strict(const uint8_t *buf, uint64_t len, Arena *scratch);
extern int64_t gs_path_is_safe_rel(const uint8_t *path, uint64_t len);

/* New exports from gs_rt_p18.s */
extern int64_t gs_json_find_field(const uint8_t *json, uint64_t len, const char *key,
                                  const uint8_t **val_out, uint64_t *vlen_out);
extern int64_t gs_path_normalize(const uint8_t *in, uint64_t len, uint8_t *out, uint64_t cap);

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

static void run_tests(void) {
    /* 1. gs_json_validate_strict & gs_json_find_field */
    uint8_t sb[256];
    Arena scratch;
    gs_arena_init(&scratch, sb, sizeof(sb));

    const char *doc = " { \"name\" : \"gs\", \"ver\": 18, \"ok\": true, \"nil\": null, \"arr\": [1, {\"k\":\"v\"}], \"esc\": \"a\\u0042c\" } ";
    uint64_t dlen = slen(doc);
    chk(gs_json_validate_strict((const uint8_t *)doc, dlen, &scratch) == 0);

    const uint8_t *vp = 0;
    uint64_t vl = 0;
    chk(gs_json_find_field((const uint8_t *)doc, dlen, "name", &vp, &vl) == 1 && eq_n(vp, vl, "\"gs\""));
    chk(gs_json_find_field((const uint8_t *)doc, dlen, "ver", &vp, &vl) == 1 && eq_n(vp, vl, "18"));
    chk(gs_json_find_field((const uint8_t *)doc, dlen, "ok", &vp, &vl) == 1 && eq_n(vp, vl, "true"));
    chk(gs_json_find_field((const uint8_t *)doc, dlen, "nil", &vp, &vl) == 1 && eq_n(vp, vl, "null"));
    chk(gs_json_find_field((const uint8_t *)doc, dlen, "arr", &vp, &vl) == 1 && eq_n(vp, vl, "[1, {\"k\":\"v\"}]"));
    chk(gs_json_find_field((const uint8_t *)doc, dlen, "esc", &vp, &vl) == 1 && eq_n(vp, vl, "\"a\\u0042c\""));
    chk(gs_json_find_field((const uint8_t *)doc, dlen, "missing", &vp, &vl) == 0);
    chk(gs_json_find_field((const uint8_t *)"{}", 2, "a", &vp, &vl) == 0);

    /* JSON negative cases */
    chk(gs_json_find_field((const uint8_t *)0, 2, "a", &vp, &vl) == -1);
    chk(gs_json_find_field((const uint8_t *)"{}", 2, (const char *)0, &vp, &vl) == -1);
    chk(gs_json_find_field((const uint8_t *)"[1,2]", 5, "a", &vp, &vl) == -1);
    chk(gs_json_find_field((const uint8_t *)"{\"a\" 1}", 7, "a", &vp, &vl) == -1);
    chk(gs_json_find_field((const uint8_t *)"{\"a\":\"\x01\"}", 9, "a", &vp, &vl) < 0);

    /* Strict trailing garbage rejection */
    const char *bad_trail = "{\"a\":1} junk";
    chk(gs_json_validate_strict((const uint8_t *)bad_trail, slen(bad_trail), &scratch) < 0);

    /* 2. gs_path_is_safe_rel & gs_path_normalize */
    chk(gs_path_is_safe_rel((const uint8_t *)"a/b/c", 5) == 1);
    chk(gs_path_is_safe_rel((const uint8_t *)"../x", 4) == 0);
    chk(gs_path_is_safe_rel((const uint8_t *)"/etc/passwd", 11) == 0);

    uint8_t out[64];
    int64_t n;

    n = gs_path_normalize((const uint8_t *)"a//b/./c/../d", 13, out, sizeof(out));
    chk(n == 5 && eq_n(out, 5, "a/b/d"));

    n = gs_path_normalize((const uint8_t *)"/var//log/./nginx/../app/", 25, out, sizeof(out));
    chk(n == 12 && eq_n(out, 12, "/var/log/app"));

    n = gs_path_normalize((const uint8_t *)"/", 1, out, sizeof(out));
    chk(n == 1 && eq_n(out, 1, "/"));

    n = gs_path_normalize((const uint8_t *)"///", 3, out, sizeof(out));
    chk(n == 1 && eq_n(out, 1, "/"));

    n = gs_path_normalize((const uint8_t *)"/a/..", 5, out, sizeof(out));
    chk(n == 1 && eq_n(out, 1, "/"));

    n = gs_path_normalize((const uint8_t *)".", 1, out, sizeof(out));
    chk(n == 1 && eq_n(out, 1, "."));

    n = gs_path_normalize((const uint8_t *)"a/..", 4, out, sizeof(out));
    chk(n == 1 && eq_n(out, 1, "."));

    /* Path negative cases: traversal escape, NULL, empty, NUL byte, overflow */
    chk(gs_path_normalize((const uint8_t *)"..", 2, out, sizeof(out)) == -1);
    chk(gs_path_normalize((const uint8_t *)"a/../../b", 9, out, sizeof(out)) == -1);
    chk(gs_path_normalize((const uint8_t *)"/../etc", 7, out, sizeof(out)) == -1);
    chk(gs_path_normalize((const uint8_t *)"", 0, out, sizeof(out)) == -1);
    chk(gs_path_normalize((const uint8_t *)0, 3, out, sizeof(out)) == -1);
    chk(gs_path_normalize((const uint8_t *)"a/b", 3, (uint8_t *)0, sizeof(out)) == -1);
    chk(gs_path_normalize((const uint8_t *)"a\0b", 3, out, sizeof(out)) == -1);
    chk(gs_path_normalize((const uint8_t *)"a/b/c", 5, out, 4) == -5);
}

void _start(void) {
    run_tests();
    uint8_t ob[128];
    Arena out;
    gs_arena_init(&out, ob, sizeof(ob));
    gs_arena_append_cstr(&out, "GS_RT_P18_SELFTEST=");
    gs_arena_append_cstr(&out, g_fail == 0 ? "PASS " : "FAIL ");
    gs_arena_append_u64_dec(&out, g_pass);
    gs_arena_append_cstr(&out, "/");
    gs_arena_append_u64_dec(&out, g_pass + g_fail);
    gs_arena_append_cstr(&out, "\n");
    gs_sys_write(1, out.base, out.pos);
    gs_sys_exit_group(g_fail == 0 ? 0 : 1);
}
