/*
 * verify_shadow_policy.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-shadow-policy.mjs (11,661 B)
 * Mirrors integration/office-managers/shadow-policy.gs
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

static i64 is_valid_quantile(i64 q) { return (q == 50 || q == 75 || q == 90 || q == 95) ? 1 : 0; }
static i64 is_valid_level(i64 lvl) { return (lvl == 1 || lvl == 2) ? 1 : 0; }
static i64 is_binary_flag(i64 v) { return (v == 0 || v == 1) ? 1 : 0; }

static i64 shadow_quantile_valid(i64 q) {
    return (q < 0 || q > 100) ? -1 : is_valid_quantile(q);
}
static i64 shadow_sell_order_valid(i64 fq, i64 tq, i64 aq) {
    if (!is_valid_quantile(fq) || !is_valid_quantile(tq) || !is_valid_quantile(aq)) return -1;
    return (fq <= tq && tq <= aq) ? 1 : 0;
}
static i64 shadow_policy_error_mask(const i64 v[15]) {
    i64 cost_q = v[0], buy_q = v[1], combine_max = v[2], margin_bp = v[3];
    i64 floor_q = v[4], target_q = v[5], ask_q = v[6], min_conf_bp = v[7];
    i64 validity_min = v[8], rounding_ceiling = v[9], rounding_inc_x100 = v[10];
    i64 st_i = v[11], st_c = v[12], st_f = v[13], allow_ind = v[14];
    i64 m = 0;
    if (!is_valid_quantile(cost_q) || !is_valid_quantile(buy_q)) m += 1;
    if (combine_max != 1) m += 2;
    if (margin_bp < 0 || margin_bp >= 10000) m += 4;
    if (!is_valid_quantile(floor_q) || !is_valid_quantile(target_q) || !is_valid_quantile(ask_q)) m += 8;
    if (is_valid_quantile(floor_q) && is_valid_quantile(target_q) && is_valid_quantile(ask_q) &&
        (floor_q > target_q || target_q > ask_q)) m += 16;
    if (min_conf_bp < 1 || min_conf_bp > 10000) m += 32;
    if (validity_min <= 0) m += 64;
    if (rounding_ceiling != 1) m += 128;
    if (rounding_inc_x100 <= 0) m += 256;
    if (!is_valid_level(st_i) || !is_valid_level(st_c) || !is_valid_level(st_f)) m += 512;
    if (!is_binary_flag(allow_ind)) m += 1024;
    return m;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (shadow_quantile_valid(-1) == -1) (*gp)++; else (*gf)++;
    if (shadow_quantile_valid(101) == -1) (*gp)++; else (*gf)++;
    if (shadow_sell_order_valid(50, 60, 90) == -1) (*gp)++; else (*gf)++;
    if (shadow_sell_order_valid(50, 75, 99) == -1) (*gp)++; else (*gf)++;
    if (shadow_sell_order_valid(10, 75, 90) == -1) (*gp)++; else (*gf)++;
    /* Law checks */
    if (shadow_sell_order_valid(50, 75, 90) == 1) (*gp)++; else (*gf)++;
    if (shadow_sell_order_valid(90, 75, 95) == 0) (*gp)++; else (*gf)++;
    if (shadow_quantile_valid(50) == 1 && shadow_quantile_valid(95) == 1) (*gp)++; else (*gf)++;
    if (shadow_quantile_valid(80) == 0) (*gp)++; else (*gf)++;
    i64 base[15] = {75,75,1,1200,50,75,90,8000,60,1,100,2,1,1,0};
    i64 bm = shadow_policy_error_mask(base);
    if (bm >= 0 && bm <= 2047 && bm == 0) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    const i64 qs[8] = {0, 25, 50, 75, 90, 95, 99, 100};
    const i64 qexp[8] = {0, 0, 1, 1, 1, 1, 0, 0};
    for (int i = 0; i < 8; i++) {
        if (shadow_quantile_valid(qs[i]) == qexp[i]) (*pp)++; else (*pf)++;
    }
    const i64 sq[4] = {50, 75, 90, 95};
    for (int a = 0; a < 4; a++) {
        for (int b = 0; b < 4; b++) {
            for (int c = 0; c < 4; c++) {
                i64 exp = (sq[a] <= sq[b] && sq[b] <= sq[c]) ? 1 : 0;
                if (shadow_sell_order_valid(sq[a], sq[b], sq[c]) == exp) (*pp)++; else (*pf)++;
            }
        }
    }
    const i64 pcases[20][15] = {
        {75,75,1,1200,50,75,90,8000,60,1,100,2,1,1,0},
        {50,95,1,0,50,50,50,1,1,1,1,1,1,1,1},
        {95,95,1,9999,95,95,95,10000,1440,1,50000,2,2,2,0},
        {80,75,1,1200,50,75,90,8000,60,1,100,2,1,1,0},
        {75,10,1,1200,50,75,90,8000,60,1,100,2,1,1,0},
        {75,75,0,1200,50,75,90,8000,60,1,100,2,1,1,0},
        {75,75,1,-1,50,75,90,8000,60,1,100,2,1,1,0},
        {75,75,1,10000,50,75,90,8000,60,1,100,2,1,1,0},
        {75,75,1,1200,55,75,90,8000,60,1,100,2,1,1,0},
        {75,75,1,1200,90,75,95,8000,60,1,100,2,1,1,0},
        {75,75,1,1200,50,95,90,8000,60,1,100,2,1,1,0},
        {75,75,1,1200,50,75,90,0,60,1,100,2,1,1,0},
        {75,75,1,1200,50,75,90,10001,60,1,100,2,1,1,0},
        {75,75,1,1200,50,75,90,8000,0,1,100,2,1,1,0},
        {75,75,1,1200,50,75,90,8000,60,0,100,2,1,1,0},
        {75,75,1,1200,50,75,90,8000,60,1,0,2,1,1,0},
        {75,75,1,1200,50,75,90,8000,60,1,100,3,1,1,0},
        {75,75,1,1200,50,75,90,8000,60,1,100,2,1,1,2},
        {0,0,0,-5,95,50,75,0,-1,0,-10,0,3,9,5},
        {75,75,2,15000,50,75,90,20000,0,2,0,1,2,1,1},
    };
    const i64 pexp[20] = {0,0,0,1,1,2,4,4,8,16,16,32,32,64,128,256,512,1024,2039,486};
    for (int i = 0; i < 20; i++) {
        i64 m = shadow_policy_error_mask(pcases[i]);
        if (m == pexp[i]) (*pp)++; else (*pf)++;
    }
    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[15]; for (int i = 0; i < 15; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 15; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "quantile")) res = (n < 1) ? -1 : shadow_quantile_valid(v[0]);
        else if (str_eq(mode, "sell")) res = (n < 3) ? -1 : shadow_sell_order_valid(v[0], v[1], v[2]);
        else if (str_eq(mode, "mask")) res = (n < 15) ? -1 : shadow_policy_error_mask(v);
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
        const char *tag = "shadow-policy-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"shadow-policy", 13);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_SHADOW_POLICY PASS parity=" : "OM_VERIFY_SHADOW_POLICY FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/92 guards=");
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
