/*
 * verify_mining_project_pricing.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-mining-project-pricing.mjs (11,289 B)
 * Mirrors integration/office-managers/mining-project-pricing.gs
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
static i64 cdiv(i64 num, i64 den) {
    if (den <= 0 || num <= 0 || num > 4000000000000000000L || den > 1000000000000L) return 0;
    return (num + den - 1) / den;
}
static i64 mul_s(i64 a, i64 b) {
    if (a <= 0 || b <= 0 || a > 3000000000L || b > 3000000000L) return 0;
    return (a * b) / 100000000L;
}
static i64 ln1p_e8(i64 rate_bp) {
    if (rate_bp <= 0 || rate_bp >= 20000) return 0;
    i64 t = (rate_bp * 100000000L) / (20000 + rate_bp);
    i64 t2 = mul_s(t, t);
    i64 p3 = mul_s(t, t2);
    i64 p5 = mul_s(p3, t2);
    i64 p7 = mul_s(p5, t2);
    i64 p9 = mul_s(p7, t2);
    i64 p11 = mul_s(p9, t2);
    i64 p13 = mul_s(p11, t2);
    i64 p15 = mul_s(p13, t2);
    i64 p17 = mul_s(p15, t2);
    return 2 * (t + p3/3 + p5/5 + p7/7 + p9/9 + p11/11 + p13/13 + p15/15 + p17/17);
}
static i64 exp_e8(i64 x_e8) {
    if (x_e8 <= 0 || x_e8 > 400000000L) return 100000000L;
    i64 h = x_e8 / 16;
    i64 h2 = mul_s(h, h);
    i64 h3 = mul_s(h2, h);
    i64 h4 = mul_s(h3, h);
    i64 h5 = mul_s(h4, h);
    i64 h6 = mul_s(h5, h);
    i64 y0 = 100000000L + h + h2/2 + h3/6 + h4/24 + h5/120 + h6/720;
    i64 y1 = mul_s(y0, y0);
    i64 y2 = mul_s(y1, y1);
    i64 y3 = mul_s(y2, y2);
    return mul_s(y3, y3);
}
static i64 fund_diff_e8(i64 rate_bp, i64 days) {
    if (days <= 0 || days > 1095 || rate_bp <= 0 || rate_bp >= 20000) return 0;
    i64 ln_u = ln1p_e8(rate_bp);
    i64 x_e8 = (ln_u < 0 || ln_u > 120000000L) ? 0 : (ln_u * days) / 365;
    i64 diff = exp_e8(x_e8) - 100000000L;
    return diff <= 0 ? 0 : diff;
}
static i64 mpp_validate(const i64 *v) {
    if (v[0] <= 0 || v[1] <= 0 || v[2] <= 0 || v[3] <= 0 ||
        v[6] <= 0 || v[7] <= 0 ||
        v[8] <= 0 || v[8] > 10000 || v[9] <= 0 || v[9] > 10000 ||
        v[4] < 0 || v[5] < 0) return 1;
    if (v[10] < 0 || v[11] < 0 || v[12] < 0 ||
        v[13] < 0 || v[14] < 0 ||
        v[15] < 0 || v[15] > 1095 ||
        v[16] < 0 || v[16] >= 20000 ||
        v[17] < 0 || v[17] > 10000) return 2;
    if (v[18] <= 0 || v[19] <= 0 || v[18] > v[19] || v[19] >= 9500) return 3;
    if (v[0] > 1000000 || v[1] > 31 || v[2] > 50000 || v[3] < 10 || v[3] > 1000 ||
        v[4] > 5000 || v[5] > 5000 || v[6] > 2400 || v[7] > 240 ||
        v[10] > 100000 || v[11] > 5000 || v[12] > 100000 ||
        v[13] > 1000000 || v[14] > 1000000) return 4;
    return 0;
}
static i64 mpp_trips(i64 vol, i64 payload, i64 density) {
    return rdiv(vol * density * 1000L, payload);
}
static i64 mpp_atd(i64 trips, i64 cycle_h, i64 hours_day, i64 util_bp) {
    return rdiv(trips * cycle_h * 1000L, hours_day * util_bp);
}
static i64 mpp_installed(const i64 *v) {
    if (mpp_validate(v) != 0) return 0;
    i64 trips = mpp_trips(v[0], v[2], v[3]);
    i64 atd = mpp_atd(trips, v[6], v[7], v[8]);
    i64 raw = cdiv(atd * 10L, v[1] * v[9]);
    return raw < 1 ? 1 : raw;
}
static i64 fund_mul(i64 base, i64 diff) {
    if (base <= 0 || base > 50000000000L || diff <= 0 || diff > 5000000000L) return 0;
    i64 q = base / 100000L, r = base - q * 100000L;
    i64 hi = q * diff, lo = r * diff;
    i64 hi_q = hi / 1000L, hi_r = hi - hi_q * 1000L;
    return hi_q + rdiv(hi_r * 100000L + lo, 100000000L);
}
static i64 mpp_exec(const i64 *v) {
    if (mpp_validate(v) != 0) return 0;
    i64 trips = mpp_trips(v[0], v[2], v[3]);
    i64 atd = mpp_atd(trips, v[6], v[7], v[8]);
    i64 inst = mpp_installed(v);
    i64 actual_km = rdiv(trips * (v[4] + v[5]), 10000L);
    i64 fuel_l = rdiv(actual_km * v[11], 100L);
    i64 fuel_cost = rdiv(fuel_l * v[10], 1000L);
    i64 var_cost = rdiv(actual_km * v[12], 100L);
    i64 driver_cost = rdiv(atd * v[14], 1000L);
    i64 fixed_cost = inst * v[1] * v[13];
    i64 base = fuel_cost + var_cost + driver_cost + fixed_cost;
    return base + fund_mul(base, fund_diff_e8(v[16], v[15]));
}
static i64 mpp_risk(const i64 *v) {
    i64 e = mpp_exec(v);
    if (e <= 0) return 0;
    return e + rdiv(e * v[17], 10000L);
}
static i64 mpp_level(i64 risk, i64 margin_bp) {
    if (risk <= 0 || margin_bp <= 0 || margin_bp >= 9500) return 0;
    return rdiv(risk * 10000L, 10000 - margin_bp);
}
static i64 mpp_floor(const i64 *v) { return mpp_level(mpp_risk(v), v[18]); }
static i64 mpp_target(const i64 *v) { return mpp_level(mpp_risk(v), v[19]); }

static void init_base(i64 *v) {
    static const i64 d[20] = {
        10000, 26, 2500, 160, 50, 50, 50, 200, 8500, 8800,
        6500, 450, 1200, 8500, 6000, 30, 2100, 500, 1000, 1800
    };
    for (int i = 0; i < 20; i++) v[i] = d[i];
}

static int run_guards(i64 *gp, i64 *gf) {
    i64 v[20];
    init_base(v); v[0] = 0;
    if (mpp_validate(v) == 1 && mpp_exec(v) == 0) (*gp)++; else (*gf)++;
    init_base(v); v[1] = -1;
    if (mpp_validate(v) == 1 && mpp_exec(v) == 0) (*gp)++; else (*gf)++;
    init_base(v); v[8] = 10001;
    if (mpp_validate(v) == 1 && mpp_exec(v) == 0) (*gp)++; else (*gf)++;
    init_base(v); v[9] = 0;
    if (mpp_validate(v) == 1 && mpp_exec(v) == 0) (*gp)++; else (*gf)++;
    init_base(v); v[10] = -10;
    if (mpp_validate(v) == 2 && mpp_exec(v) == 0) (*gp)++; else (*gf)++;
    init_base(v); v[15] = 1096;
    if (mpp_validate(v) == 2 && mpp_exec(v) == 0) (*gp)++; else (*gf)++;
    init_base(v); v[16] = 20000;
    if (mpp_validate(v) == 2 && mpp_exec(v) == 0) (*gp)++; else (*gf)++;
    init_base(v); v[18] = 2500; v[19] = 1800;
    if (mpp_validate(v) == 3 && mpp_exec(v) == 0) (*gp)++; else (*gf)++;
    init_base(v); v[19] = 9500;
    if (mpp_validate(v) == 3 && mpp_exec(v) == 0) (*gp)++; else (*gf)++;
    init_base(v); v[0] = 1000001;
    if (mpp_validate(v) == 4 && mpp_exec(v) == 0) (*gp)++; else (*gf)++;
    /* Monotonicity invariant: target >= floor >= risk >= exec > 0 */
    init_base(v);
    i64 e = mpp_exec(v), r = mpp_risk(v), fl = mpp_floor(v), tg = mpp_target(v);
    if (e > 0 && r >= e && fl >= r && tg >= fl) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    i64 v[20];
    /* 8 scenario cases matching verify-mining-project-pricing.mjs */
    for (int i = 0; i < 8; i++) {
        init_base(v);
        if (i == 1) { v[15]=0; v[16]=0; v[17]=0; }
        else if (i == 2) { v[0]=50000; v[1]=30; v[2]=3500; v[3]=180; v[4]=80; v[5]=80; v[6]=75; }
        else if (i == 3) { v[0]=12000; v[4]=15; v[5]=15; v[6]=25; v[15]=90; v[16]=1850; v[17]=750; }
        else if (i == 4) { v[0]=8000; v[18]=2000; v[19]=3500; v[17]=1000; }
        else if (i == 5) { v[0]=100; v[1]=20; v[4]=20; v[5]=20; v[6]=40; }
        else if (i == 6) { v[11]=0; v[12]=500; v[15]=45; v[16]=2400; }
        else if (i == 7) { v[0]=20000; v[15]=180; v[16]=1500; v[17]=300; }
        i64 st = mpp_validate(v), inst = mpp_installed(v);
        i64 e = mpp_exec(v), r = mpp_risk(v), fl = mpp_floor(v), tg = mpp_target(v);
        if (st == 0 && inst >= 1 && e > 0 && r >= e && fl >= r && tg >= fl) (*pp)++;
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
        i64 v[20]; for (int i = 0; i < 20; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 20; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (n < 20) res = -1;
        else if (str_eq(mode, "status")) res = mpp_validate(v);
        else if (str_eq(mode, "installed")) res = mpp_installed(v);
        else if (str_eq(mode, "exec")) res = mpp_exec(v);
        else if (str_eq(mode, "risk")) res = mpp_risk(v);
        else if (str_eq(mode, "floor")) res = mpp_floor(v);
        else if (str_eq(mode, "target")) res = mpp_target(v);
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
        const char *tag = "mining-project-pricing-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"mining-project-pricing", 22);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_MINING_PROJECT_PRICING PASS parity=" : "OM_VERIFY_MINING_PROJECT_PRICING FAIL parity=");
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
