/*
 * verify_tender_item_reconciliation.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-tender-item-reconciliation.mjs (14,577 B)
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

static inline int unit_match(i64 eu, i64 pu) { return eu >= 0 && eu <= 2 && eu == pu; }

static i64 reconcile_status_vec(const i64 *r, i64 n) {
    if (n < 16) return -1;
    i64 cnt = r[0], sel = r[1], exp_q = r[2], exp_u = r[3], has_pl = r[4], has_pr = r[5];
    i64 i0_lot = r[6], i0_pid = r[7], i0_q = r[8], i1_lot = r[9], i1_pid = r[10], i1_q = r[11];
    i64 p0_u = r[12], p1_u = r[13], pl0_q = r[14], pl1_q = r[15];
    if (cnt != 1 && cnt != 2) return 1;
    if (sel < 0 || i0_lot < 0 || i0_pid < -1 || (cnt == 2 && (i1_lot < 0 || i1_pid < -1))) return 2;
    if (exp_q <= 0 || i0_q <= 0 || (cnt == 2 && i1_q <= 0)) return 3;
    if (i0_lot != sel || (cnt == 2 && i1_lot != sel)) return 4;
    if (cnt == 2 && i0_pid >= 0 && i0_pid == i1_pid) return 5;
    if (cnt == 2 && (i0_pid < 0 || i1_pid < 0 || has_pr != 1)) return 6;
    if ((cnt == 1 ? i0_q : (i0_q + i1_q)) != exp_q) return 7;
    if (cnt == 2 && has_pl != 1) return 8;
    if (has_pl == 1 && (i0_pid < 0 || i0_q != pl0_q || (cnt == 2 && (i1_pid < 0 || i1_q != pl1_q)))) return 9;
    if (has_pr == 1 && (i0_pid < 0 || !unit_match(exp_u, p0_u) || (cnt == 2 && (i1_pid < 0 || !unit_match(exp_u, p1_u))))) return 10;
    return 0;
}

static i64 reconcile_qty_vec(const i64 *r, i64 n) {
    if (reconcile_status_vec(r, n) != 0) return -1;
    return r[0] == 1 ? r[8] : (r[8] + r[11]);
}

static i64 reconcile_norm_vec(const i64 *r, i64 n) {
    if (n < 9) return -1;
    i64 cnt = r[0], chk = r[1], tot = r[2];
    i64 id0 = r[3], q0 = r[4], id1 = r[5], q1 = r[6], id2 = r[7], q2 = r[8];
    if (cnt < 1 || cnt > 3) return 1;
    if (id0 < 0 || (cnt >= 2 && id1 < 0) || (cnt == 3 && id2 < 0)) return 2;
    if ((cnt >= 2 && id0 == id1) || (cnt == 3 && (id0 == id2 || id1 == id2))) return 3;
    if (q0 <= 0 || (cnt >= 2 && q1 <= 0) || (cnt == 3 && q2 <= 0) || (chk == 1 && tot <= 0)) return 4;
    i64 sum_q = q0 + (cnt >= 2 ? q1 : 0) + (cnt == 3 ? q2 : 0);
    if (chk == 1 && sum_q != tot) return 5;
    return 0;
}

static int run_guards(i64 *gp, i64 *gf) {
    i64 s4[4] = { 1, 100, 50000, 0 };
    i64 bad_cnt[16] = { 3,100,5000,0,0,0,100,-1,5000,0,-1,0,0,0,0,0 };
    i64 bad_id[16]  = { 1,-1,5000,0,0,0,100,-1,5000,0,-1,0,0,0,0,0 };
    i64 bad_qty[16] = { 1,100,0,0,0,0,100,-1,5000,0,-1,0,0,0,0,0 };
    i64 n_short[3]  = { 1,0,0 };
    i64 n_cnt[9]    = { 4,0,0,1,10,2,10,3,10 };
    i64 n_id[9]     = { 1,0,0,-1,10,0,0,0,0 };
    i64 n_dup[9]    = { 2,0,0,5,10,5,20,0,0 };
    i64 n_qty[9]    = { 1,1,0,1,0,0,0,0,0 };
    i64 n_tot[9]    = { 2,1,25,1,10,2,20,0,0 };
    if (reconcile_status_vec(s4, 4) == -1) (*gp)++; else (*gf)++;
    if (reconcile_status_vec(bad_cnt, 16) == 1) (*gp)++; else (*gf)++;
    if (reconcile_status_vec(bad_id, 16) == 2) (*gp)++; else (*gf)++;
    if (reconcile_status_vec(bad_qty, 16) == 3) (*gp)++; else (*gf)++;
    if (reconcile_norm_vec(n_short, 3) == -1) (*gp)++; else (*gf)++;
    if (reconcile_norm_vec(n_cnt, 9) == 1) (*gp)++; else (*gf)++;
    if (reconcile_norm_vec(n_id, 9) == 2) (*gp)++; else (*gf)++;
    if (reconcile_norm_vec(n_dup, 9) == 3) (*gp)++; else (*gf)++;
    if (reconcile_norm_vec(n_qty, 9) == 4) (*gp)++; else (*gf)++;
    if (reconcile_norm_vec(n_tot, 9) == 5) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *rp, i64 *np, i64 *gp, i64 *pf) {
    struct { i64 v[16]; i64 es; i64 eq; } cases[] = {
        { {1,100,50000,0,0,0,100,-1,50000,0,-1,0,0,0,0,0}, 0, 50000 },
        { {1,101,125500,0,1,1,101,5001,125500,0,-1,0,0,0,125500,0}, 0, 125500 },
        { {1,102,800000,1,1,1,102,5002,800000,0,-1,0,1,0,800000,0}, 0, 800000 },
        { {1,103,24000,2,1,1,103,5003,24000,0,-1,0,2,0,24000,0}, 0, 24000 },
        { {2,200,75000,0,1,1,200,6001,30000,200,6002,45000,0,0,30000,45000}, 0, 75000 },
        { {2,201,123456,1,1,1,201,6010,12345,201,6011,111111,1,1,12345,111111}, 0, 123456 },
        { {2,202,16000,2,1,1,202,6020,10000,202,6021,6000,2,2,10000,6000}, 0, 16000 },
        { {1,300,5000,0,0,0,301,-1,5000,0,-1,0,0,0,0,0}, 4, -1 },
        { {2,302,5000,0,1,1,302,7001,2000,302,7001,3000,0,0,2000,3000}, 5, -1 },
        { {2,303,5000,0,1,0,303,7001,2000,303,7002,3000,0,0,2000,3000}, 6, -1 },
        { {2,304,5000,0,1,1,304,7001,2000,304,-1,3000,0,0,2000,3000}, 6, -1 },
        { {1,305,5000,0,1,1,305,7001,4999,0,-1,0,0,0,4999,0}, 7, -1 },
        { {2,306,5000,0,0,1,306,7001,2000,306,7002,3000,0,0,0,0}, 8, -1 },
        { {2,307,5000,0,1,1,307,7001,2000,307,7002,3000,0,0,2500,2500}, 9, -1 },
        { {1,308,5000,0,1,1,308,7001,5000,0,-1,0,1,0,5000,0}, 10, -1 },
    };
    for (u64 i = 0; i < sizeof(cases)/sizeof(cases[0]); i++) {
        if (reconcile_status_vec(cases[i].v, 16) == cases[i].es
            && reconcile_qty_vec(cases[i].v, 16) == cases[i].eq) (*rp)++; else (*pf)++;
    }
    i64 n1[9] = { 1,1,500,10,500,0,0,0,0 };
    i64 n2[9] = { 2,1,300,10,120,11,180,0,0 };
    i64 n3[9] = { 3,1,600,10,100,11,200,12,300 };
    i64 n4[9] = { 3,0,0,10,100,11,200,12,300 };
    if (reconcile_norm_vec(n1, 9) == 0) (*np)++; else (*pf)++;
    if (reconcile_norm_vec(n2, 9) == 0) (*np)++; else (*pf)++;
    if (reconcile_norm_vec(n3, 9) == 0) (*np)++; else (*pf)++;
    if (reconcile_norm_vec(n4, 9) == 0) (*np)++; else (*pf)++;

    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[16]; for (int i = 0; i < 16; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 16; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "status")) res = reconcile_status_vec(v, n);
        else if (str_eq(mode, "qty")) res = reconcile_qty_vec(v, n);
        else if (str_eq(mode, "norm")) res = reconcile_norm_vec(v, n);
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

    i64 rp = 0, np = 0, gp = 0, pf = 0;
    int ok = run_suite(&rp, &np, &gp, &pf);
    i64 parity = rp + np;
    i64 total = parity + gp;

    if (argc == 2 && str_eq(argv[1], "--json")) {
        const char *tag = "tender-item-reconciliation-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"tender-item-reconciliation", 26);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"status", 6, ok ? (const u8 *)"PASS" : (const u8 *)"FAIL", 4);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"reconcile_passed", 16, rp);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"normalize_passed", 16, np);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_TENDER_ITEM_RECONCILIATION PASS parity=" : "OM_VERIFY_TENDER_ITEM_RECONCILIATION FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, parity); (void)gs_arena_append_cstr(&g_out, "/19 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/10 total=");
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
