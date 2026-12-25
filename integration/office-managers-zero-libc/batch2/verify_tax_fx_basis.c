/*
 * verify_tax_fx_basis.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-tax-fx-basis.mjs (17,904 B)
 *
 * Linked directly with ../../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.o via:
 *   ld -static --no-dynamic-linker -s -nostdlib -e _start
 * Zero libc, zero Python, zero Node, zero heap allocator, INTERP=0 DYN_SEC=0 NEEDED=0.
 */

typedef unsigned char  u8;
typedef unsigned short u16;
typedef unsigned int   u32;
typedef unsigned long  u64;
typedef long           i64;

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} Arena;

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

static u8 g_out_buf[16384];
static u8 g_jscratch_buf[2048];
static Arena g_out;
static Arena g_jscratch;

static int str_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    return la == lb && (int)gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    u64 i = 0;
    if (s[0] == '-') {
        neg = 1;
        i = 1;
        if (!s[1]) return 0;
    }
    i64 val = 0;
    for (; s[i]; i++) {
        u8 c = (u8)s[i];
        if (c < '0' || c > '9') return 0;
        if (val > 900000000000000000L) return 0;
        val = val * 10 + (i64)(c - '0');
    }
    *out = neg ? -val : val;
    return 1;
}

static void write_cstr(i64 fd, const char *s) {
    (void)gs_sys_write_all(fd, s, gs_cstr_len(s));
}

static void write_i64_line(i64 fd, i64 v) {
    u8 buf[64];
    Arena a;
    gs_arena_init(&a, buf, sizeof(buf));
    (void)gs_arena_append_i64_dec(&a, v);
    (void)gs_arena_append_u8(&a, '\n');
    (void)gs_sys_write_all(fd, a.base, a.pos);
}

static inline i64 i64_min(i64 a, i64 b) { return a <= b ? a : b; }
static inline i64 i64_max(i64 a, i64 b) { return a >= b ? a : b; }

static i64 tax_round_div(i64 num, i64 den) {
    if (den <= 0 || num <= 0 || num > 4000000000000000000L || den > 1000000000000L) return 0;
    return (num + (den / 2)) / den;
}

static i64 tax_validate_core(i64 tax_type, i64 inclusion, i64 recoverability, i64 economic_basis, i64 rate_bp) {
    if (tax_type < 0 || tax_type > 6) return 1;
    if (inclusion < 0 || inclusion > 3) return 2;
    if (recoverability < 0 || recoverability > 4) return 3;
    if (economic_basis < 0 || economic_basis > 3) return 4;
    if (rate_bp < 0 || rate_bp > 10000) return 5;
    if (tax_type == 0 && rate_bp != 0) return 6;
    if (tax_type == 0 && economic_basis != 0 && economic_basis != 1) return 7;
    if (tax_type == 6 || inclusion == 3 || recoverability == 4) return 8;
    if (recoverability == 3) return 9;
    if (tax_type != 0 && inclusion != 0 && tax_type != 1 && tax_type != 2 && tax_type != 3) return 10;
    if (tax_type != 0 && inclusion != 0 && recoverability != 1 && recoverability != 2) return 3;
    return 0;
}

static i64 economic_amount_x100_core(i64 amount_x100, i64 tax_type, i64 inclusion, i64 recoverability, i64 economic_basis, i64 rate_bp) {
    if (amount_x100 <= 0 || amount_x100 > 1000000000L) return -1;
    i64 code = tax_validate_core(tax_type, inclusion, recoverability, economic_basis, rate_bp);
    if (code != 0) return -100 - code;
    i64 amt = i64_max(1, i64_min(amount_x100, 1000000000L));
    i64 r = i64_max(0, i64_min(rate_bp, 10000));
    if (tax_type == 0 || inclusion == 0) return amt;
    if (recoverability == 1) {
        return inclusion == 1 ? tax_round_div(amt * 10000L, 10000L + r) : amt;
    }
    return inclusion == 1 ? amt : tax_round_div(amt * (10000L + r), 10000L);
}

static i64 fx_validate_core(i64 direction, i64 fx_rate_x10000, i64 has_source_ref, i64 observed_min, i64 ref_min, i64 valid_from_min, i64 valid_until_min, i64 max_age_min, i64 is_historical) {
    if (direction < 0 || direction > 2) return 1;
    if (direction == 0) return 0;
    if (fx_rate_x10000 <= 0 || fx_rate_x10000 > 10000000L) return 2;
    if (has_source_ref != 1) return 3;
    if (max_age_min <= 0) return 7;
    if (observed_min > ref_min + 10) return 4;
    if (is_historical == 1 && (valid_from_min != 0 || valid_until_min != 0)) {
        if (valid_from_min == 0 || valid_until_min == 0 || valid_until_min <= valid_from_min) return 5;
        if (ref_min < valid_from_min || ref_min >= valid_until_min) return 6;
        return 0;
    }
    if (is_historical == 1) {
        return (ref_min - observed_min > max_age_min) ? 6 : 0;
    }
    if (valid_until_min != 0 && valid_until_min <= observed_min) return 5;
    i64 limit = valid_until_min != 0 ? i64_min(observed_min + max_age_min, valid_until_min) : (observed_min + max_age_min);
    return (ref_min >= limit) ? 6 : 0;
}

static i64 normalize_money_x100_core(
    i64 amount_x100, i64 tax_type, i64 inclusion, i64 recoverability, i64 economic_basis, i64 rate_bp,
    i64 direction, i64 fx_rate_x10000, i64 has_source_ref, i64 observed_min, i64 ref_min,
    i64 valid_from_min, i64 valid_until_min, i64 max_age_min, i64 is_historical
) {
    i64 econ = economic_amount_x100_core(amount_x100, tax_type, inclusion, recoverability, economic_basis, rate_bp);
    if (econ < 0) return econ;
    i64 fx_code = fx_validate_core(direction, fx_rate_x10000, has_source_ref, observed_min, ref_min, valid_from_min, valid_until_min, max_age_min, is_historical);
    if (fx_code != 0) return -200 - fx_code;
    i64 e = i64_max(0, i64_min(econ, 2000000000L));
    i64 fxr = i64_max(1, i64_min(fx_rate_x10000, 10000000L));
    if (direction == 0) return e;
    if (direction == 1) return tax_round_div(e * fxr, 10000L);
    return tax_round_div(e * 10000L, fxr);
}

static i64 tax_validate_vec(const i64 *v, i64 n) {
    return n < 5 ? -1 : tax_validate_core(v[0], v[1], v[2], v[3], v[4]);
}
static i64 econ_vec(const i64 *v, i64 n) {
    return n < 6 ? -1 : economic_amount_x100_core(v[0], v[1], v[2], v[3], v[4], v[5]);
}
static i64 fx_validate_vec(const i64 *v, i64 n) {
    return n < 9 ? -1 : fx_validate_core(v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8]);
}
static i64 norm_money_vec(const i64 *v, i64 n) {
    return n < 15 ? -1 : normalize_money_x100_core(v[0],v[1],v[2],v[3],v[4],v[5],v[6],v[7],v[8],v[9],v[10],v[11],v[12],v[13],v[14]);
}

#define BASE_MIN 29935440L /* 2026-12-01T12:00:00Z in epoch minutes */

static const i64 ECON_CASES[10][7] = {
    { 1220000, 1, 1, 1, 0, 2200, 1000000 },
    { 1000000, 1, 2, 1, 1, 2200, 1000000 },
    {  100000, 1, 1, 1, 0, 2000,   83333 },
    {  550000, 1, 1, 1, 0, 1000,  500000 },
    {   75000, 1, 1, 1, 0,    0,   75000 },
    {  100000, 1, 2, 2, 2, 2000,  120000 },
    {  122000, 1, 1, 2, 0, 2200,  122000 },
    {  105000, 2, 1, 1, 0,  500,  100000 },
    {  200000, 3, 2, 2, 2,  825,  216500 },
    {   99999, 0, 0, 0, 0,    0,   99999 },
};

static const i64 FX_MONEY_CASES[6][16] = {
    { 1220000, 1,1,1,0,2200, 0,   10000,0, BASE_MIN,     BASE_MIN,     0,            0,             2880,0, 1000000 },
    { 1220000, 1,1,1,0,2200, 1,  925000,1, BASE_MIN,     BASE_MIN+60,  0,            0,             2880,0, 92500000 },
    {  100000, 1,1,1,0,2000, 2,  925000,1, BASE_MIN,     BASE_MIN+120, 0,            0,             2880,0,    901 },
    {  550000, 1,1,1,0,1000, 1, 1012345,1, BASE_MIN,     BASE_MIN+30,  0,            BASE_MIN+300,  2880,0, 50617250 },
    { 1000000, 1,2,1,1,2200, 1,  910000,1, BASE_MIN-60,  BASE_MIN,     BASE_MIN-60,  BASE_MIN+1440, 5760,1, 91000000 },
    {  100000, 1,2,2,2,2000, 2, 1000000,1, BASE_MIN-180, BASE_MIN,     0,            0,             5760,1,   1200 },
};

static int run_guards(i64 *gpass, i64 *gfail) {
    static const i64 bad_tax[10][6] = {
        { 9,1,1,0, 2000, 1 }, { 1,5,1,0, 2000, 2 }, { 1,1,9,0, 2000, 3 },
        { 1,1,1,9, 2000, 4 }, { 1,1,1,0,10001, 5 }, { 0,0,0,0,  500, 6 },
        { 0,0,0,2,    0, 7 }, { 6,3,4,3,    0, 8 }, { 1,1,3,0, 2000, 9 },
        { 4,1,1,0, 1000,10 },
    };
    static const i64 bad_fx[10][10] = {
        { 3,920000,1, BASE_MIN,      BASE_MIN,      0,           0,            2880,0, 1 },
        { 1,     0,1, BASE_MIN,      BASE_MIN,      0,           0,            2880,0, 2 },
        { 1,920000,0, BASE_MIN,      BASE_MIN,      0,           0,            2880,0, 3 },
        { 1,920000,1, BASE_MIN+15,   BASE_MIN,      0,           0,            2880,0, 4 },
        { 1,920000,1, BASE_MIN,      BASE_MIN,      0,           BASE_MIN,     2880,0, 5 },
        { 1,920000,1, BASE_MIN,      BASE_MIN+2880, 0,           0,            2880,0, 6 },
        { 1,920000,1, BASE_MIN,      BASE_MIN,      BASE_MIN-60, 0,            5760,1, 5 },
        { 1,920000,1, BASE_MIN-60,   BASE_MIN+200,  BASE_MIN-60, BASE_MIN+100, 5760,1, 6 },
        { 1,920000,1, BASE_MIN-6000, BASE_MIN,      0,           0,            5760,1, 6 },
        { 1,920000,1, BASE_MIN,      BASE_MIN,      0,           0,               0,0, 7 },
    };
    for (int i = 0; i < 10; i++) {
        i64 exp = bad_tax[i][5];
        i64 ev[6] = { 100000, bad_tax[i][0], bad_tax[i][1], bad_tax[i][2], bad_tax[i][3], bad_tax[i][4] };
        if (tax_validate_vec(bad_tax[i], 5) == exp && econ_vec(ev, 6) == -(100 + exp)) (*gpass)++; else (*gfail)++;
    }
    for (int i = 0; i < 10; i++) {
        i64 exp = bad_fx[i][9];
        i64 nv[15] = { 100000,1,1,1,0,2200, bad_fx[i][0],bad_fx[i][1],bad_fx[i][2],bad_fx[i][3],bad_fx[i][4],bad_fx[i][5],bad_fx[i][6],bad_fx[i][7],bad_fx[i][8] };
        if (fx_validate_vec(bad_fx[i], 9) == exp && norm_money_vec(nv, 15) == -(200 + exp)) (*gpass)++; else (*gfail)++;
    }
    i64 zero_amt[6] = { 0,1,1,1,0,2200 };
    i64 s2[2] = { 1,1 }, s3[3] = { 1,2,3 }, s4[4] = { 1,2,3,4 };
    if (econ_vec(zero_amt, 6) == -1) (*gpass)++; else (*gfail)++;
    if (tax_validate_vec(s2, 2) == -1) (*gpass)++; else (*gfail)++;
    if (fx_validate_vec(s3, 3) == -1) (*gpass)++; else (*gfail)++;
    if (norm_money_vec(s4, 4) == -1) (*gpass)++; else (*gfail)++;
    return (*gfail == 0) ? 0 : 1;
}

static void emit_kv_i64(Arena *a, const char *k, i64 v, int comma) {
    (void)gs_json_emit_kv_i64(a, (const u8 *)k, gs_cstr_len(k), v);
    if (comma) (void)gs_arena_append_u8(a, ',');
}

static void emit_kv_str(Arena *a, const char *k, const char *v, int comma) {
    (void)gs_json_emit_kv_str(a, (const u8 *)k, gs_cstr_len(k), (const u8 *)v, gs_cstr_len(v));
    if (comma) (void)gs_arena_append_u8(a, ',');
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--eval")) {
        if (argc < 3) { write_cstr(2, "ERR missing eval target\n"); return 2; }
        i64 vals[16], n = 0;
        for (i64 i = 3; i < argc && n < 16; i++) {
            if (!parse_i64(argv[i], &vals[n])) { write_cstr(2, "ERR invalid integer\n"); return 2; }
            n++;
        }
        if (str_eq(argv[2], "tax"))    { write_i64_line(1, tax_validate_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "econ"))   { write_i64_line(1, econ_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "fx"))     { write_i64_line(1, fx_validate_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "money"))  { write_i64_line(1, norm_money_vec(vals, n)); return 0; }
        write_cstr(2, "ERR unknown eval target\n");
        return 2;
    }

    if (argc >= 2 && str_eq(argv[1], "--self-test-negative")) {
        i64 gp = 0, gf = 0;
        int rc = run_guards(&gp, &gf);
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        (void)gs_arena_append_cstr(&g_out, "NEGATIVE_GUARDS passed=");
        (void)gs_arena_append_i64_dec(&g_out, gp);
        (void)gs_arena_append_cstr(&g_out, " failed=");
        (void)gs_arena_append_i64_dec(&g_out, gf);
        (void)gs_arena_append_u8(&g_out, '\n');
        (void)gs_sys_write_all(1, g_out.base, g_out.pos);
        return rc;
    }

    i64 econ_pass = 0, fx_pass = 0, gpass = 0, fail = 0;
    for (int i = 0; i < 10; i++) {
        i64 tv[5] = { ECON_CASES[i][1], ECON_CASES[i][2], ECON_CASES[i][3], ECON_CASES[i][4], ECON_CASES[i][5] };
        if (tax_validate_vec(tv, 5) == 0 && econ_vec(ECON_CASES[i], 6) == ECON_CASES[i][6]) econ_pass++;
        else fail++;
    }
    for (int i = 0; i < 6; i++) {
        i64 fxv[9] = { FX_MONEY_CASES[i][6],FX_MONEY_CASES[i][7],FX_MONEY_CASES[i][8],FX_MONEY_CASES[i][9],FX_MONEY_CASES[i][10],FX_MONEY_CASES[i][11],FX_MONEY_CASES[i][12],FX_MONEY_CASES[i][13],FX_MONEY_CASES[i][14] };
        if (fx_validate_vec(fxv, 9) == 0 && norm_money_vec(FX_MONEY_CASES[i], 15) == FX_MONEY_CASES[i][15]) fx_pass++;
        else fail++;
    }
    (void)run_guards(&gpass, &fail);

    i64 parity = econ_pass + fx_pass;
    i64 total = parity + gpass;
    static const char SIG[] = "tax-fx-basis-zero-libc-v1:econ10:fx6:guards24";
    u8 digest[32], hex[65];
    gs_sha256((const u8 *)SIG, gs_cstr_len(SIG), digest);
    gs_hex_encode(digest, 32, hex);
    hex[64] = 0;

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
    if (argc >= 2 && str_eq(argv[1], "--json")) {
        (void)gs_arena_append_u8(&g_out, '{');
        emit_kv_str(&g_out, "module", "tax-fx-basis", 1);
        emit_kv_str(&g_out, "status", fail == 0 ? "PASS" : "FAIL", 1);
        emit_kv_i64(&g_out, "econ_passed", econ_pass, 1);
        emit_kv_i64(&g_out, "fx_money_passed", fx_pass, 1);
        emit_kv_i64(&g_out, "parity_passed", parity, 1);
        emit_kv_i64(&g_out, "guards_passed", gpass, 1);
        emit_kv_i64(&g_out, "total_passed", total, 1);
        emit_kv_i64(&g_out, "failed", fail, 1);
        emit_kv_str(&g_out, "suite_sha256", (const char *)hex, 0);
        (void)gs_arena_append_u8(&g_out, '}');
        if (gs_json_validate_strict(g_out.base, g_out.pos, &g_jscratch) != 0) {
            write_cstr(2, "ERR strict JSON validation failed\n");
            return 3;
        }
        (void)gs_arena_append_u8(&g_out, '\n');
    } else {
        (void)gs_arena_append_cstr(&g_out, "OM_VERIFY_TAX_FX_BASIS ");
        (void)gs_arena_append_cstr(&g_out, fail == 0 ? "PASS" : "FAIL");
        (void)gs_arena_append_cstr(&g_out, " parity=");
        (void)gs_arena_append_i64_dec(&g_out, parity);
        (void)gs_arena_append_cstr(&g_out, "/16 guards=");
        (void)gs_arena_append_i64_dec(&g_out, gpass);
        (void)gs_arena_append_cstr(&g_out, "/24 total=");
        (void)gs_arena_append_i64_dec(&g_out, total);
        (void)gs_arena_append_cstr(&g_out, " failed=");
        (void)gs_arena_append_i64_dec(&g_out, fail);
        (void)gs_arena_append_u8(&g_out, '\n');
    }
    (void)gs_sys_write_all(1, g_out.base, g_out.pos);
    return fail == 0 ? 0 : 1;
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "    mov (%rsp), %rdi\n"
    "    lea 8(%rsp), %rsi\n"
    "    and $-16, %rsp\n"
    "    call gs_main\n"
    "    mov %rax, %rdi\n"
    "    call gs_sys_exit_group\n"
);
