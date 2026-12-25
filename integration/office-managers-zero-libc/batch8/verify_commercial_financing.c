/*
 * verify_commercial_financing.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-commercial-financing.mjs (12,641 B)
 * Mirrors integration/office-managers/commercial-financing.gs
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

static i64 cf_round_div(i64 num, i64 den) {
    if (den <= 0 || num < 0) return 0;
    return (num + (den / 2)) / den;
}
static i64 cf_mul_s(i64 a, i64 b) {
    if (a <= 0 || b <= 0 || a > 3000000000L || b > 3000000000L) return 0;
    return cf_round_div(a * b, 100000000L);
}
static i64 cf_mul_e9(i64 a, i64 b) {
    if (a <= 0 || b <= 0 || a > 3000000000L || b > 3000000000L) return 0;
    return cf_round_div(a * b, 1000000000L);
}
static i64 cf_ln1p_e9(i64 rate_bp) {
    if (rate_bp <= 0 || rate_bp >= 20000L) return 0;
    i64 t = cf_round_div(rate_bp * 1000000000L, 20000L + rate_bp);
    i64 t2 = cf_mul_e9(t, t);
    i64 p3 = cf_mul_e9(t, t2);
    i64 p5 = cf_mul_e9(p3, t2);
    i64 p7 = cf_mul_e9(p5, t2);
    i64 p9 = cf_mul_e9(p7, t2);
    i64 p11 = cf_mul_e9(p9, t2);
    i64 p13 = cf_mul_e9(p11, t2);
    i64 p15 = cf_mul_e9(p13, t2);
    i64 p17 = cf_mul_e9(p15, t2);
    i64 p19 = cf_mul_e9(p17, t2);
    i64 p21 = cf_mul_e9(p19, t2);
    return 2L * (t
        + cf_round_div(p3, 3)
        + cf_round_div(p5, 5)
        + cf_round_div(p7, 7)
        + cf_round_div(p9, 9)
        + cf_round_div(p11, 11)
        + cf_round_div(p13, 13)
        + cf_round_div(p15, 15)
        + cf_round_div(p17, 17)
        + cf_round_div(p19, 19)
        + cf_round_div(p21, 21));
}
static i64 cf_exp_e8(i64 x_e8) {
    if (x_e8 <= 0 || x_e8 > 400000000L) return 100000000L;
    i64 h = cf_round_div(x_e8, 16);
    i64 h2 = cf_mul_s(h, h);
    i64 h3 = cf_mul_s(h2, h);
    i64 h4 = cf_mul_s(h3, h);
    i64 h5 = cf_mul_s(h4, h);
    i64 h6 = cf_mul_s(h5, h);
    i64 y0 = 100000000L + h + cf_round_div(h2, 2) + cf_round_div(h3, 6)
           + cf_round_div(h4, 24) + cf_round_div(h5, 120) + cf_round_div(h6, 720);
    i64 y1 = cf_mul_s(y0, y0);
    i64 y2 = cf_mul_s(y1, y1);
    i64 y3 = cf_mul_s(y2, y2);
    return cf_mul_s(y3, y3);
}
static i64 cf_exp_e9_small(i64 x_e9) {
    if (x_e9 <= 0 || x_e9 > 1200000000L) return 1000000000L;
    i64 h = cf_round_div(x_e9, 32);
    i64 h2 = cf_mul_e9(h, h);
    i64 h3 = cf_mul_e9(h2, h);
    i64 h4 = cf_mul_e9(h3, h);
    i64 h5 = cf_mul_e9(h4, h);
    i64 h6 = cf_mul_e9(h5, h);
    i64 y0 = 1000000000L + h + cf_round_div(h2, 2) + cf_round_div(h3, 6)
           + cf_round_div(h4, 24) + cf_round_div(h5, 120) + cf_round_div(h6, 720);
    i64 y1 = cf_mul_e9(y0, y0);
    i64 y2 = cf_mul_e9(y1, y1);
    i64 y3 = cf_mul_e9(y2, y2);
    i64 y4 = cf_mul_e9(y3, y3);
    return cf_mul_e9(y4, y4);
}
static i64 cf_factor_ppm_core(i64 rate_bp, i64 days) {
    if (days <= 0 || days > 1095L || rate_bp <= 0 || rate_bp >= 20000L) return 0;
    i64 ln_u = cf_ln1p_e9(rate_bp);
    i64 x_e9 = (ln_u < 0 || ln_u > 1200000000L) ? 0 : cf_round_div(ln_u * days, 365);
    if (x_e9 <= 1200000000L) {
        i64 diff9 = cf_exp_e9_small(x_e9) - 1000000000L;
        return (diff9 <= 0) ? 0 : cf_round_div(diff9, 1000);
    }
    i64 diff8 = cf_exp_e8(cf_round_div(x_e9, 10)) - 100000000L;
    return (diff8 <= 0) ? 0 : cf_round_div(diff8, 100);
}
static i64 cf_cost_core(i64 cost, i64 rate_bp, i64 days) {
    if (cost <= 0 || cost > 1000000000L || days <= 0 || days > 1095L || rate_bp <= 0 || rate_bp >= 20000L) return 0;
    i64 ln_u = cf_ln1p_e9(rate_bp);
    i64 x_e9 = (ln_u < 0 || ln_u > 1200000000L) ? 0 : cf_round_div(ln_u * days, 365);
    if (x_e9 <= 1200000000L) {
        i64 diff9 = cf_exp_e9_small(x_e9) - 1000000000L;
        return (diff9 <= 0 || diff9 > 5000000000L) ? 0 : cf_round_div(cost * diff9, 1000000000L);
    }
    i64 diff8 = cf_exp_e8(cf_round_div(x_e9, 10)) - 100000000L;
    return (diff8 <= 0 || diff8 > 5000000000L) ? 0 : cf_round_div(cost * diff8, 100000000L);
}
static int cf_flag_bad(i64 v) { return (v < 0 || v > 1) ? 1 : 0; }
static i64 cf_status_arr(const i64 *v, i64 n) {
    if (n < 16) return -1;
    i64 cost = v[0], days = v[1], has_snap = v[2], schema_ok = v[3];
    i64 rate_bp = v[4], ccy_ok = v[5], basis_ok = v[6], has_src = v[7];
    i64 auth_firm = v[8], obs_valid = v[9], obs_future = v[10], vu_present = v[11];
    i64 vu_nonpos = v[12], expired = v[13], fp_ok = v[14], req_firm = v[15];
    if (cost < 0 || cost > 1000000000L || days < 0 || days > 1095L ||
        cf_flag_bad(has_snap) || cf_flag_bad(schema_ok) || cf_flag_bad(ccy_ok) ||
        cf_flag_bad(basis_ok) || cf_flag_bad(has_src) || cf_flag_bad(auth_firm) ||
        cf_flag_bad(obs_valid) || cf_flag_bad(obs_future) || cf_flag_bad(vu_present) ||
        cf_flag_bad(vu_nonpos) || cf_flag_bad(expired) || cf_flag_bad(fp_ok) ||
        cf_flag_bad(req_firm)) return 10;
    if (days == 0) return 0;
    if (has_snap == 0) return 2;
    if (schema_ok == 0) return 3;
    if (rate_bp < 0 || rate_bp >= 20000L) return 4;
    if (ccy_ok == 0) return 5;
    if (basis_ok == 0) return 6;
    if (has_src == 0) return 7;
    if (obs_valid == 0) return 8;
    if (fp_ok == 0) return 9;
    if (obs_future == 1 || vu_present == 0 || vu_nonpos == 1 || expired == 1 || auth_firm == 0) return 1;
    return 0;
}
static i64 cf_factor_arr(const i64 *v, i64 n) {
    if (n < 16) return -1;
    i64 st = cf_status_arr(v, n);
    return (st > 1) ? -1 : cf_factor_ppm_core(v[4], v[1]);
}
static i64 cf_cost_arr(const i64 *v, i64 n) {
    if (n < 16) return -1;
    i64 st = cf_status_arr(v, n);
    return (st > 1) ? -1 : cf_cost_core(v[0], v[4], v[1]);
}
static i64 cf_total_arr(const i64 *v, i64 n) {
    if (n < 16) return -1;
    i64 st = cf_status_arr(v, n);
    return (st > 1) ? -1 : v[0] + cf_cost_core(v[0], v[4], v[1]);
}

static void init_ok(i64 *v, i64 cost, i64 days, i64 rate_bp) {
    v[0] = cost; v[1] = days; v[2] = 1; v[3] = 1;
    v[4] = rate_bp; v[5] = 1; v[6] = 1; v[7] = 1;
    v[8] = 1; v[9] = 1; v[10] = 0; v[11] = 1;
    v[12] = 0; v[13] = 0; v[14] = 1; v[15] = 1;
}

static int run_guards(i64 *gp, i64 *gf) {
    i64 v[16];
    init_ok(v, 1000000L, 90, 2100);
    if (cf_status_arr(v, 15) == -1) (*gp)++; else (*gf)++;
    v[2] = 0; if (cf_status_arr(v, 16) == 2 && cf_factor_arr(v, 16) == -1) (*gp)++; else (*gf)++;
    init_ok(v, 1000000L, 90, 2100); v[3] = 0;
    if (cf_status_arr(v, 16) == 3) (*gp)++; else (*gf)++;
    init_ok(v, 1000000L, 90, 20000);
    if (cf_status_arr(v, 16) == 4) (*gp)++; else (*gf)++;
    init_ok(v, 1000000L, 90, -1);
    if (cf_status_arr(v, 16) == 4) (*gp)++; else (*gf)++;
    init_ok(v, 1000000L, 90, 2100); v[5] = 0;
    if (cf_status_arr(v, 16) == 5) (*gp)++; else (*gf)++;
    init_ok(v, 1000000L, 90, 2100); v[6] = 0;
    if (cf_status_arr(v, 16) == 6) (*gp)++; else (*gf)++;
    init_ok(v, 1000000L, 90, 2100); v[7] = 0;
    if (cf_status_arr(v, 16) == 7) (*gp)++; else (*gf)++;
    init_ok(v, 1000000L, 90, 2100); v[9] = 0;
    if (cf_status_arr(v, 16) == 8) (*gp)++; else (*gf)++;
    init_ok(v, 1000000L, 90, 2100); v[14] = 0;
    if (cf_status_arr(v, 16) == 9) (*gp)++; else (*gf)++;
    init_ok(v, 1000000L, 1096, 2100);
    if (cf_status_arr(v, 16) == 10 && cf_cost_arr(v, 16) == -1) (*gp)++; else (*gf)++;
    init_ok(v, -1, 90, 2100);
    if (cf_status_arr(v, 16) == 10 && cf_total_arr(v, 16) == -1) (*gp)++; else (*gf)++;
    init_ok(v, 1000000L, 90, 2100); v[8] = 2;
    if (cf_status_arr(v, 16) == 10) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    i64 v[16];
    /* days == 0 always OK and zero cost */
    init_ok(v, 500000L, 0, 2100);
    if (cf_status_arr(v, 16) == 0 && cf_factor_arr(v, 16) == 0 && cf_cost_arr(v, 16) == 0 && cf_total_arr(v, 16) == 500000L) (*pp)++; else (*pf)++;
    /* 1-year at 20% => factor == 200000 ppm (exact to +-2 ppm) */
    init_ok(v, 1000000L, 365, 2000);
    i64 f20 = cf_factor_arr(v, 16);
    i64 c20 = cf_cost_arr(v, 16);
    if (cf_status_arr(v, 16) == 0 && f20 >= 199998L && f20 <= 200002L && c20 >= 199998L && c20 <= 200002L && cf_total_arr(v, 16) == 1000000L + c20) (*pp)++; else (*pf)++;
    /* 1-year at 0% => factor == 0 */
    init_ok(v, 1000000L, 365, 0);
    if (cf_status_arr(v, 16) == 0 && cf_factor_arr(v, 16) == 0 && cf_cost_arr(v, 16) == 0) (*pp)++; else (*pf)++;
    /* 90 days at 21% => positive cost < 1-year cost */
    init_ok(v, 1000000L, 90, 2100);
    i64 f90 = cf_factor_arr(v, 16);
    if (cf_status_arr(v, 16) == 0 && f90 > 45000L && f90 < 52000L) (*pp)++; else (*pf)++;
    /* 730 days at 10% => 210000 ppm (+-5 ppm) */
    init_ok(v, 1000000L, 730, 1000);
    i64 f730 = cf_factor_arr(v, 16);
    if (cf_status_arr(v, 16) == 0 && f730 >= 209995L && f730 <= 210005L) (*pp)++; else (*pf)++;
    /* 1095 days (3 yrs) at 10% => 331000 ppm (+-10 ppm) */
    init_ok(v, 1000000L, 1095, 1000);
    i64 f1095 = cf_factor_arr(v, 16);
    if (cf_status_arr(v, 16) == 0 && f1095 >= 330990L && f1095 <= 331010L) (*pp)++; else (*pf)++;
    /* Snapshot warning states => status 1, still computes cost */
    init_ok(v, 1000000L, 30, 1800); v[10] = 1;
    if (cf_status_arr(v, 16) == 1 && cf_factor_arr(v, 16) > 0) (*pp)++; else (*pf)++;
    init_ok(v, 1000000L, 30, 1800); v[11] = 0;
    if (cf_status_arr(v, 16) == 1) (*pp)++; else (*pf)++;
    init_ok(v, 1000000L, 30, 1800); v[12] = 1;
    if (cf_status_arr(v, 16) == 1) (*pp)++; else (*pf)++;
    init_ok(v, 1000000L, 30, 1800); v[13] = 1;
    if (cf_status_arr(v, 16) == 1) (*pp)++; else (*pf)++;
    init_ok(v, 1000000L, 30, 1800); v[8] = 0;
    if (cf_status_arr(v, 16) == 1) (*pp)++; else (*pf)++;
    /* Monotonicity in days */
    i64 f30 = cf_factor_ppm_core(2100, 30);
    i64 f180 = cf_factor_ppm_core(2100, 180);
    i64 f365 = cf_factor_ppm_core(2100, 365);
    if (f30 > 0 && f30 < f90 && f90 < f180 && f180 < f365) (*pp)++; else (*pf)++;
    /* Monotonicity in rate */
    if (cf_factor_ppm_core(500, 180) < cf_factor_ppm_core(1500, 180) &&
        cf_factor_ppm_core(1500, 180) < cf_factor_ppm_core(3000, 180)) (*pp)++; else (*pf)++;
    /* Total = cost + financing_cost */
    init_ok(v, 2500000L, 120, 1600);
    if (cf_total_arr(v, 16) == 2500000L + cf_cost_arr(v, 16)) (*pp)++; else (*pf)++;

    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[16]; for (int i = 0; i < 16; i++) { v[i] = 0; }
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 16; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "status")) res = cf_status_arr(v, n);
        else if (str_eq(mode, "factor")) res = cf_factor_arr(v, n);
        else if (str_eq(mode, "cost")) res = cf_cost_arr(v, n);
        else if (str_eq(mode, "total")) res = cf_total_arr(v, n);
        else if (str_eq(mode, "ln1p") && n >= 1) res = cf_ln1p_e9(v[0]);
        else if (str_eq(mode, "exp_e9") && n >= 1) res = cf_exp_e9_small(v[0]);
        else if (str_eq(mode, "exp_e8") && n >= 1) res = cf_exp_e8(v[0]);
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
        const char *tag = "commercial-financing-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"commercial-financing", 20);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_COMMERCIAL_FINANCING PASS parity=" : "OM_VERIFY_COMMERCIAL_FINANCING FAIL parity=");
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
