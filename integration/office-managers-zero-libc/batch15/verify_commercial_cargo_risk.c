/*
 * verify_commercial_cargo_risk.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-commercial-cargo-risk.mjs (11,705 B)
 * Mirrors integration/office-managers/commercial-cargo-risk.gs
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

static i64 cr_mult_x100(i64 c) {
    static const i64 tbl[19] = {
        0, 145, 190, 235, 190, 140, 190, 255, 190,
        150, 195, 260, 195, 135, 140, 125, 130, 130, 125
    };
    return (c >= 1 && c <= 18) ? tbl[c] : 0;
}
static i64 cr_family(i64 c) {
    if (c >= 1 && c <= 4) return 1;
    if (c >= 5 && c <= 8) return 2;
    if (c >= 9 && c <= 12) return 3;
    if (c >= 13 && c <= 18) return c - 9;
    return 0;
}
static i64 cr_rhup(i64 num, i64 den) { return (den <= 0) ? 0 : (num + den / 2) / den; }
static i64 cr_check_factor(i64 c, i64 incl, i64 dup) {
    if (c < 1 || c > 18) return 3;
    if (dup) return 5;
    if (incl < 0 || incl > 1) return 4;
    return 0;
}
static i64 cr_status(const i64 *v) {
    i64 mode = v[0], base = v[1], sep = v[2], n = v[3];
    if (mode != 1) return 1;
    if (n < 1 || n > 4) return 2;
    i64 fams[4] = {0, 0, 0, 0};
    for (i64 k = 0; k < n; k++) {
        i64 c = v[4 + 2*k], incl = v[5 + 2*k];
        i64 f = cr_family(c);
        int dup = 0;
        for (i64 j = 0; j < k; j++) if (fams[j] == f) dup = 1;
        i64 s = cr_check_factor(c, incl, dup);
        if (s != 0) return s;
        fams[k] = f;
    }
    if (base <= 0 || sep < 0) return 6;
    if (sep > base) return 7;
    return 0;
}
static i64 cr_factor(const i64 *v) {
    if (cr_status(v) != 0) return -1;
    i64 n = v[3], top = 0, sum_e = 0;
    for (i64 k = 0; k < n; k++) {
        i64 m = (v[5 + 2*k] == 0) ? cr_mult_x100(v[4 + 2*k]) : 0;
        if (m > top) top = m;
        if (m > 0) sum_e += (m - 100);
    }
    if (top == 0) return 10000;
    i64 raw = top * 100 + 30 * (sum_e - (top - 100));
    return (raw > 32000) ? 32000 : raw;
}
static i64 cr_premium(const i64 *v) {
    i64 f = cr_factor(v); if (f < 0) return -1;
    return cr_rhup((v[1] - v[2]) * (f - 10000), 10000);
}
static i64 cr_adjusted(const i64 *v) {
    i64 p = cr_premium(v); if (p < 0) return -1;
    return v[1] + p;
}
static i64 cr_protected(const i64 *v) {
    i64 f = cr_factor(v); if (f < 0) return -1;
    return v[1] + cr_rhup((v[1] - v[2]) * (f - 10000) * 55, 1000000);
}

static int run_guards(i64 *gp, i64 *gf) {
    const i64 bad_code[12]   = {1,100000,0,1,19,0,0,0,0,0,0,0};
    const i64 bad_incl[12]   = {1,100000,0,1,1,2,0,0,0,0,0,0};
    const i64 bad_n[12]      = {1,100000,0,5,1,0,5,0,9,0,13,0};
    const i64 bad_base[12]   = {1,0,0,1,1,0,0,0,0,0,0,0};
    const i64 bad_sep[12]    = {1,100000,-1,1,1,0,0,0,0,0,0,0};
    const i64 bad_mode[12]   = {0,100000,0,1,1,0,0,0,0,0,0,0};
    const i64 dup_fam[12]    = {1,100000,0,2,5,0,6,0,0,0,0,0};
    const i64 sep_gt[12]     = {1,100000,100001,1,1,0,0,0,0,0,0,0};
    if (cr_status(bad_code) == 3) (*gp)++; else (*gf)++;
    if (cr_status(bad_incl) == 4) (*gp)++; else (*gf)++;
    if (cr_status(bad_n) == 2) (*gp)++; else (*gf)++;
    if (cr_status(bad_base) == 6) (*gp)++; else (*gf)++;
    if (cr_status(bad_sep) == 6) (*gp)++; else (*gf)++;
    if (cr_adjusted(bad_mode) == -1) (*gp)++; else (*gf)++;
    if (cr_protected(dup_fam) == -1) (*gp)++; else (*gf)++;
    if (cr_status(sep_gt) == 7) (*gp)++; else (*gf)++;
    /* Law: ceiling <= 32000, floor >= 10000 */
    const i64 ceil_vec[12] = {1,1000000,200000,4,11,0,3,0,7,0,16,0};
    if (cr_factor(ceil_vec) == 32000 && cr_mult_x100(11) == 260) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    /* 6 core exact vectors covering single, multi, ceiling, included, sep==base, error */
    const i64 v0[12] = {1, 100000,      0, 1,  1, 0,  0, 0,  0, 0,  0, 0}; /* ADR_STANDARD: 14500 */
    const i64 v1[12] = {1, 250000,  50000, 1,  7, 0,  0, 0,  0, 0,  0, 0}; /* OVERSIZE_CRITICAL: 25500 */
    const i64 v2[12] = {1, 500000, 100000, 2,  2, 0,  6, 0,  0, 0,  0, 0}; /* ADR_HIGH(190)+OVERSIZE_MAJOR(190): 19000+2700=21700 */
    const i64 v3[12] = {1,1000000, 200000, 3, 11, 0,  3, 0, 16, 0,  0, 0}; /* ceiling 32000 */
    const i64 v4[12] = {1, 300000,      0, 2,  1, 1,  6, 1,  0, 0,  0, 0}; /* all included: 10000 */
    const i64 v5[12] = {1, 150000, 150000, 1,  9, 0,  0, 0,  0, 0,  0, 0}; /* sep==base: prem=0 */
    const i64 v6[12] = {1, 300000,  30000, 2, 11, 1, 14, 0,  0, 0,  0, 0}; /* one incl, FRAGILE(140) */
    const i64 v7[12] = {1, 100000,      0, 2,  1, 0,  2, 0,  0, 0,  0, 0}; /* dup ADR */

    if (cr_status(v0)==0 && cr_factor(v0)==14500 && cr_premium(v0)==45000 && cr_adjusted(v0)==145000 && cr_protected(v0)==124750) (*pp)+=5; else (*pf)+=5;
    if (cr_status(v1)==0 && cr_factor(v1)==25500 && cr_premium(v1)==310000 && cr_adjusted(v1)==560000 && cr_protected(v1)==420500) (*pp)+=5; else (*pf)+=5;
    if (cr_status(v2)==0 && cr_factor(v2)==21700 && cr_premium(v2)==468000 && cr_adjusted(v2)==968000 && cr_protected(v2)==757400) (*pp)+=5; else (*pf)+=5;
    if (cr_status(v3)==0 && cr_factor(v3)==30950 && cr_premium(v3)==1676000 && cr_adjusted(v3)==2676000 && cr_protected(v3)==1921800) (*pp)+=5; else (*pf)+=5;
    if (cr_status(v4)==0 && cr_factor(v4)==10000 && cr_premium(v4)==0 && cr_adjusted(v4)==300000 && cr_protected(v4)==300000) (*pp)+=5; else (*pf)+=5;
    if (cr_status(v5)==0 && cr_factor(v5)==15000 && cr_premium(v5)==0 && cr_adjusted(v5)==150000 && cr_protected(v5)==150000) (*pp)+=5; else (*pf)+=5;
    if (cr_status(v6)==0 && cr_factor(v6)==14000 && cr_premium(v6)==108000 && cr_adjusted(v6)==408000 && cr_protected(v6)==359400) (*pp)+=5; else (*pf)+=5;
    if (cr_status(v7)==5 && cr_factor(v7)==-1 && cr_premium(v7)==-1 && cr_adjusted(v7)==-1 && cr_protected(v7)==-1) (*pp)+=5; else (*pf)+=5;

    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[12]; for (int i = 0; i < 12; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 12; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (n < 12) res = -1;
        else if (str_eq(mode, "status")) res = cr_status(v);
        else if (str_eq(mode, "mult")) res = cr_factor(v);
        else if (str_eq(mode, "premium")) res = cr_premium(v);
        else if (str_eq(mode, "adjusted")) res = cr_adjusted(v);
        else if (str_eq(mode, "protected")) res = cr_protected(v);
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
        const char *tag = "commercial-cargo-risk-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"commercial-cargo-risk", 21);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_COMMERCIAL_CARGO_RISK PASS parity=" : "OM_VERIFY_COMMERCIAL_CARGO_RISK FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/40 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/9 total=");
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
