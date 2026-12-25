/*
 * verify_commercial_guard.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-commercial-guard.mjs (12,250 B)
 * Mirrors integration/office-managers/commercial-guard.gs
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

static int money_pos(i64 v) { return v >= 1 && v <= 1000000000L; }
static int money_nn(i64 v)  { return v >= 0 && v <= 1000000000L; }
static int floor_pos(i64 v) { return v >= 1 && v <= 2000000000L; }
static int anchor_ok(i64 v) { return v >= 0 && v <= 2000000000L; }
static int bp_ok(i64 v)     { return v >= 0 && v <= 9999; }
static i64 max2(i64 a, i64 b) { return (a >= b) ? a : b; }
static i64 pnum(i64 c, i64 f, i64 k) { return c * (10000 + k) + f * 10000; }
static i64 sden(i64 q, i64 m) { return 10000 - q - m; }

static i64 cg_floor(i64 c, i64 f, i64 k, i64 q, i64 m) {
    if (!money_pos(c) || !money_nn(f) || !bp_ok(k) || !bp_ok(q) || !bp_ok(m) || q + m >= 10000) return -1;
    return pnum(c, f, k) / sden(q, m);
}
static i64 cg_check(i64 s, i64 c, i64 f, i64 k, i64 q, i64 m) {
    if (!money_pos(s) || !money_pos(c) || !money_nn(f) || !bp_ok(k) || !bp_ok(q) || !bp_ok(m) || q + m >= 10000) return -1;
    return (s * sden(q, m) >= pnum(c, f, k)) ? 0 : 1;
}
static i64 cg_shortfall(i64 s, i64 c, i64 f, i64 k, i64 q, i64 m) {
    if (!money_pos(s) || !money_pos(c) || !money_nn(f) || !bp_ok(k) || !bp_ok(q) || !bp_ok(m) || q + m >= 10000) return -1;
    i64 lhs = s * sden(q, m), rhs = pnum(c, f, k);
    return (lhs >= rhs) ? 0 : (rhs - lhs) / sden(q, m);
}
static i64 cg_ceiling(i64 s, i64 f, i64 k, i64 q, i64 m) {
    if (!money_pos(s) || !money_nn(f) || !bp_ok(k) || !bp_ok(q) || !bp_ok(m) || q + m >= 10000) return -1;
    i64 lhs = s * sden(q, m), fsc = f * 10000;
    return (lhs <= fsc) ? -2 : (lhs - fsc) / (10000 + k);
}
static i64 cg_protected(i64 ef, i64 hmf, i64 mf, i64 a0, i64 a1) {
    if (!floor_pos(ef) || (hmf != 0 && hmf != 1) || (hmf == 1 && !floor_pos(mf)) || !anchor_ok(a0) || !anchor_ok(a1)) return -1;
    return max2(max2(ef, (hmf == 1) ? mf : 0), max2(a0, a1));
}

static int run_guards(i64 *gp, i64 *gf) {
    if (cg_floor(0, 0, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (cg_floor(-1, 0, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (cg_floor(1000000001L, 0, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (cg_floor(100000, -1, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (cg_floor(100000, 0, 10000, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (cg_floor(100000, 0, 0, 5000, 5000) == -1) (*gp)++; else (*gf)++;
    if (cg_floor(100000, 0, 0, 6000, 5000) == -1) (*gp)++; else (*gf)++;
    if (cg_check(0, 100000, 0, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (cg_shortfall(100000, 100000, 0, 0, 5000, 5000) == -1) (*gp)++; else (*gf)++;
    if (cg_ceiling(100000, 0, -1, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (cg_protected(0, 0, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (cg_protected(150000, 2, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (cg_protected(150000, 1, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (cg_protected(150000, 0, 0, -5, 0) == -1) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    /* floor cases */
    if (cg_floor(100000, 0, 0, 0, 0) == 100000) (*pp)++; else (*pf)++;
    if (cg_floor(100000, 5000, 1000, 500, 2000) == 153333) (*pp)++; else (*pf)++;
    if (cg_floor(100, 50000, 500, 200, 1500) == 60367) (*pp)++; else (*pf)++;
    if (cg_floor(1000000000L, 1000000000L, 9999, 4000, 5999) == 29999000000000L) (*pp)++; else (*pf)++;
    /* contrib + shortfall cases */
    if (cg_check(153333, 100000, 5000, 1000, 500, 2000) == 1) (*pp)++; else (*pf)++;
    if (cg_check(153334, 100000, 5000, 1000, 500, 2000) == 0 && cg_shortfall(153334, 100000, 5000, 1000, 500, 2000) == 0) (*pp)++; else (*pf)++;
    if (cg_check(140000, 100000, 5000, 1000, 500, 2000) == 1 && cg_shortfall(140000, 100000, 5000, 1000, 500, 2000) == 13333) (*pp)++; else (*pf)++;
    if (cg_check(125000, 100000, 0, 0, 0, 2000) == 0) (*pp)++; else (*pf)++;
    if (cg_check(124999, 100000, 0, 0, 0, 2000) == 1) (*pp)++; else (*pf)++;
    if (cg_check(100000, 100000, 0, 0, 0, 0) == 0) (*pp)++; else (*pf)++;
    if (cg_check(99999, 100000, 0, 0, 0, 0) == 1) (*pp)++; else (*pf)++;
    /* ceiling cases */
    if (cg_ceiling(200000, 5000, 1000, 500, 2000) == 131818) (*pp)++; else (*pf)++;
    if (cg_ceiling(100000, 0, 0, 0, 0) == 100000) (*pp)++; else (*pf)++;
    if (cg_ceiling(10000, 20000, 1000, 500, 2000) == -2) (*pp)++; else (*pf)++;
    if (cg_ceiling(10000, 7500, 1000, 500, 2000) == -2) (*pp)++; else (*pf)++;
    if (cg_ceiling(10000, 7499, 1000, 500, 2000) == 0) (*pp)++; else (*pf)++;
    /* protected floor cases */
    if (cg_protected(150000, 0, 0, 0, 0) == 150000) (*pp)++; else (*pf)++;
    if (cg_protected(150000, 1, 175000, 0, 0) == 175000) (*pp)++; else (*pf)++;
    if (cg_protected(150000, 1, 120000, 0, 0) == 150000) (*pp)++; else (*pf)++;
    if (cg_protected(150000, 1, 160000, 190000, 140000) == 190000) (*pp)++; else (*pf)++;
    if (cg_protected(150000, 0, 0, 160000, 220000) == 220000) (*pp)++; else (*pf)++;
    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[6]; for (int i = 0; i < 6; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 6; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "floor")) res = (n < 5) ? -1 : cg_floor(v[0],v[1],v[2],v[3],v[4]);
        else if (str_eq(mode, "check")) res = (n < 6) ? -1 : cg_check(v[0],v[1],v[2],v[3],v[4],v[5]);
        else if (str_eq(mode, "shortfall")) res = (n < 6) ? -1 : cg_shortfall(v[0],v[1],v[2],v[3],v[4],v[5]);
        else if (str_eq(mode, "ceiling")) res = (n < 5) ? -1 : cg_ceiling(v[0],v[1],v[2],v[3],v[4]);
        else if (str_eq(mode, "protected")) res = (n < 5) ? -1 : cg_protected(v[0],v[1],v[2],v[3],v[4]);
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
        const char *tag = "commercial-guard-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"commercial-guard", 16);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_COMMERCIAL_GUARD PASS parity=" : "OM_VERIFY_COMMERCIAL_GUARD FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/21 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/14 total=");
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
