/*
 * verify_manager_case_policy.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-manager-case-policy.mjs (11,637 B)
 * Mirrors integration/office-managers/manager-case-policy.gs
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

static int b_ok(i64 v) { return v == 0 || v == 1; }
static int st_ok(i64 v) { return v >= 0 && v <= 8; }
static int ct_ok(i64 v) { return v >= 0 && v <= 5; }
static int sc_ok(i64 v) { return v >= -10000 && v <= 10000; }
static int wip_ok(i64 v) { return v >= -1000 && v <= 1000; }
static int ep_ok(i64 v) { return v >= 0 && v <= 4000000000L; }

static int is_acct_raw(i64 ct, i64 sc, i64 ps) {
    return ct == 1 || ct == 2 || (ct == 3 && sc == 1 && ps == 1);
}
static i64 mcm_prio(i64 s) {
    if (!sc_ok(s)) return -1;
    if (s == 0) return 1;
    if (s >= 300) return 3;
    if (s >= 200) return 2;
    return s < 100 ? 0 : 1;
}
static i64 mcm_wip(i64 lim) {
    if (!wip_ok(lim)) return -1;
    return (lim >= 1 && lim <= 10) ? lim : 3;
}
static i64 mcm_acct(i64 ct, i64 sc, i64 ps) {
    if (!ct_ok(ct) || !b_ok(sc) || !b_ok(ps)) return -1;
    return is_acct_raw(ct, sc, ps) ? 1 : 0;
}
static i64 mcm_blocked(i64 st, i64 ct, i64 sc, i64 ps) {
    if (!st_ok(st) || !ct_ok(ct) || !b_ok(sc) || !b_ok(ps)) return -1;
    return (st == 1 || (st >= 2 && st <= 6) || is_acct_raw(ct, sc, ps)) ? 1 : 0;
}
static i64 mcm_term(i64 st, i64 he, i64 hr) {
    if (!st_ok(st) || !b_ok(he) || !b_ok(hr)) return -1;
    if (st < 2 || st > 8) return 0;
    if (st == 2 || st == 4 || st == 7) return he == 1 ? 1 : 0;
    return (he == 1 || hr == 1) ? 1 : 0;
}
static i64 mcm_cancel(i64 st, i64 hp) {
    if (!st_ok(st) || !b_ok(hp)) return -1;
    return (st == 3 && hp == 1) ? 1 : 0;
}
static i64 mcm_ext(const i64 *v) {
    for (int i = 0; i < 8; i++) if (!b_ok(v[i])) return -1;
    if (v[0]) return 5;
    if (v[1]) return 4;
    if (!v[2] && v[3]) return 3;
    if (v[4] && !v[2] && v[5]) return 3;
    if (v[4] && !v[2] && v[6]) return 2;
    if (v[4] && !v[2] && v[7]) return 1;
    return 0;
}
static i64 mcm_cmp(const i64 *v) {
    if (!b_ok(v[0]) || !sc_ok(v[1]) || !ep_ok(v[2]) || v[3] < 0 ||
        !b_ok(v[4]) || !sc_ok(v[5]) || !ep_ok(v[6]) || v[7] < 0) return -2;
    if (v[0] > v[4]) return -1;
    if (v[0] < v[4]) return 1;
    if (v[1] > v[5]) return -1;
    if (v[1] < v[5]) return 1;
    if (v[2] < v[6]) return -1;
    if (v[2] > v[6]) return 1;
    if (v[3] < v[7]) return -1;
    if (v[3] > v[7]) return 1;
    return 0;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (mcm_prio(99999) == -1) (*gp)++; else (*gf)++;
    if (mcm_prio(-10001) == -1) (*gp)++; else (*gf)++;
    if (mcm_wip(5000) == -1) (*gp)++; else (*gf)++;
    if (mcm_acct(9, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (mcm_acct(1, 2, 0) == -1) (*gp)++; else (*gf)++;
    if (mcm_blocked(9, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (mcm_blocked(0, 6, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (mcm_term(4, 2, 0) == -1) (*gp)++; else (*gf)++;
    if (mcm_term(-1, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (mcm_cancel(3, -1) == -1) (*gp)++; else (*gf)++;
    const i64 bad_ext[8] = {2,0,0,0,0,0,0,0};
    if (mcm_ext(bad_ext) == -1) (*gp)++; else (*gf)++;
    const i64 bad_cmp0[8] = {2,100,10,1,1,100,10,1};
    const i64 bad_cmp1[8] = {1,100,10,1,1,100,10,-1};
    if (mcm_cmp(bad_cmp0) == -2) (*gp)++; else (*gf)++;
    if (mcm_cmp(bad_cmp1) == -2) (*gp)++; else (*gf)++;
    /* Law 1: priority_level always in [0,3] for valid score */
    if (mcm_prio(0) == 1 && mcm_prio(-50) == 0 && mcm_prio(300) == 3) (*gp)++; else (*gf)++;
    /* Law 2: wip_limit always in [1,10] for valid raw limit */
    if (mcm_wip(0) == 3 && mcm_wip(11) == 3 && mcm_wip(7) == 7) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    static const struct { i64 s, exp; } prio[11] = {
        {-50,0},{0,1},{25,0},{99,0},{100,1},{150,1},{199,1},{200,2},{299,2},{300,3},{500,3}
    };
    for (int i = 0; i < 11; i++) { if (mcm_prio(prio[i].s) == prio[i].exp) (*pp)++; else (*pf)++; }

    static const struct { i64 w, exp; } wip[8] = {
        {-5,3},{0,3},{1,1},{3,3},{7,7},{10,10},{11,3},{99,3}
    };
    for (int i = 0; i < 8; i++) { if (mcm_wip(wip[i].w) == wip[i].exp) (*pp)++; else (*pf)++; }

    static const struct { i64 ct, sc, ps, exp; } acct[9] = {
        {0,0,0,0},{1,0,0,1},{2,0,0,1},{3,0,0,0},{3,1,0,0},{3,0,1,0},{3,1,1,1},{4,1,1,0},{5,1,1,0}
    };
    for (int i = 0; i < 9; i++) { if (mcm_acct(acct[i].ct, acct[i].sc, acct[i].ps) == acct[i].exp) (*pp)++; else (*pf)++; }

    static const struct { i64 st, ct, sc, ps, exp; } blk[12] = {
        {0,0,0,0,0},{1,0,0,0,1},{2,0,0,0,1},{3,0,0,0,1},{4,0,0,0,1},{5,0,0,0,1},
        {6,0,0,0,1},{7,0,0,0,0},{8,0,0,0,0},{0,1,0,0,1},{0,3,1,1,1},{0,3,1,0,0}
    };
    for (int i = 0; i < 12; i++) { if (mcm_blocked(blk[i].st, blk[i].ct, blk[i].sc, blk[i].ps) == blk[i].exp) (*pp)++; else (*pf)++; }

    static const struct { i64 st, he, hr, exp; } term[16] = {
        {0,1,1,0},{1,1,1,0},{2,0,1,0},{2,1,0,1},{3,0,0,0},{3,0,1,1},{3,1,0,1},{4,0,1,0},
        {4,1,0,1},{5,0,1,1},{6,0,1,1},{6,0,0,0},{7,0,1,0},{7,1,0,1},{8,0,1,1},{8,0,0,0}
    };
    for (int i = 0; i < 16; i++) { if (mcm_term(term[i].st, term[i].he, term[i].hr) == term[i].exp) (*pp)++; else (*pf)++; }

    static const struct { i64 st, hp, exp; } can[5] = {
        {0,1,0},{2,1,0},{3,0,0},{3,1,1},{5,1,0}
    };
    for (int i = 0; i < 5; i++) { if (mcm_cancel(can[i].st, can[i].hp) == can[i].exp) (*pp)++; else (*pf)++; }

    static const struct { i64 a[8]; i64 exp; } ext[9] = {
        {{0,0,0,0,0,0,0,0}, 0},
        {{1,1,0,1,1,1,1,1}, 5},
        {{0,1,0,1,1,1,1,1}, 4},
        {{0,0,0,1,1,0,1,1}, 3},
        {{0,0,1,1,1,1,1,1}, 0},
        {{0,0,0,0,1,1,1,1}, 3},
        {{0,0,0,0,1,0,1,1}, 2},
        {{0,0,0,0,1,0,0,1}, 1},
        {{0,0,0,0,0,1,1,1}, 0},
    };
    for (int i = 0; i < 9; i++) { if (mcm_ext(ext[i].a) == ext[i].exp) (*pp)++; else (*pf)++; }

    static const struct { i64 a[8]; i64 exp; } cmp[9] = {
        {{1,100,200,1,0,300,100,1}, -1},
        {{0,300,100,1,1,100,200,1},  1},
        {{1,200,200,1,1,100,100,1}, -1},
        {{1,100,100,1,1,200,100,1},  1},
        {{1,100,100,1,1,100,200,1}, -1},
        {{1,100,200,1,1,100,100,1},  1},
        {{1,100,100,1,1,100,100,2}, -1},
        {{1,100,100,2,1,100,100,1},  1},
        {{1,100,100,1,1,100,100,1},  0},
    };
    for (int i = 0; i < 9; i++) { if (mcm_cmp(cmp[i].a) == cmp[i].exp) (*pp)++; else (*pf)++; }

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
        if (str_eq(mode, "prio")) res = (n < 1) ? -1 : mcm_prio(v[0]);
        else if (str_eq(mode, "wip")) res = (n < 1) ? -1 : mcm_wip(v[0]);
        else if (str_eq(mode, "acct")) res = (n < 3) ? -1 : mcm_acct(v[0], v[1], v[2]);
        else if (str_eq(mode, "blocked")) res = (n < 4) ? -1 : mcm_blocked(v[0], v[1], v[2], v[3]);
        else if (str_eq(mode, "term")) res = (n < 3) ? -1 : mcm_term(v[0], v[1], v[2]);
        else if (str_eq(mode, "cancel")) res = (n < 2) ? -1 : mcm_cancel(v[0], v[1]);
        else if (str_eq(mode, "ext")) res = (n < 8) ? -1 : mcm_ext(v);
        else if (str_eq(mode, "cmp")) res = (n < 8) ? -2 : mcm_cmp(v);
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
        const char *tag = "manager-case-policy-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"manager-case-policy", 19);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_MANAGER_CASE_POLICY PASS parity=" : "OM_VERIFY_MANAGER_CASE_POLICY FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/79 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/15 total=");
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
