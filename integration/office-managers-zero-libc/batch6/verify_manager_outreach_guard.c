/*
 * verify_manager_outreach_guard.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-manager-outreach-guard.mjs (13,338 B)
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
static int trans_ok(i64 from_s, i64 to_s) {
    return (to_s == 1 && from_s == 0)
        || (to_s == 2 && (from_s == 1 || from_s == 3 || from_s == 0))
        || (to_s == 3 && from_s == 1)
        || (to_s == 4 && (from_s == 0 || from_s == 1 || from_s == 3));
}
static i64 outreach_transition(i64 from_s, i64 to_s, i64 has_ev) {
    if (from_s < 0 || from_s > 5 || to_s < 0 || to_s > 4 || !bool_ok(has_ev)) return -1;
    if (from_s == 5) return 1;
    if (!trans_ok(from_s, to_s)) return 2;
    if (to_s == 2 && has_ev == 0) return 3;
    return 0;
}
static i64 outreach_prepare(i64 pol_st, i64 ex_st, i64 live, i64 conc) {
    if (pol_st < 0 || pol_st > 2 || ex_st < 0 || ex_st > 5 || !bool_ok(live) || !bool_ok(conc)) return -1;
    if (pol_st != 0) return 2;
    if (ex_st == 4) return 1;
    if (ex_st != 5) return 3;
    if (live == 1) return 4;
    if (conc == 1) return 5;
    return 0;
}
static i64 outreach_canon_path(i64 is_abs, i64 res, i64 in_root, i64 marker, i64 reg_ok, i64 is_fam, i64 exp_fam) {
    if (!bool_ok(is_abs) || !bool_ok(res) || !bool_ok(in_root) || !bool_ok(marker)
        || !bool_ok(reg_ok) || !bool_ok(is_fam) || !bool_ok(exp_fam)) return -1;
    if (is_abs == 0) return 1;
    if (res == 0) return 2;
    if (in_root == 0) return 3;
    if (marker == 0) return 4;
    if (reg_ok == 0) return 5;
    if (is_fam == 1) return 6;
    return 0;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (outreach_transition(6, 1, 0) == -1) (*gp)++; else (*gf)++;
    if (outreach_transition(0, 5, 0) == -1) (*gp)++; else (*gf)++;
    if (outreach_transition(0, 2, 2) == -1) (*gp)++; else (*gf)++;
    if (outreach_prepare(3, 5, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (outreach_prepare(0, 6, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (outreach_prepare(0, 5, 2, 0) == -1) (*gp)++; else (*gf)++;
    if (outreach_canon_path(2, 1, 1, 1, 1, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (outreach_canon_path(1, 1, 1, 1, 1, 0, 2) == -1) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *tp, i64 *pp, i64 *cp, i64 *gp, i64 *pf) {
    /* transitions */
    struct { i64 f, t, e, exp; } tcases[] = {
        { 0,1,0,0 }, { 0,2,1,0 }, { 0,2,0,3 }, { 0,4,0,0 }, { 1,2,1,0 },
        { 1,3,0,0 }, { 1,4,0,0 }, { 3,2,1,0 }, { 3,4,0,0 }, { 2,1,0,2 },
        { 4,0,0,2 }, { 5,1,0,1 },
    };
    for (u64 i=0; i<sizeof(tcases)/sizeof(tcases[0]); i++) {
        if (outreach_transition(tcases[i].f, tcases[i].t, tcases[i].e) == tcases[i].exp) (*tp)++; else (*pf)++;
    }
    /* prepare */
    struct { i64 ps, ex, lv, cc, exp; } pcases[] = {
        { 0,5,0,0,0 }, { 0,4,0,0,1 }, { 1,5,0,0,2 }, { 2,5,0,0,2 },
        { 0,1,0,0,3 }, { 0,5,1,0,4 }, { 0,5,0,1,5 },
    };
    for (u64 i=0; i<sizeof(pcases)/sizeof(pcases[0]); i++) {
        if (outreach_prepare(pcases[i].ps, pcases[i].ex, pcases[i].lv, pcases[i].cc) == pcases[i].exp) (*pp)++; else (*pf)++;
    }
    /* canonical path */
    struct { i64 a,b,c,d,e,f,g, exp; } ccases[] = {
        { 1,1,1,1,1,0,0,0 }, { 0,1,1,1,1,0,0,1 }, { 1,0,1,1,1,0,0,2 },
        { 1,1,0,1,1,0,0,3 }, { 1,1,1,0,1,0,0,4 }, { 1,1,1,1,0,0,0,5 },
        { 1,1,1,1,1,1,0,6 }, { 1,1,1,1,1,1,1,6 },
    };
    for (u64 i=0; i<sizeof(ccases)/sizeof(ccases[0]); i++) {
        if (outreach_canon_path(ccases[i].a, ccases[i].b, ccases[i].c, ccases[i].d,
                                ccases[i].e, ccases[i].f, ccases[i].g) == ccases[i].exp) (*cp)++; else (*pf)++;
    }
    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[7]; for (int i=0;i<7;i++) { v[i]=0; }
        i64 n = argc - 3;
        for (i64 i=0; i<n && i<7; i++) {
            if (!parse_i64(argv[3+i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "trans") && n >= 3) res = outreach_transition(v[0], v[1], v[2]);
        else if (str_eq(mode, "prep") && n >= 4) res = outreach_prepare(v[0], v[1], v[2], v[3]);
        else if (str_eq(mode, "path") && n >= 7) res = outreach_canon_path(v[0], v[1], v[2], v[3], v[4], v[5], v[6]);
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
    i64 tp = 0, pp = 0, cp = 0, gp = 0, pf = 0;
    int ok = run_suite(&tp, &pp, &cp, &gp, &pf);
    i64 parity = tp + pp + cp;
    i64 total = parity + gp;
    if (argc == 2 && str_eq(argv[1], "--json")) {
        const char *tag = "manager-outreach-guard-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"manager-outreach-guard", 22);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"status", 6, ok ? (const u8 *)"PASS" : (const u8 *)"FAIL", 4);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"trans_passed", 12, tp);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"prep_passed", 11, pp);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"path_passed", 11, cp);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_MANAGER_OUTREACH_GUARD PASS parity=" : "OM_VERIFY_MANAGER_OUTREACH_GUARD FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, parity); (void)gs_arena_append_cstr(&g_out, "/27 guards=");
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
