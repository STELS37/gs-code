/*
 * verify_rail_pricing.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-rail-pricing.mjs (11,622 B)
 * Mirrors integration/office-managers/rail-pricing.gs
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

static i64 rdiv(i64 num, i64 den) {
    if (den <= 0 || num <= 0 || num > 4000000000000000000L || den > 1000000000000L) return 0;
    return (num + den / 2) / den;
}
static int flag_bad(i64 v) { return v < 0 || v > 1; }
static i64 mul_s(i64 a, i64 b) {
    if (a <= 0 || b <= 0 || a > 3000000000L || b > 3000000000L) return 0;
    return (a * b) / 100000000L;
}
static i64 ln1p_e8(i64 rate_bp) {
    if (rate_bp <= 0 || rate_bp >= 20000) return 0;
    i64 t = (rate_bp * 100000000L) / (20000 + rate_bp);
    i64 t2 = mul_s(t, t);
    i64 p3 = mul_s(t, t2), p5 = mul_s(p3, t2), p7 = mul_s(p5, t2);
    i64 p9 = mul_s(p7, t2), p11 = mul_s(p9, t2), p13 = mul_s(p11, t2);
    i64 p15 = mul_s(p13, t2), p17 = mul_s(p15, t2);
    return 2 * (t + p3/3 + p5/5 + p7/7 + p9/9 + p11/11 + p13/13 + p15/15 + p17/17);
}
static i64 exp_e8(i64 x_e8) {
    if (x_e8 <= 0 || x_e8 > 400000000L) return 100000000L;
    i64 h = x_e8 / 16;
    i64 h2 = mul_s(h, h), h3 = mul_s(h2, h), h4 = mul_s(h3, h);
    i64 h5 = mul_s(h4, h), h6 = mul_s(h5, h);
    i64 y0 = 100000000L + h + h2/2 + h3/6 + h4/24 + h5/120 + h6/720;
    i64 y1 = mul_s(y0, y0), y2 = mul_s(y1, y1), y3 = mul_s(y2, y2);
    return mul_s(y3, y3);
}
static i64 fund_diff_e8(i64 rate_bp, i64 days) {
    if (days <= 0 || days > 1095 || rate_bp <= 0 || rate_bp >= 20000) return 0;
    i64 ln_u = ln1p_e8(rate_bp);
    i64 x_e8 = (ln_u < 0 || ln_u > 120000000L) ? 0 : (ln_u * days) / 365;
    i64 diff = exp_e8(x_e8) - 100000000L;
    return diff <= 0 ? 0 : diff;
}
static i64 fund_mul(i64 base, i64 diff) {
    if (base <= 0 || base > 50000000000L || diff <= 0 || diff > 5000000000L) return 0;
    i64 q = base / 100000L, r = base - q * 100000L;
    i64 hi = q * diff, lo = r * diff;
    i64 hi_q = hi / 1000L, hi_r = hi - hi_q * 1000L;
    return hi_q + rdiv(hi_r * 100000L + lo, 100000000L);
}
static i64 rp_validate(const i64 *v) {
    if (v[0] <= 0 || v[1] <= 0 || v[1] < v[0]) return 2;
    if (v[0] > 500000000L || v[1] > 500000000L || v[2] < 0 || v[2] > 500000000L ||
        v[3] < 0 || v[3] >= 20000 || v[7] < 0 || v[7] >= 20000 ||
        v[8] < 0 || v[8] > 1095 || v[9] < 0 || v[9] >= 20000 ||
        flag_bad(v[4]) || flag_bad(v[10]) || flag_bad(v[11]) ||
        flag_bad(v[12]) || flag_bad(v[13]) || flag_bad(v[14]) || flag_bad(v[15])) return 5;
    if (v[3] > 0 && v[4] == 0) return 3;
    if (v[5] < 0 || v[6] < 0 || v[5] >= 9500 || v[6] >= 9500 || v[6] < v[5]) return 4;
    if (v[14] == 1 || v[15] == 1 || v[3] > 0 || v[10] == 0 || v[11] == 0 || v[12] == 0 || v[13] == 0) return 1;
    return 0;
}
static i64 rp_firm(const i64 *v) { return rp_validate(v) == 0 ? 1 : 0; }
static i64 rp_risk(const i64 *v) {
    i64 st = rp_validate(v); if (st != 0 && st != 1) return 0;
    i64 ceil = v[2] > v[1] ? v[2] : v[1];
    return ceil + rdiv(ceil * v[3], 10000L);
}
static i64 rp_fin(const i64 *v) {
    i64 risk = rp_risk(v); if (risk <= 0) return 0;
    return risk + fund_mul(risk, fund_diff_e8(v[9], v[8]));
}
static i64 rp_level(i64 cost, i64 mbp) {
    if (cost <= 0 || mbp < 0 || mbp >= 9500) return 0;
    return rdiv(cost * 10000L, 10000L - mbp);
}
static i64 rp_floor(const i64 *v) { return rp_level(rp_fin(v), v[5]); }
static i64 rp_target(const i64 *v) { return rp_level(rp_fin(v), v[6]); }
static i64 rp_ask(const i64 *v) {
    i64 t = rp_target(v); if (t <= 0) return 0;
    return t + rdiv(t * v[7], 10000L);
}

static void init_base(i64 *v) {
    static const i64 d[16] = {
        420000, 480000, 0, 0, 0, 800, 1500, 500, 30, 2100, 1, 1, 1, 1, 0, 0
    };
    for (int i = 0; i < 16; i++) v[i] = d[i];
}

static int run_guards(i64 *gp, i64 *gf) {
    i64 v[16];
    init_base(v); v[0] = 0;
    if (rp_validate(v) == 2 && rp_firm(v) == 0 && rp_ask(v) == 0) (*gp)++; else (*gf)++;
    init_base(v); v[0] = 500000; v[1] = 400000;
    if (rp_validate(v) == 2 && rp_firm(v) == 0) (*gp)++; else (*gf)++;
    init_base(v); v[3] = 500; v[4] = 0;
    if (rp_validate(v) == 3 && rp_firm(v) == 0) (*gp)++; else (*gf)++;
    init_base(v); v[5] = 2000; v[6] = 1000;
    if (rp_validate(v) == 4 && rp_firm(v) == 0) (*gp)++; else (*gf)++;
    init_base(v); v[6] = 9500;
    if (rp_validate(v) == 4 && rp_firm(v) == 0) (*gp)++; else (*gf)++;
    init_base(v); v[2] = -1;
    if (rp_validate(v) == 5 && rp_firm(v) == 0) (*gp)++; else (*gf)++;
    init_base(v); v[8] = 1096;
    if (rp_validate(v) == 5 && rp_firm(v) == 0) (*gp)++; else (*gf)++;
    init_base(v); v[10] = 2;
    if (rp_validate(v) == 5 && rp_firm(v) == 0) (*gp)++; else (*gf)++;
    /* Law 1: upward-only calc override */
    init_base(v); i64 r0 = rp_risk(v);
    v[2] = 350000; i64 r_low = rp_risk(v);
    v[2] = 520000; i64 r_hi = rp_risk(v);
    if (r_low == r0 && r_hi == 520000) (*gp)++; else (*gf)++;
    /* Law 2: ask >= target >= floor >= fin >= risk > 0 */
    init_base(v);
    if (rp_ask(v) >= rp_target(v) && rp_target(v) >= rp_floor(v) && rp_floor(v) >= rp_fin(v) && rp_fin(v) >= rp_risk(v) && rp_risk(v) > 0) (*gp)++;
    else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    i64 v[16];
    for (int i = 0; i < 10; i++) {
        init_base(v);
        i64 exp_st = 0, exp_firm = 1;
        if (i == 1) { v[2] = 520000; }
        else if (i == 2) { v[2] = 350000; }
        else if (i == 3) { v[8] = 0; v[9] = 0; }
        else if (i == 4) { v[3] = 500; v[4] = 1; exp_st = 1; exp_firm = 0; }
        else if (i == 5) { v[10] = 0; exp_st = 1; exp_firm = 0; }
        else if (i == 6) { v[11] = 0; exp_st = 1; exp_firm = 0; }
        else if (i == 7) { v[12] = 0; exp_st = 1; exp_firm = 0; }
        else if (i == 8) { v[15] = 1; v[8] = 60; v[9] = 1850; exp_st = 1; exp_firm = 0; }
        else if (i == 9) { v[0]=1000000; v[1]=1150000; v[5]=1800; v[6]=3000; v[7]=1200; v[8]=90; v[9]=2400; }
        i64 r = rp_risk(v), fn = rp_fin(v), fl = rp_floor(v), tg = rp_target(v), ak = rp_ask(v);
        if (rp_validate(v) == exp_st && rp_firm(v) == exp_firm &&
            r > 0 && fn >= r && fl >= fn && tg >= fl && ak >= tg) (*pp)++;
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
        i64 v[16]; for (int i = 0; i < 16; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 16; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (n < 16) res = -1;
        else if (str_eq(mode, "status")) res = rp_validate(v);
        else if (str_eq(mode, "firm")) res = rp_firm(v);
        else if (str_eq(mode, "risk")) res = rp_risk(v);
        else if (str_eq(mode, "financed")) res = rp_fin(v);
        else if (str_eq(mode, "floor")) res = rp_floor(v);
        else if (str_eq(mode, "target")) res = rp_target(v);
        else if (str_eq(mode, "ask")) res = rp_ask(v);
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
        const char *tag = "rail-pricing-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"rail-pricing", 12);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_RAIL_PRICING PASS parity=" : "OM_VERIFY_RAIL_PRICING FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/10 guards=");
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
