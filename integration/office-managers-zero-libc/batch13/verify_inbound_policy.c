/*
 * verify_inbound_policy.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-inbound-policy.mjs (7,933 B)
 * Mirrors integration/office-managers/inbound-policy.gs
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

static i64 ib_response_required(i64 code) {
    if (code < 0 || code > 1000) return -1;
    return (code >= 1 && code <= 10) ? 0 : 1;
}
static i64 ib_sla_debt_delta(i64 code, i64 ack) {
    if (code < 0 || code > 1000 || ack < 0 || ack > 1) return -1;
    if (code >= 1 && code <= 10) return 0;
    return (ack == 1) ? 0 : 1;
}
static i64 ib_outcome_category(i64 code) {
    if (code < 0 || code > 1000) return -1;
    if (code == 0) return 0;
    if (code == 7 || code == 8 || code == 9) return 2;
    if (code >= 1 && code <= 10) return 1;
    return 3;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (ib_response_required(-1) == -1) (*gp)++; else (*gf)++;
    if (ib_response_required(1001) == -1) (*gp)++; else (*gf)++;
    if (ib_outcome_category(-5) == -1) (*gp)++; else (*gf)++;
    if (ib_outcome_category(1001) == -1) (*gp)++; else (*gf)++;
    if (ib_sla_debt_delta(-1, 0) == -1) (*gp)++; else (*gf)++;
    if (ib_sla_debt_delta(5, 2) == -1) (*gp)++; else (*gf)++;
    if (ib_sla_debt_delta(5, -1) == -1) (*gp)++; else (*gf)++;

    /* Law 1: non-response set 1..10 always has required=0 and debt=0 */
    int l1 = 1;
    for (i64 c = 1; c <= 10; c++) {
        if (ib_response_required(c) != 0 || ib_sla_debt_delta(c, 0) != 0 || ib_sla_debt_delta(c, 1) != 0) l1 = 0;
    }
    if (l1) (*gp)++; else (*gf)++;

    /* Law 2: actionable 11..1000 always requires response and has cat=3 */
    int l2 = 1;
    for (i64 c = 11; c <= 1000; c++) {
        if (ib_response_required(c) != 1 || ib_outcome_category(c) != 3 || ib_sla_debt_delta(c, 0) != 1 || ib_sla_debt_delta(c, 1) != 0) l2 = 0;
    }
    if (l2) (*gp)++; else (*gf)++;

    return (*gf == 0);
}

typedef struct { i64 code, exp_req, exp_cat; } Case;
static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    const Case cases[15] = {
        {    0, 1, 0 },
        {    1, 0, 1 },
        {    2, 0, 1 },
        {    3, 0, 1 },
        {    4, 0, 1 },
        {    5, 0, 1 },
        {    6, 0, 1 },
        {    7, 0, 2 },
        {    8, 0, 2 },
        {    9, 0, 2 },
        {   10, 0, 1 },
        {   11, 1, 3 },
        {   12, 1, 3 },
        {   13, 1, 3 },
        { 1000, 1, 3 },
    };
    for (int i = 0; i < 15; i++) {
        if (ib_response_required(cases[i].code) == cases[i].exp_req &&
            ib_outcome_category(cases[i].code) == cases[i].exp_cat &&
            ib_sla_debt_delta(cases[i].code, 0) == cases[i].exp_req &&
            ib_sla_debt_delta(cases[i].code, 1) == 0) {
            (*pp)++;
        } else {
            (*pf)++;
        }
    }
    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[2]; for (int i = 0; i < 2; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 2; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "required")) res = (n < 1) ? -1 : ib_response_required(v[0]);
        else if (str_eq(mode, "debt")) res = (n < 2) ? -1 : ib_sla_debt_delta(v[0], v[1]);
        else if (str_eq(mode, "category")) res = (n < 1) ? -1 : ib_outcome_category(v[0]);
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
        const char *tag = "inbound-policy-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"inbound-policy", 14);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_INBOUND_POLICY PASS parity=" : "OM_VERIFY_INBOUND_POLICY FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/15 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/9 total=");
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
