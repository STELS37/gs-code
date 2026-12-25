/*
 * verify_opportunity_policy.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-opportunity-policy.mjs (8,247 B)
 * Mirrors integration/office-managers/opportunity-policy.gs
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

static i64 opp_is_active(i64 st) {
    if (st < 0 || st > 1000) return -1;
    return (st >= 1 && st <= 8) ? 0 : 1;
}
static i64 opp_may_reconcile(i64 st) {
    if (st < 0 || st > 1000) return -1;
    return (st >= 1 && st <= 9) ? 0 : 1;
}
static i64 opp_outreach_allowed(i64 st) {
    if (st < 0 || st > 1000) return -1;
    return (st >= 10 && st <= 18) ? 1 : 0;
}
static i64 opp_demand_transition(i64 prev, i64 out_cat) {
    if (prev < 0 || prev > 1 || out_cat < 0 || out_cat > 2) return -1;
    if (out_cat == 1) return 1;
    if (out_cat == 2) return 0;
    return prev;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (opp_is_active(-1) == -1) (*gp)++; else (*gf)++;
    if (opp_is_active(1001) == -1) (*gp)++; else (*gf)++;
    if (opp_may_reconcile(-1) == -1) (*gp)++; else (*gf)++;
    if (opp_outreach_allowed(1001) == -1) (*gp)++; else (*gf)++;
    if (opp_demand_transition(2, 0) == -1) (*gp)++; else (*gf)++;
    if (opp_demand_transition(0, 3) == -1) (*gp)++; else (*gf)++;
    /* Law: non-active 1..8 never reconcilable, never outreach */
    int l1 = 1;
    for (i64 s = 1; s <= 8; s++) {
        if (opp_is_active(s) != 0 || opp_may_reconcile(s) != 0 || opp_outreach_allowed(s) != 0) l1 = 0;
    }
    if (l1) (*gp)++; else (*gf)++;
    /* Law: outreach allowed 10..18 always implies active & reconcilable */
    int l2 = 1;
    for (i64 s = 10; s <= 18; s++) {
        if (opp_outreach_allowed(s) != 1 || opp_is_active(s) != 1 || opp_may_reconcile(s) != 1) l2 = 0;
    }
    if (l2) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    /* EMPTY=0 */
    if (opp_is_active(0) == 1 && opp_may_reconcile(0) == 1 && opp_outreach_allowed(0) == 0) (*pp)++; else (*pf)++;
    /* NON_ACTIVE boundaries */
    if (opp_is_active(1) == 0 && opp_may_reconcile(1) == 0 && opp_outreach_allowed(1) == 0) (*pp)++; else (*pf)++;
    if (opp_is_active(8) == 0 && opp_may_reconcile(8) == 0 && opp_outreach_allowed(8) == 0) (*pp)++; else (*pf)++;
    /* STRATEGIC_DEVELOPMENT=9 */
    if (opp_is_active(9) == 1 && opp_may_reconcile(9) == 0 && opp_outreach_allowed(9) == 0) (*pp)++; else (*pf)++;
    /* COMMERCIAL_PROGRESS=10..17 & READY_OUTREACH=18 */
    if (opp_is_active(10) == 1 && opp_may_reconcile(10) == 1 && opp_outreach_allowed(10) == 1) (*pp)++; else (*pf)++;
    if (opp_is_active(18) == 1 && opp_may_reconcile(18) == 1 && opp_outreach_allowed(18) == 1) (*pp)++; else (*pf)++;
    /* Other active 19, 1000 */
    if (opp_is_active(19) == 1 && opp_may_reconcile(19) == 1 && opp_outreach_allowed(19) == 0) (*pp)++; else (*pf)++;
    if (opp_is_active(1000) == 1 && opp_may_reconcile(1000) == 1 && opp_outreach_allowed(1000) == 0) (*pp)++; else (*pf)++;
    /* demand_transition */
    if (opp_demand_transition(0, 0) == 0) (*pp)++; else (*pf)++;
    if (opp_demand_transition(1, 0) == 1) (*pp)++; else (*pf)++;
    if (opp_demand_transition(0, 1) == 1) (*pp)++; else (*pf)++;
    if (opp_demand_transition(1, 1) == 1) (*pp)++; else (*pf)++;
    if (opp_demand_transition(1, 2) == 0) (*pp)++; else (*pf)++;
    if (opp_demand_transition(0, 2) == 0) (*pp)++; else (*pf)++;

    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[2]; for (int i = 0; i < 2; i++) { v[i] = 0; }
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 2; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "active")) res = (n < 1) ? -1 : opp_is_active(v[0]);
        else if (str_eq(mode, "reconcile")) res = (n < 1) ? -1 : opp_may_reconcile(v[0]);
        else if (str_eq(mode, "outreach")) res = (n < 1) ? -1 : opp_outreach_allowed(v[0]);
        else if (str_eq(mode, "demand")) res = (n < 2) ? -1 : opp_demand_transition(v[0], v[1]);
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
        const char *tag = "opportunity-policy-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"opportunity-policy", 18);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_OPPORTUNITY_POLICY PASS parity=" : "OM_VERIFY_OPPORTUNITY_POLICY FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/14 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/8 total=");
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
