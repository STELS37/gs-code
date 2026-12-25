/*
 * verify_downward_gate.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-downward-gate.mjs (15,284 B)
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

static inline int bool_ok(i64 v) { return v == 0 || v == 1; }
static inline i64 min2(i64 a, i64 b) { return a <= b ? a : b; }

static i64 dg_resolve_authority_core(i64 decl, i64 ceil, i64 side_ok, i64 reg, i64 prof) {
    if (decl < 0 || decl > 3 || ceil < 0 || ceil > 3 || !bool_ok(side_ok) || !bool_ok(reg) || prof < -1 || prof > 3)
        return -1;
    if (reg == 0) return 10;
    if (side_ok == 0) return 11;
    if (decl > ceil) return 12;
    if (prof == -1) return min2(decl, ceil);
    return min2(min2(decl, ceil), prof);
}

static i64 dg_drop_bp_core(i64 cur, i64 prop) {
    if (cur <= 0 || prop <= 0) return -1;
    if (prop >= cur) return 0;
    return ((cur - prop) * 10000L) / cur;
}

static i64 dg_obs_check_core(i64 cur, i64 sup_bp, i64 side_m, i64 active, i64 conf_bp, i64 min_conf,
                             i64 curr_m, i64 unit_m, i64 norm_ok, i64 norm_amt, i64 auth_ok, i64 auth_rank) {
    if (cur <= 0 || sup_bp <= 0 || sup_bp > 10000 || !bool_ok(side_m) || !bool_ok(active)
        || conf_bp < 0 || conf_bp > 10000 || min_conf <= 0 || min_conf > 10000
        || !bool_ok(curr_m) || !bool_ok(unit_m) || !bool_ok(norm_ok) || !bool_ok(auth_ok)
        || auth_rank < 0 || auth_rank > 3)
        return -1;
    i64 mask = (side_m == 0 ? 2 : 0)
             + (active == 0 ? 4 : 0)
             + (conf_bp < min_conf ? 8 : 0)
             + (curr_m == 0 ? 16 : 0)
             + (unit_m == 0 ? 32 : 0)
             + ((norm_ok == 0 || norm_amt <= 0) ? 64 : 0)
             + (auth_ok == 0 ? 128 : 0)
             + (auth_rank < 2 ? 256 : 0);
    if (mask > 0) return mask;
    return (norm_amt * 10000L <= cur * sup_bp) ? 0 : 1;
}

static i64 dg_evaluate_move_core(i64 cur, i64 prop, i64 pol_pres, i64 pol_ok, i64 max_drop,
                                 i64 min_indep, i64 min_qual, i64 min_strong,
                                 i64 indep, i64 qual, i64 strong, i64 pin_ok) {
    if (!bool_ok(pol_pres) || !bool_ok(pol_ok) || !bool_ok(pin_ok)
        || indep < 0 || qual < 0 || strong < 0
        || max_drop < 0 || max_drop > 10000
        || min_indep < 0 || min_qual < 0 || min_strong < 0)
        return -1;
    if (cur <= 0 || prop <= 0) return 2;
    if (prop >= cur) return 1;
    if (pol_pres == 0) return 3;
    if (pol_ok == 0 || max_drop == 0 || min_indep < 1 || min_qual < 1 || min_strong < 1) return 4;
    if ((cur - prop) * 10000L > cur * max_drop) return 5;
    if (indep < min_indep || qual < min_qual || strong < min_strong) return 7;
    if (pin_ok == 0) return 6;
    return 0;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (dg_resolve_authority_core(4, 3, 1, 1, -1) == -1) (*gp)++; else (*gf)++;
    if (dg_resolve_authority_core(2, 3, 2, 1, -1) == -1) (*gp)++; else (*gf)++;
    if (dg_resolve_authority_core(2, 3, 1, 1, -2) == -1) (*gp)++; else (*gf)++;
    if (dg_drop_bp_core(0, 9500) == -1) (*gp)++; else (*gf)++;
    if (dg_drop_bp_core(10000, -1) == -1) (*gp)++; else (*gf)++;
    if (dg_obs_check_core(0, 9900, 1, 1, 9000, 8000, 1, 1, 1, 9500, 1, 3) == -1) (*gp)++; else (*gf)++;
    if (dg_obs_check_core(10000, 10001, 1, 1, 9000, 8000, 1, 1, 1, 9500, 1, 3) == -1) (*gp)++; else (*gf)++;
    if (dg_obs_check_core(10000, 9900, 1, 1, 9000, 8000, 1, 1, 1, 9500, 1, 4) == -1) (*gp)++; else (*gf)++;
    if (dg_evaluate_move_core(10000, 9500, 2, 1, 1000, 2, 2, 1, 2, 2, 1, 1) == -1) (*gp)++; else (*gf)++;
    if (dg_evaluate_move_core(10000, 9500, 1, 1, 10001, 2, 2, 1, 2, 2, 1, 1) == -1) (*gp)++; else (*gf)++;
    if (dg_evaluate_move_core(10000, 9500, 1, 1, 1000, 2, 2, 1, -1, 2, 1, 1) == -1) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *ap, i64 *dp, i64 *op, i64 *mp, i64 *gp, i64 *pf) {
    /* 1. authority resolution (9 cases) */
    struct { i64 a,b,c,d,e, exp; } auth_cases[] = {
        { 3, 3, 1, 1, -1, 3 }, { 2, 3, 1, 1, -1, 2 }, { 2, 2, 1, 1, 1, 1 },
        { 1, 1, 1, 1, -1, 1 }, { 0, 0, 1, 1, -1, 0 }, { 2, 3, 1, 0, -1, 10 },
        { 2, 3, 0, 1, -1, 11 }, { 3, 2, 1, 1, -1, 12 }, { 3, 3, 1, 1, 2, 2 }
    };
    for (u64 i = 0; i < sizeof(auth_cases)/sizeof(auth_cases[0]); i++) {
        if (dg_resolve_authority_core(auth_cases[i].a, auth_cases[i].b, auth_cases[i].c,
                                      auth_cases[i].d, auth_cases[i].e) == auth_cases[i].exp) (*ap)++; else (*pf)++;
    }
    /* 2. drop basis points (5 cases) */
    struct { i64 cur, prop, exp; } drop_cases[] = {
        { 10000, 9500, 500 }, { 10000, 10000, 0 }, { 10000, 10500, 0 },
        { 10000, 9000, 1000 }, { 300, 200, 3333 }
    };
    for (u64 i = 0; i < sizeof(drop_cases)/sizeof(drop_cases[0]); i++) {
        if (dg_drop_bp_core(drop_cases[i].cur, drop_cases[i].prop) == drop_cases[i].exp) (*dp)++; else (*pf)++;
    }
    /* 3. observation checks (7 cases) */
    if (dg_obs_check_core(10000, 9900, 1, 1, 9000, 8000, 1, 1, 1, 9900, 1, 3) == 0) (*op)++; else (*pf)++;
    if (dg_obs_check_core(10000, 9900, 1, 1, 9000, 8000, 1, 1, 1, 9901, 1, 3) == 1) (*op)++; else (*pf)++;
    if (dg_obs_check_core(10000, 9900, 0, 1, 9000, 8000, 1, 1, 1, 9500, 1, 3) == 2) (*op)++; else (*pf)++;
    if (dg_obs_check_core(10000, 9900, 1, 0, 7000, 8000, 1, 1, 1, 9500, 1, 3) == 12) (*op)++; else (*pf)++;
    if (dg_obs_check_core(10000, 9900, 1, 1, 9000, 8000, 0, 0, 1, 9500, 1, 3) == 48) (*op)++; else (*pf)++;
    if (dg_obs_check_core(10000, 9900, 1, 1, 9000, 8000, 1, 1, 0, 0, 0, 1) == 448) (*op)++; else (*pf)++;
    if (dg_obs_check_core(10000, 9900, 1, 1, 9000, 8000, 1, 1, 1, 9000, 1, 2) == 0) (*op)++; else (*pf)++;
    /* 4. evaluate move decisions (8 cases: codes 0..7) */
    if (dg_evaluate_move_core(10000, 9500, 1, 1, 1000, 2, 2, 1, 2, 2, 1, 1) == 0) (*mp)++; else (*pf)++;
    if (dg_evaluate_move_core(10000, 10000, 1, 1, 1000, 2, 2, 1, 0, 0, 0, 1) == 1) (*mp)++; else (*pf)++;
    if (dg_evaluate_move_core(10000, 0, 1, 1, 1000, 2, 2, 1, 2, 2, 1, 1) == 2) (*mp)++; else (*pf)++;
    if (dg_evaluate_move_core(10000, 9500, 0, 1, 1000, 2, 2, 1, 2, 2, 1, 1) == 3) (*mp)++; else (*pf)++;
    if (dg_evaluate_move_core(10000, 9500, 1, 0, 1000, 2, 2, 1, 2, 2, 1, 1) == 4) (*mp)++; else (*pf)++;
    if (dg_evaluate_move_core(10000, 8999, 1, 1, 1000, 2, 2, 1, 2, 2, 1, 1) == 5) (*mp)++; else (*pf)++;
    if (dg_evaluate_move_core(10000, 9500, 1, 1, 1000, 2, 2, 1, 2, 2, 1, 0) == 6) (*mp)++; else (*pf)++;
    if (dg_evaluate_move_core(10000, 9500, 1, 1, 1000, 2, 2, 1, 1, 2, 1, 1) == 7) (*mp)++; else (*pf)++;

    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[12]; for (int i = 0; i < 12; i++) v[i] = 0;
        for (i64 i = 3; i < argc && (i - 3) < 12; i++) {
            if (!parse_i64(argv[i], &v[i - 3])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "auth") && argc - 3 >= 5)
            res = dg_resolve_authority_core(v[0], v[1], v[2], v[3], v[4]);
        else if (str_eq(mode, "drop") && argc - 3 >= 2)
            res = dg_drop_bp_core(v[0], v[1]);
        else if (str_eq(mode, "obs") && argc - 3 >= 12)
            res = dg_obs_check_core(v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8], v[9], v[10], v[11]);
        else if (str_eq(mode, "move") && argc - 3 >= 12)
            res = dg_evaluate_move_core(v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8], v[9], v[10], v[11]);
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

    i64 ap = 0, dp = 0, op = 0, mp = 0, gp = 0, pf = 0;
    int ok = run_suite(&ap, &dp, &op, &mp, &gp, &pf);
    i64 parity = ap + dp + op + mp;
    i64 total = parity + gp;

    if (argc == 2 && str_eq(argv[1], "--json")) {
        const char *tag = "downward-gate-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"downward-gate", 13);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"status", 6, ok ? (const u8 *)"PASS" : (const u8 *)"FAIL", 4);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"auth_passed", 11, ap);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"drop_passed", 11, dp);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"obs_passed", 10, op);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"move_passed", 11, mp);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"parity_passed", 13, parity);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_DOWNWARD_GATE PASS parity=" : "OM_VERIFY_DOWNWARD_GATE FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, parity); (void)gs_arena_append_cstr(&g_out, "/29 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/11 total=");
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
