/*
 * verify_international_quote_currency.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-international-quote-currency.mjs (10,530 B)
 * Mirrors integration/office-managers/international-quote-currency.gs
 */
typedef unsigned char u8;
typedef unsigned long u64;
typedef long          i64;
typedef struct { u8 *base; u64 cap; u64 pos; } Arena;

extern i64  gs_sys_write_all(i64 fd, const void *buf, u64 count);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));
extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern i64  gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64  gs_cstr_len(const char *s);
extern i64  gs_arena_append_u8(Arena *a, u8 ch);
extern i64  gs_arena_append_cstr(Arena *a, const char *s);
extern i64  gs_arena_append_i64_dec(Arena *a, i64 val);
extern i64  gs_json_validate_strict(const u8 *buf, u64 len, Arena *scratch);
extern i64  gs_json_emit_kv_str(Arena *a, const u8 *k, u64 klen, const u8 *v, u64 vlen);
extern i64  gs_json_emit_kv_i64(Arena *a, const u8 *k, u64 klen, i64 val);
extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

static u8 g_out_buf[16384], g_jscratch_buf[2048];
static Arena g_out, g_jscratch;

static int str_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a), lb = gs_cstr_len(b);
    return la == lb && (int)gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}
static int parse_i64(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0; u64 i = 0;
    if (s[0] == '-') { neg = 1; i = 1; if (!s[1]) return 0; }
    i64 val = 0;
    for (; s[i]; i++) {
        u8 c = (u8)s[i];
        if (c < '0' || c > '9' || val > 900000000000000000L) return 0;
        val = val * 10 + (i64)(c - '0');
    }
    *out = neg ? -val : val;
    return 1;
}
static void write_cstr(i64 fd, const char *s) { (void)gs_sys_write_all(fd, s, gs_cstr_len(s)); }
static void write_i64_line(i64 fd, i64 v) {
    u8 buf[64]; Arena a; gs_arena_init(&a, buf, sizeof(buf));
    (void)gs_arena_append_i64_dec(&a, v); (void)gs_arena_append_u8(&a, '\n');
    (void)gs_sys_write_all(fd, a.base, a.pos);
}

static int is_bin(i64 v) { return v == 0 || v == 1; }
static int valid_intl(const i64 *v) {
    if (!(is_bin(v[0]) && is_bin(v[1]) && is_bin(v[2]) &&
          v[3] >= 0 && v[3] <= 64 &&
          is_bin(v[4]) && is_bin(v[5]) && is_bin(v[6]) && is_bin(v[7]))) return 0;
    if (v[0] == 0) return (v[1] == 0 && v[2] == 0 && v[3] == 0);
    return (v[3] >= 1 && (v[1] == 1 || v[2] == 1));
}
static i64 intl_reason(const i64 *v) {
    if (!valid_intl(v)) return -1;
    if (v[0] == 1 && v[1] == 1 && (v[2] == 1 || v[3] > 1)) return 1;
    if (v[4] == 1) return 2;
    if (v[5] == 1) return 3;
    if (v[6] == 1 && v[7] == 0) return 4;
    return 0;
}
static i64 intl_is(const i64 *v) {
    i64 r = intl_reason(v);
    if (r < 0) return -1;
    return (r > 0) ? 1 : 0;
}
static i64 intl_ccy(const i64 *v) { return intl_is(v); }

static int run_guards(i64 *gp, i64 *gf) {
    const i64 bad[11][8] = {
        {-1,0,0,0,0,0,0,0},
        { 2,0,0,0,0,0,0,0},
        { 1,1,0,65,0,0,0,0},
        { 1,1,0,-1,0,0,0,0},
        { 0,0,0,0,2,0,0,0},
        { 0,0,0,0,0,0,0,-1},
        { 0,1,0,0,0,0,0,0},
        { 0,0,1,0,0,0,0,0},
        { 0,0,0,1,0,0,0,0},
        { 1,0,0,0,0,0,0,0},
        { 1,0,0,2,0,0,0,0},
    };
    for (int i = 0; i < 11; i++) {
        if (intl_reason(bad[i]) == -1 && intl_is(bad[i]) == -1 && intl_ccy(bad[i]) == -1) (*gp)++;
        else (*gf)++;
    }
    /* Law 1: cross-border country codes strictly dominate explicit_domestic */
    const i64 xb[8] = {1,1,1,2,0,0,1,1};
    if (intl_reason(xb) == 1 && intl_is(xb) == 1 && intl_ccy(xb) == 1) (*gp)++; else (*gf)++;
    /* Law 2: explicit domestic blocks legacy foreign geo */
    const i64 dom[8] = {0,0,0,0,0,0,1,1};
    if (intl_reason(dom) == 0 && intl_is(dom) == 0 && intl_ccy(dom) == 0) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    static const struct { i64 a[8]; i64 reason, intl, ccy; } cases[14] = {
        {{0,0,0,0,0,0,0,0}, 0, 0, 0},
        {{1,0,1,1,0,0,0,0}, 0, 0, 0},
        {{1,0,1,2,0,0,0,0}, 0, 0, 0},
        {{1,1,0,1,0,0,0,0}, 0, 0, 0},
        {{1,1,1,2,0,0,0,0}, 1, 1, 1},
        {{1,1,0,2,0,0,0,0}, 1, 1, 1},
        {{1,1,1,2,0,0,1,1}, 1, 1, 1},
        {{0,0,0,0,1,1,1,0}, 2, 1, 1},
        {{1,0,1,1,1,0,0,0}, 2, 1, 1},
        {{0,0,0,0,0,1,0,0}, 3, 1, 1},
        {{0,0,0,0,0,0,1,0}, 4, 1, 1},
        {{0,0,0,0,0,0,1,1}, 0, 0, 0},
        {{0,0,0,0,0,0,0,1}, 0, 0, 0},
        {{0,0,0,0,0,1,1,1}, 3, 1, 1},
    };
    for (int i = 0; i < 14; i++) {
        if (intl_reason(cases[i].a) == cases[i].reason &&
            intl_is(cases[i].a) == cases[i].intl &&
            intl_ccy(cases[i].a) == cases[i].ccy) (*pp)++;
        else (*pf)++;
    }
    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[8]; for (int i = 0; i < 8; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 8; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (n < 8) res = -1;
        else if (str_eq(mode, "reason")) res = intl_reason(v);
        else if (str_eq(mode, "intl")) res = intl_is(v);
        else if (str_eq(mode, "ccy")) res = intl_ccy(v);
        else { write_cstr(2, "ERR_EVAL_MODE\n"); return 2; }
        write_i64_line(1, res);
        return 0;
    }
    if (argc == 2 && str_eq(argv[1], "--self-test-negative")) {
        i64 gp = 0, gf = 0;
        int ok = run_guards(&gp, &gf);
        write_cstr(1, "NEGATIVE_GUARDS passed="); write_i64_line(1, gp);
        (void)gf;
        return ok ? 0 : 1;
    }
    i64 pp = 0, gp = 0, pf = 0;
    int ok = run_suite(&pp, &gp, &pf);
    i64 total = pp + gp;
    if (argc == 2 && str_eq(argv[1], "--json")) {
        const char *tag = "international-quote-currency-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"international-quote-currency", 28);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"status", 6, ok ? (const u8 *)"PASS" : (const u8 *)"FAIL", 4);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"parity_passed", 13, pp);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"guards_passed", 13, gp);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"total_passed", 12, total);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"failed", 6, pf);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"suite_sha256", 12, hex, 64);
        (void)gs_arena_append_u8(&g_out, '}');
        if (gs_json_validate_strict(g_out.base, g_out.pos, &g_jscratch) != 0) {
            write_cstr(2, "ERR_JSON_INVALID\n"); return 3;
        }
        (void)gs_arena_append_u8(&g_out, '\n');
        (void)gs_sys_write_all(1, g_out.base, g_out.pos);
        return ok ? 0 : 1;
    }
    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_INTERNATIONAL_QUOTE_CURRENCY PASS parity=" : "OM_VERIFY_INTERNATIONAL_QUOTE_CURRENCY FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/14 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/13 total=");
    (void)gs_arena_append_i64_dec(&g_out, total); (void)gs_arena_append_cstr(&g_out, " failed=");
    (void)gs_arena_append_i64_dec(&g_out, pf); (void)gs_arena_append_u8(&g_out, '\n');
    (void)gs_sys_write_all(1, g_out.base, g_out.pos);
    return ok ? 0 : 1;
}

__asm__(
    ".text\n"
    ".globl _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  call gs_sys_exit_group\n"
);
