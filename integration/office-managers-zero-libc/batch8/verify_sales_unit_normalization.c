/*
 * verify_sales_unit_normalization.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-sales-unit-normalization.mjs (12,152 B)
 * Mirrors integration/office-managers/sales-unit-normalization.gs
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

static i64 un_status_arr(const i64 *v, i64 n) {
    if (n < 10) return -1;
    i64 dist_unit = v[0], has_norm = v[1], from_unit = v[2], to_unit = v[3];
    i64 method = v[4], has_source_ref = v[5], mult_x100 = v[6], mult_finite = v[7];
    i64 p50 = v[8], p90 = v[9];
    if (dist_unit < 0 || dist_unit > 6 || has_norm < 0 || has_norm > 1 ||
        from_unit < 0 || from_unit > 6 || to_unit < 0 || to_unit > 6 ||
        method < 0 || method > 1 || has_source_ref < 0 || has_source_ref > 1 ||
        mult_finite < 0 || mult_finite > 1 || p50 < -1 || p90 < -1) return 9;
    if (dist_unit == 1) return (has_norm == 0) ? 1 : 2;
    if (has_norm == 0) return 3;
    if (from_unit != dist_unit) return 4;
    if (to_unit != 1) return 5;
    if (method != 1) return 6;
    if (has_source_ref != 1) return 7;
    if (mult_finite != 1 || mult_x100 <= 0) return 8;
    return 0;
}
static i64 un_scale_x100(i64 val_x100, i64 mult_x100) {
    if (val_x100 < 0 || mult_x100 <= 0) return -1;
    return (val_x100 * mult_x100 + 50L) / 100L;
}
static i64 un_p50_arr(const i64 *v, i64 n) {
    if (n < 10) return -1;
    i64 st = un_status_arr(v, n);
    if (st >= 2) return -1;
    if (v[8] == -1) return -2;
    return (st == 1) ? v[8] : un_scale_x100(v[8], v[6]);
}
static i64 un_p90_arr(const i64 *v, i64 n) {
    if (n < 10) return -1;
    i64 st = un_status_arr(v, n);
    if (st >= 2) return -1;
    if (v[9] == -1) return -2;
    return (st == 1) ? v[9] : un_scale_x100(v[9], v[6]);
}
static i64 un_spread_arr(const i64 *v, i64 n) {
    if (n < 10) return -1;
    i64 st = un_status_arr(v, n);
    if (st >= 2) return -1;
    if (v[8] == -1 || v[9] == -1) return -2;
    i64 sp50 = (st == 1) ? v[8] : un_scale_x100(v[8], v[6]);
    i64 sp90 = (st == 1) ? v[9] : un_scale_x100(v[9], v[6]);
    return (sp90 < sp50) ? -1 : (sp90 - sp50);
}

static int run_guards(i64 *gp, i64 *gf) {
    i64 s_short[9] = {1,0,0,0,0,0,0,0,0};
    if (un_status_arr(s_short, 9) == -1 && un_p50_arr(s_short, 9) == -1) (*gp)++; else (*gf)++;
    i64 u_unnec[10] = {1,1,1,1,1,1,100,1,1000,1500};
    if (un_status_arr(u_unnec, 10) == 2 && un_p50_arr(u_unnec, 10) == -1) (*gp)++; else (*gf)++;
    i64 u_miss[10] = {3,0,0,0,0,0,0,1,1000,1500};
    if (un_status_arr(u_miss, 10) == 3) (*gp)++; else (*gf)++;
    i64 u_from[10] = {3,1,2,1,1,1,200,1,1000,1500};
    if (un_status_arr(u_from, 10) == 4) (*gp)++; else (*gf)++;
    i64 u_to[10] = {3,1,3,2,1,1,200,1,1000,1500};
    if (un_status_arr(u_to, 10) == 5) (*gp)++; else (*gf)++;
    i64 u_meth[10] = {3,1,3,1,0,1,200,1,1000,1500};
    if (un_status_arr(u_meth, 10) == 6) (*gp)++; else (*gf)++;
    i64 u_src[10] = {3,1,3,1,1,0,200,1,1000,1500};
    if (un_status_arr(u_src, 10) == 7) (*gp)++; else (*gf)++;
    i64 u_nonfin[10] = {3,1,3,1,1,1,200,0,1000,1500};
    if (un_status_arr(u_nonfin, 10) == 8) (*gp)++; else (*gf)++;
    i64 u_nonpos[10] = {3,1,3,1,1,1,0,1,1000,1500};
    if (un_status_arr(u_nonpos, 10) == 8) (*gp)++; else (*gf)++;
    i64 u_dom[10] = {7,0,0,0,0,0,100,1,1000,1500};
    if (un_status_arr(u_dom, 10) == 9 && un_spread_arr(u_dom, 10) == -1) (*gp)++; else (*gf)++;
    i64 u_inv_sp[10] = {1,0,0,0,0,0,100,1,2000,1500};
    if (un_spread_arr(u_inv_sp, 10) == -1) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    /* passthrough PER_SHIPMENT */
    i64 p1[10] = {1,0,0,0,0,0,0,1,50000,75000};
    if (un_status_arr(p1, 10) == 1 && un_p50_arr(p1, 10) == 50000 && un_p90_arr(p1, 10) == 75000 && un_spread_arr(p1, 10) == 25000) (*pp)++; else (*pf)++;
    /* normalized PER_PALLET * 10.00 */
    i64 p2[10] = {3,1,3,1,1,1,1000,1,12000,18000};
    if (un_status_arr(p2, 10) == 0 && un_p50_arr(p2, 10) == 120000 && un_p90_arr(p2, 10) == 180000 && un_spread_arr(p2, 10) == 60000) (*pp)++; else (*pf)++;
    /* rounding half-up: 1005 * 250 / 100 = 2512.5 -> 2513 */
    i64 p3[10] = {2,1,2,1,1,1,250,1,1005,2000};
    if (un_status_arr(p3, 10) == 0 && un_p50_arr(p3, 10) == 2513 && un_p90_arr(p3, 10) == 5000 && un_spread_arr(p3, 10) == 2487) (*pp)++; else (*pf)++;
    /* missing p50 (-1) returns -2 */
    i64 p4[10] = {4,1,4,1,1,1,100,1,-1,5000};
    if (un_status_arr(p4, 10) == 0 && un_p50_arr(p4, 10) == -2 && un_p90_arr(p4, 10) == 5000 && un_spread_arr(p4, 10) == -2) (*pp)++; else (*pf)++;
    /* missing p90 (-1) returns -2 */
    i64 p5[10] = {5,1,5,1,1,1,300,1,4000,-1};
    if (un_status_arr(p5, 10) == 0 && un_p50_arr(p5, 10) == 12000 && un_p90_arr(p5, 10) == -2 && un_spread_arr(p5, 10) == -2) (*pp)++; else (*pf)++;
    /* PER_KM normalized */
    i64 p6[10] = {6,1,6,1,1,1,1500,1,6000,8000};
    if (un_status_arr(p6, 10) == 0 && un_p50_arr(p6, 10) == 90000 && un_p90_arr(p6, 10) == 120000 && un_spread_arr(p6, 10) == 30000) (*pp)++; else (*pf)++;
    /* fractional multiplier 1.25 */
    i64 p7[10] = {4,1,4,1,1,1,125,1,800,1600};
    if (un_status_arr(p7, 10) == 0 && un_p50_arr(p7, 10) == 1000 && un_p90_arr(p7, 10) == 2000 && un_spread_arr(p7, 10) == 1000) (*pp)++; else (*pf)++;
    /* zero spread */
    i64 p8[10] = {1,0,0,0,0,0,100,1,9000,9000};
    if (un_status_arr(p8, 10) == 1 && un_spread_arr(p8, 10) == 0) (*pp)++; else (*pf)++;

    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[10]; for (int i = 0; i < 10; i++) { v[i] = 0; }
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 10; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "status")) res = un_status_arr(v, n);
        else if (str_eq(mode, "p50")) res = un_p50_arr(v, n);
        else if (str_eq(mode, "p90")) res = un_p90_arr(v, n);
        else if (str_eq(mode, "spread")) res = un_spread_arr(v, n);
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
        const char *tag = "sales-unit-normalization-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"sales-unit-normalization", 24);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_SALES_UNIT_NORMALIZATION PASS parity=" : "OM_VERIFY_SALES_UNIT_NORMALIZATION FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/8 guards=");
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
