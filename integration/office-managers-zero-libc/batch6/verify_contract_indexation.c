/*
 * verify_contract_indexation.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-contract-indexation.mjs (13,894 B)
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

static inline int flag_bad(i64 v) { return v < 0 || v > 1; }
static i64 ci_round_div(i64 num, i64 den) {
    if (den <= 0) return 0;
    if (num >= 0) return (num + den / 2) / den;
    return -((-num + den / 2) / den);
}
static i64 ci_term(i64 c, i64 fix, i64 r) {
    if (c <= 0 || c > 1000000000L) return 0;
    i64 e = (fix == 1) ? 10000L : r;
    if (e <= 0 || e > 1000000L) return 0;
    return c * e;
}
static i64 ci_raw_factor_bp(const i64 *v) {
    i64 c0=v[11], f0=v[12], r0=v[13], c1=v[14], f1=v[15], r1=v[16], c2=v[17], f2=v[18], r2=v[19];
    if (c0 < 0 || c0 > 1000000000L || c1 < 0 || c1 > 1000000000L || c2 < 0 || c2 > 1000000000L) return 0;
    i64 tot = c0 + c1 + c2;
    if (tot <= 0) return 0;
    return ci_round_div(ci_term(c0,f0,r0) + ci_term(c1,f1,r1) + ci_term(c2,f2,r2), tot);
}
static i64 ci_applied_change_bp(i64 rf, i64 has_fl, i64 fl_bp, i64 has_cap, i64 cap_bp) {
    i64 chg = rf - 10000L;
    if (has_fl == 1 && chg < fl_bp) chg = fl_bp;
    if (has_cap == 1 && chg > cap_bp) chg = cap_bp;
    return chg;
}
static i64 ci_status_vec(const i64 *v, i64 n) {
    if (n < 20) return -1;
    i64 base=v[0], has_c=v[1], method_ok=v[2], snap_ok=v[3];
    i64 rev_days=v[4], lag_days=v[5], ccy_ok=v[6];
    i64 has_fl=v[7], fl_bp=v[8], has_cap=v[9], cap_bp=v[10];
    i64 c0=v[11], f0=v[12], r0=v[13], c1=v[14], f1=v[15], r1=v[16], c2=v[17], f2=v[18], r2=v[19];
    if (flag_bad(has_c) || flag_bad(method_ok) || flag_bad(snap_ok) || flag_bad(ccy_ok)
        || flag_bad(has_fl) || flag_bad(has_cap) || flag_bad(f0) || flag_bad(f1) || flag_bad(f2)
        || base <= 0 || base > 1000000000L || lag_days < 0
        || c0 < 0 || c0 > 1000000000L || c1 < 0 || c1 > 1000000000L || c2 < 0 || c2 > 1000000000L) return 11;
    if (has_c == 0) return 1;
    if (method_ok == 0) return 2;
    if (snap_ok == 0) return 3;
    if (rev_days <= 0) return 4;
    if (lag_days > 3660) return 5;
    if (ccy_ok == 0) return 6;
    if (has_fl == 1 && has_cap == 1 && fl_bp > cap_bp) return 7;
    if (c0 + c1 + c2 <= 0) return 8;
    if ((c0 > 0 && f0 == 0 && r0 <= 0) || (c1 > 0 && f1 == 0 && r1 <= 0) || (c2 > 0 && f2 == 0 && r2 <= 0)) return 9;
    i64 rf = ci_raw_factor_bp(v);
    i64 ac = ci_applied_change_bp(rf, has_fl, fl_bp, has_cap, cap_bp);
    if (10000L + ac <= 0) return 10;
    return 0;
}
static i64 ci_indexed_amount_vec(const i64 *v, i64 n) {
    if (ci_status_vec(v, n) != 0) return -1;
    i64 rf = ci_raw_factor_bp(v);
    i64 ac = ci_applied_change_bp(rf, v[7], v[8], v[9], v[10]);
    i64 f = 10000L + ac;
    if (v[0] <= 0 || v[0] > 1000000000L || f <= 0 || f > 1000000L) return -1;
    return ci_round_div(v[0] * f, 10000L);
}

static int run_guards(i64 *gp, i64 *gf) {
    i64 s4[4] = { 100000, 1, 1, 1 };
    i64 base[20] = { 1000000,1,1,1,90,30,1, 0,0, 0,0, 600,0,11000, 400,1,10000, 0,0,10000 };
    i64 t[20];
    if (ci_status_vec(s4, 4) == -1) (*gp)++; else (*gf)++;
    for (int i=0;i<20;i++) { t[i]=base[i]; } t[1]=0;
    if (ci_status_vec(t, 20) == 1) (*gp)++; else (*gf)++;
    for (int i=0;i<20;i++) { t[i]=base[i]; } t[2]=0;
    if (ci_status_vec(t, 20) == 2) (*gp)++; else (*gf)++;
    for (int i=0;i<20;i++) { t[i]=base[i]; } t[3]=0;
    if (ci_status_vec(t, 20) == 3) (*gp)++; else (*gf)++;
    for (int i=0;i<20;i++) { t[i]=base[i]; } t[4]=0;
    if (ci_status_vec(t, 20) == 4) (*gp)++; else (*gf)++;
    for (int i=0;i<20;i++) { t[i]=base[i]; } t[5]=3661;
    if (ci_status_vec(t, 20) == 5) (*gp)++; else (*gf)++;
    for (int i=0;i<20;i++) { t[i]=base[i]; } t[6]=0;
    if (ci_status_vec(t, 20) == 6) (*gp)++; else (*gf)++;
    for (int i=0;i<20;i++) { t[i]=base[i]; } t[7]=1; t[8]=1000; t[9]=1; t[10]=500;
    if (ci_status_vec(t, 20) == 7) (*gp)++; else (*gf)++;
    for (int i=0;i<20;i++) { t[i]=base[i]; } t[11]=0; t[14]=0; t[17]=0;
    if (ci_status_vec(t, 20) == 8) (*gp)++; else (*gf)++;
    for (int i=0;i<20;i++) { t[i]=base[i]; } t[13]=0;
    if (ci_status_vec(t, 20) == 9) (*gp)++; else (*gf)++;
    for (int i=0;i<20;i++) { t[i]=base[i]; } t[9]=1; t[10]=-10000;
    if (ci_status_vec(t, 20) == 10) (*gp)++; else (*gf)++;
    for (int i=0;i<20;i++) { t[i]=base[i]; } t[0]=0;
    if (ci_status_vec(t, 20) == 11) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *cp, i64 *gp, i64 *pf) {
    struct { i64 v[20]; i64 erf; i64 eac; i64 eamt; } cases[] = {
        { { 1000000,1,1,1,90,30,1, 0,0, 0,0, 600,0,11000, 400,1,15000, 0,0,10000 }, 10600, 600, 1060000 },
        { { 1000000,1,1,1,90,30,1, 1,500, 1,1500, 500,0,10000, 500,0,10000, 0,0,10000 }, 10000, 500, 1050000 },
        { { 1000000,1,1,1,90,30,1, 1,-500, 1,800, 1000,0,12000, 0,0,10000, 0,0,10000 }, 12000, 800, 1080000 },
        { { 2000000,1,1,1,30,0,1, 0,0, 0,0, 100,0,10500, 200,0,11000, 100,0,12000 }, 11125, 1125, 2225000 },
        { { 500000,1,1,1,180,15,1, 1,-300, 1,1000, 1000,0,9000, 0,0,10000, 0,0,10000 }, 9000, -300, 485000 },
    };
    for (u64 i = 0; i < sizeof(cases)/sizeof(cases[0]); i++) {
        i64 st = ci_status_vec(cases[i].v, 20);
        i64 rf = ci_raw_factor_bp(cases[i].v);
        i64 ac = ci_applied_change_bp(rf, cases[i].v[7], cases[i].v[8], cases[i].v[9], cases[i].v[10]);
        i64 amt = ci_indexed_amount_vec(cases[i].v, 20);
        if (st == 0 && rf == cases[i].erf && ac == cases[i].eac && amt == cases[i].eamt) (*cp)++; else (*pf)++;
    }
    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[20]; for (int i=0;i<20;i++) { v[i]=0; }
        i64 n = argc - 3;
        for (i64 i=0; i<n && i<20; i++) {
            if (!parse_i64(argv[3+i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "status")) res = ci_status_vec(v, n);
        else if (str_eq(mode, "factor") && n >= 20) res = ci_raw_factor_bp(v);
        else if (str_eq(mode, "amount")) res = ci_indexed_amount_vec(v, n);
        else if (str_eq(mode, "change") && n >= 20) {
            if (ci_status_vec(v, n) != 0) res = -1;
            else res = ci_applied_change_bp(ci_raw_factor_bp(v), v[7], v[8], v[9], v[10]);
        } else { write_cstr(2, "ERR_EVAL_MODE\n"); return 2; }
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
    i64 cp = 0, gp = 0, pf = 0;
    int ok = run_suite(&cp, &gp, &pf);
    i64 total = cp + gp;
    if (argc == 2 && str_eq(argv[1], "--json")) {
        const char *tag = "contract-indexation-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"contract-indexation", 19);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"status", 6, ok ? (const u8 *)"PASS" : (const u8 *)"FAIL", 4);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"cases_passed", 12, cp);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_CONTRACT_INDEXATION PASS cases=" : "OM_VERIFY_CONTRACT_INDEXATION FAIL cases=");
    (void)gs_arena_append_i64_dec(&g_out, cp); (void)gs_arena_append_cstr(&g_out, "/5 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/12 total=");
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
