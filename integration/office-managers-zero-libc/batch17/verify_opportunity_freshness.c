/*
 * verify_opportunity_freshness.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-opportunity-freshness.mjs (11,785 B)
 * Mirrors integration/office-managers/opportunity-freshness.gs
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

#define NONE_SENT (-99999L)
static int v_age(i64 p, i64 a) { return (p == 0 && a == NONE_SENT) || (p == 1 && a >= 0 && a <= 3650); }
static int v_opt_age(i64 a) { return a == NONE_SENT || (a >= 0 && a <= 3650); }
static int v_opt_rel(i64 r) { return r == NONE_SENT || (r >= -3650 && r <= 3650); }
static int valid_of(const i64 *v) {
    return (v[0] >= 0 && v[0] <= 4 && v_age(v[1], v[2]) && v_age(v[3], v[4]) &&
            v_opt_age(v[5]) && v_opt_rel(v[6]) && v_opt_rel(v[7]) && v[8] >= 0 && v[8] <= 120);
}
static i64 of_reason(const i64 *v) {
    if (!valid_of(v)) return -1;
    if (v[0] == 1) return 1;
    if (v[0] == 2) return 2;
    if (v[3] == 1 && (v[1] == 0 || v[4] <= v[2])) return 3;
    if (v[0] == 3 && v[1] == 0) return 4;
    if (v[6] != NONE_SENT && v[6] < 0 && (v[1] == 0 || (0 - v[2]) <= v[6])) return 5;
    if (v[7] != NONE_SENT && v[7] < 0 && (v[1] == 0 || (0 - v[2]) <= v[7])) return 6;
    if (v[8] > 0 && v[6] != NONE_SENT && v[6] >= 0) return 7;
    if (v[1] == 1) return v[2] > 30 ? 8 : 9;
    if (v[0] == 4 || v[5] == NONE_SENT) return 0;
    return v[5] > 30 ? 8 : 9;
}
static i64 of_state(const i64 *v) {
    i64 r = of_reason(v);
    if (r < 0 || r > 9) return -1;
    if (r == 0) return 0;
    if (r == 1 || r == 4 || r == 7 || r == 9) return 1;
    if (r == 2) return 2;
    if (r == 3) return 3;
    return 4;
}
static i64 of_review(const i64 *v) {
    i64 s = of_state(v);
    if (s < 0) return -1;
    return (s == 3 || s == 4) ? 1 : 0;
}

static int run_guards(i64 *gp, i64 *gf) {
    const i64 bad[14][9] = {
        {-1,0,NONE_SENT,0,NONE_SENT,NONE_SENT,NONE_SENT,NONE_SENT,0},
        { 5,0,NONE_SENT,0,NONE_SENT,NONE_SENT,NONE_SENT,NONE_SENT,0},
        { 0,1,NONE_SENT,0,NONE_SENT,NONE_SENT,NONE_SENT,NONE_SENT,0},
        { 0,0,5,0,NONE_SENT,NONE_SENT,NONE_SENT,NONE_SENT,0},
        { 0,0,NONE_SENT,1,-1,NONE_SENT,NONE_SENT,NONE_SENT,0},
        { 0,0,NONE_SENT,1,3651,NONE_SENT,NONE_SENT,NONE_SENT,0},
        { 0,0,NONE_SENT,0,NONE_SENT,-1,NONE_SENT,NONE_SENT,0},
        { 0,0,NONE_SENT,0,NONE_SENT,3651,NONE_SENT,NONE_SENT,0},
        { 0,0,NONE_SENT,0,NONE_SENT,NONE_SENT,-3651,NONE_SENT,0},
        { 0,0,NONE_SENT,0,NONE_SENT,NONE_SENT,NONE_SENT,3651,0},
        { 0,0,NONE_SENT,0,NONE_SENT,NONE_SENT,NONE_SENT,NONE_SENT,-1},
        { 0,0,NONE_SENT,0,NONE_SENT,NONE_SENT,NONE_SENT,NONE_SENT,121},
        { 9,0,NONE_SENT,0,NONE_SENT,NONE_SENT,NONE_SENT,NONE_SENT,0},
        { 0,2,NONE_SENT,0,NONE_SENT,NONE_SENT,NONE_SENT,NONE_SENT,0},
    };
    for (int i = 0; i < 14; i++) {
        if (of_state(bad[i]) == -1 && of_reason(bad[i]) == -1 && of_review(bad[i]) == -1) (*gp)++;
        else (*gf)++;
    }
    /* Law 1: executing always CURRENT, reason=1, review=0 */
    const i64 l1[9] = {1,1,90,1,1,120,-10,-5,0};
    if (of_state(l1) == 1 && of_reason(l1) == 1 && of_review(l1) == 0) (*gp)++; else (*gf)++;
    /* Law 2: terminal never requires review */
    const i64 l2[9] = {2,1,10,1,5,60,-20,-10,0};
    if (of_state(l2) == 2 && of_review(l2) == 0) (*gp)++; else (*gf)++;
    /* Law 3: pause at/after positive always PAUSED */
    const i64 l3[9] = {0,1,10,1,10,20,NONE_SENT,NONE_SENT,0};
    if (of_state(l3) == 3 && of_reason(l3) == 3 && of_review(l3) == 1) (*gp)++; else (*gf)++;
    /* Law 4: overdue positive anchor (>30d) reviews */
    const i64 l4[9] = {0,1,31,0,NONE_SENT,NONE_SENT,NONE_SENT,NONE_SENT,0};
    if (of_state(l4) == 4 && of_reason(l4) == 8 && of_review(l4) == 1) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    static const struct { i64 a[9]; i64 st, rsn, rev; } cases[21] = {
        {{1,1,90,1,1,120,-10,-5,0},         1, 1, 0},
        {{2,1,10,1,5,60,-20,-10,0},         2, 2, 0},
        {{0,0,NONE_SENT,1,5,10,NONE_SENT,NONE_SENT,0}, 3, 3, 1},
        {{0,1,10,1,3,20,NONE_SENT,NONE_SENT,0},        3, 3, 1},
        {{0,1,10,1,10,20,NONE_SENT,NONE_SENT,0},       3, 3, 1},
        {{0,1,5,1,12,60,NONE_SENT,NONE_SENT,0},        1, 9, 0},
        {{3,0,NONE_SENT,0,NONE_SENT,200,-10,-5,0},     1, 4, 0},
        {{3,1,45,0,NONE_SENT,60,NONE_SENT,NONE_SENT,0},4, 8, 1},
        {{0,0,NONE_SENT,0,NONE_SENT,5,-1,NONE_SENT,0}, 4, 5, 1},
        {{0,1,10,0,NONE_SENT,20,-10,NONE_SENT,0},      4, 5, 1},
        {{0,1,2,0,NONE_SENT,20,-10,NONE_SENT,0},       1, 9, 0},
        {{0,0,NONE_SENT,0,NONE_SENT,5,NONE_SENT,-1,0}, 4, 6, 1},
        {{0,1,1,0,NONE_SENT,15,NONE_SENT,-5,0},        1, 9, 0},
        {{0,0,NONE_SENT,0,NONE_SENT,100,0,NONE_SENT,6},1, 7, 0},
        {{0,1,90,0,NONE_SENT,120,45,NONE_SENT,12},     1, 7, 0},
        {{0,1,30,0,NONE_SENT,90,NONE_SENT,NONE_SENT,0},1, 9, 0},
        {{0,1,31,0,NONE_SENT,90,NONE_SENT,NONE_SENT,0},4, 8, 1},
        {{4,0,NONE_SENT,0,NONE_SENT,120,NONE_SENT,NONE_SENT,0}, 0, 0, 0},
        {{0,0,NONE_SENT,0,NONE_SENT,NONE_SENT,NONE_SENT,NONE_SENT,0}, 0, 0, 0},
        {{0,0,NONE_SENT,0,NONE_SENT,30,NONE_SENT,NONE_SENT,0},  1, 9, 0},
        {{0,0,NONE_SENT,0,NONE_SENT,31,NONE_SENT,NONE_SENT,0},  4, 8, 1},
    };
    for (int i = 0; i < 21; i++) {
        if (of_state(cases[i].a) == cases[i].st &&
            of_reason(cases[i].a) == cases[i].rsn &&
            of_review(cases[i].a) == cases[i].rev) (*pp)++;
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
        i64 v[9]; for (int i = 0; i < 9; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 9; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (n < 9) res = -1;
        else if (str_eq(mode, "state")) res = of_state(v);
        else if (str_eq(mode, "reason")) res = of_reason(v);
        else if (str_eq(mode, "review")) res = of_review(v);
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
        const char *tag = "opportunity-freshness-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"opportunity-freshness", 21);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_OPPORTUNITY_FRESHNESS PASS parity=" : "OM_VERIFY_OPPORTUNITY_FRESHNESS FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/21 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/18 total=");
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
