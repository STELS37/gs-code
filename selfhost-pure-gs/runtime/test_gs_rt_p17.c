/* Zero-libc Phase 17 stdlib selftest (pure SysV AMD64 freestanding) */
typedef unsigned char uint8_t;
typedef unsigned int uint32_t;
typedef long int64_t;
typedef unsigned long uint64_t;

typedef struct {
    uint8_t *base;
    uint64_t cap;
    uint64_t pos;
} Arena;

typedef struct {
    uint64_t major;
    uint64_t minor;
    uint64_t patch;
    const uint8_t *pre;
    uint64_t pre_len;
} SemVer;

extern void gs_arena_init(Arena *a, uint8_t *buf, uint64_t cap);
extern int64_t gs_arena_append_cstr(Arena *a, const char *s);
extern int64_t gs_arena_append_u64_dec(Arena *a, uint64_t v);
extern int64_t gs_sys_write(int64_t fd, const void *buf, uint64_t len);
extern void gs_sys_exit_group(int64_t code) __attribute__((noreturn));

extern int64_t gs_utf8_decode_one(const uint8_t *src, uint64_t len, uint32_t *cp_out);
extern int64_t gs_utf8_validate(const uint8_t *src, uint64_t len);
extern int64_t gs_semver_parse(const uint8_t *src, uint64_t len, SemVer *out);
extern int64_t gs_semver_cmp(const SemVer *a, const SemVer *b);

static uint64_t g_pass = 0, g_fail = 0;

static void chk(int cond) {
    if (cond) g_pass++; else g_fail++;
}

static uint64_t slen(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int sv_parse(const char *s, SemVer *out) {
    return gs_semver_parse((const uint8_t *)s, slen(s), out) == 0;
}

static void run_tests(void) {
    /* 1. gs_utf8_decode_one & gs_utf8_validate (RFC 3629) */
    uint32_t cp = 0;
    const uint8_t ascii[] = { 'A' };
    chk(gs_utf8_decode_one(ascii, 1, &cp) == 1 && cp == 0x41);

    /* 2-byte: U+00E9 'é' (C3 A9) */
    const uint8_t u2[] = { 0xC3, 0xA9 };
    chk(gs_utf8_decode_one(u2, 2, &cp) == 2 && cp == 0x00E9);

    /* 3-byte: U+20AC '€' (E2 82 AC) */
    const uint8_t u3[] = { 0xE2, 0x82, 0xAC };
    chk(gs_utf8_decode_one(u3, 3, &cp) == 3 && cp == 0x20AC);

    /* 4-byte: U+1F600 '😀' (F0 9F 98 80) */
    const uint8_t u4[] = { 0xF0, 0x9F, 0x98, 0x80 };
    chk(gs_utf8_decode_one(u4, 4, &cp) == 4 && cp == 0x1F600);

    /* Max valid codepoint U+10FFFF (F4 8F BF BF) */
    const uint8_t umax[] = { 0xF4, 0x8F, 0xBF, 0xBF };
    chk(gs_utf8_decode_one(umax, 4, &cp) == 4 && cp == 0x10FFFF);

    /* Validate mixed valid string (4 codepoints) */
    const uint8_t mix[] = { 'A', 0xC3, 0xA9, 0xE2, 0x82, 0xAC, 0xF0, 0x9F, 0x98, 0x80 };
    chk(gs_utf8_validate(mix, sizeof(mix)) == 4);
    chk(gs_utf8_validate((const uint8_t *)"", 0) == 0);
    chk(gs_utf8_validate((const uint8_t *)0, 1) == -1);

    /* UTF-8 negative cases: NULL, empty, lone continuation, overlong, surrogate, > U+10FFFF, truncated */
    chk(gs_utf8_decode_one((const uint8_t *)0, 1, &cp) == -1);
    chk(gs_utf8_decode_one(ascii, 0, &cp) == -1);
    const uint8_t cont[] = { 0x80 };
    chk(gs_utf8_decode_one(cont, 1, &cp) == -1);
    const uint8_t ov2[] = { 0xC0, 0xAF };                 /* overlong '/' */
    chk(gs_utf8_decode_one(ov2, 2, &cp) == -1);
    const uint8_t ov2b[] = { 0xC1, 0xBF };
    chk(gs_utf8_decode_one(ov2b, 2, &cp) == -1);
    const uint8_t ov3[] = { 0xE0, 0x80, 0xAF };           /* overlong 3-byte */
    chk(gs_utf8_decode_one(ov3, 3, &cp) == -1);
    const uint8_t ov4[] = { 0xF0, 0x80, 0x80, 0xAF };     /* overlong 4-byte */
    chk(gs_utf8_decode_one(ov4, 4, &cp) == -1);
    const uint8_t sur1[] = { 0xED, 0xA0, 0x80 };          /* U+D800 */
    chk(gs_utf8_decode_one(sur1, 3, &cp) == -1);
    const uint8_t sur2[] = { 0xED, 0xBF, 0xBF };          /* U+DFFF */
    chk(gs_utf8_decode_one(sur2, 3, &cp) == -1);
    const uint8_t gt_max[] = { 0xF4, 0x90, 0x80, 0x80 };  /* U+110000 */
    chk(gs_utf8_decode_one(gt_max, 4, &cp) == -1);
    const uint8_t lead_f5[] = { 0xF5, 0x80, 0x80, 0x80 };
    chk(gs_utf8_decode_one(lead_f5, 4, &cp) == -1);
    chk(gs_utf8_decode_one(u3, 2, &cp) == -1);            /* truncated 3-byte */
    chk(gs_utf8_decode_one(u4, 3, &cp) == -1);            /* truncated 4-byte */
    chk(gs_utf8_validate(sur1, 3) == -1);

    /* 2. gs_semver_parse & gs_semver_cmp (SemVer 2.0.0) */
    SemVer a, b;
    chk(sv_parse("1.2.3", &a) && a.major == 1 && a.minor == 2 && a.patch == 3 && a.pre_len == 0);
    chk(sv_parse("0.0.0", &a) && a.major == 0 && a.minor == 0 && a.patch == 0);
    chk(sv_parse("1.0.0-alpha.1+build.001", &a) && a.major == 1 && a.pre_len == 7);
    chk(sv_parse("18446744073709551615.0.0", &a) && a.major == 18446744073709551615ULL);

    /* SemVer negative cases */
    chk(gs_semver_parse((const uint8_t *)0, 5, &a) == -1);
    chk(gs_semver_parse((const uint8_t *)"1.2.3", 5, (SemVer *)0) == -1);
    chk(!sv_parse("", &a));
    chk(!sv_parse("1.2", &a));
    chk(!sv_parse("1.2.3.4", &a));
    chk(!sv_parse("01.2.3", &a));
    chk(!sv_parse("1.02.3", &a));
    chk(!sv_parse("1.2.03", &a));
    chk(!sv_parse("18446744073709551616.0.0", &a)); /* u64 overflow */
    chk(!sv_parse("1.2.3-", &a));
    chk(!sv_parse("1.2.3+", &a));
    chk(!sv_parse("1.2.3-01", &a));
    chk(!sv_parse("1.2.3-a..b", &a));
    chk(!sv_parse("1.2.3+a..b", &a));
    chk(!sv_parse("1.2.3_bad", &a));

    /* SemVer precedence ordering per SemVer 2.0.0 §11 */
    chk(sv_parse("1.0.0+a", &a) && sv_parse("1.0.0+b", &b) && gs_semver_cmp(&a, &b) == 0);
    chk(sv_parse("1.0.0-alpha", &a) && sv_parse("1.0.0", &b) && gs_semver_cmp(&a, &b) == -1);
    chk(sv_parse("1.0.0", &a) && sv_parse("1.0.0-alpha", &b) && gs_semver_cmp(&a, &b) == 1);
    chk(sv_parse("1.0.0-alpha", &a) && sv_parse("1.0.0-alpha.1", &b) && gs_semver_cmp(&a, &b) == -1);
    chk(sv_parse("1.0.0-alpha.1", &a) && sv_parse("1.0.0-alpha.beta", &b) && gs_semver_cmp(&a, &b) == -1);
    chk(sv_parse("1.0.0-beta.2", &a) && sv_parse("1.0.0-beta.11", &b) && gs_semver_cmp(&a, &b) == -1);
    chk(sv_parse("1.0.0-beta.11", &a) && sv_parse("1.0.0-rc.1", &b) && gs_semver_cmp(&a, &b) == -1);
    chk(sv_parse("1.2.3", &a) && sv_parse("2.0.0", &b) && gs_semver_cmp(&a, &b) == -1);
}

void _start(void) {
    run_tests();
    uint8_t ob[128];
    Arena out;
    gs_arena_init(&out, ob, sizeof(ob));
    gs_arena_append_cstr(&out, "GS_RT_P17_SELFTEST=");
    gs_arena_append_cstr(&out, g_fail == 0 ? "PASS " : "FAIL ");
    gs_arena_append_u64_dec(&out, g_pass);
    gs_arena_append_cstr(&out, "/");
    gs_arena_append_u64_dec(&out, g_pass + g_fail);
    gs_arena_append_cstr(&out, "\n");
    gs_sys_write(1, out.base, out.pos);
    gs_sys_exit_group(g_fail == 0 ? 0 : 1);
}
