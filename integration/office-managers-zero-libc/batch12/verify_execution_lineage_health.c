/*
 * verify_execution_lineage_health.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-execution-lineage-health.mjs (8,114 B)
 * Mirrors integration/office-managers/execution-lineage-health.gs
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

static int b_ok(i64 v) { return v == 0 || v == 1; }
static int valid_lin(const i64 *v, i64 n) {
    if (n < 11) return 0;
    for (int i = 0; i < 10; i++) { if (!b_ok(v[i])) return 0; }
    return v[10] >= 0 && v[10] <= 86400L;
}
static i64 lin_is_sold(const i64 *v, i64 n) {
    if (!valid_lin(v, n)) return -1;
    if (v[0] == 1 || v[1] == 1) return 0;
    return v[2] == 1 ? 1 : 0;
}
static i64 lin_bus_grace(const i64 *v, i64 n) {
    if (!valid_lin(v, n)) return -1;
    return (v[9] == 1 && v[10] <= 180) ? 1 : 0;
}
static i64 lin_mask(const i64 *v, i64 n) {
    if (!valid_lin(v, n)) return -1;
    if (v[0] == 1 || v[1] == 1 || v[2] == 0) return 0;
    if (v[3] == 1) {
        i64 m = 0;
        if (v[4] == 0) m += 1;
        if (v[5] == 0) m += 2;
        if (v[5] == 1 && v[4] == 1 && v[6] == 0) m += 4;
        if (v[7] == 0) m += 8;
        if (v[8] == 1) m += 16;
        return m;
    }
    i64 m = 0;
    if (v[4] == 0) m += 1;
    if (v[9] == 0) m += 32;
    return m;
}
static i64 lin_primary_ok(const i64 *v, i64 n) {
    i64 m = lin_mask(v, n);
    if (m < 0) return -1;
    return (m == 0) ? 1 : 0;
}

static int run_guards(i64 *gp, i64 *gf) {
    i64 s_short[10] = {0,0,1,0,1,1,1,1,0,1};
    if (lin_is_sold(s_short, 10) == -1 && lin_mask(s_short, 10) == -1) (*gp)++; else (*gf)++;
    i64 bad_b[11] = {2,0,1,0,1,1,1,1,0,1,60};
    if (lin_mask(bad_b, 11) == -1) (*gp)++; else (*gf)++;
    i64 bad_age1[11] = {0,0,1,0,1,1,1,1,0,1,-1};
    if (lin_bus_grace(bad_age1, 11) == -1) (*gp)++; else (*gf)++;
    i64 bad_age2[11] = {0,0,1,0,1,1,1,1,0,1,86401};
    if (lin_primary_ok(bad_age2, 11) == -1) (*gp)++; else (*gf)++;
    /* assist with booking_allowed=1 always sets bit 16 */
    i64 a_bk[11] = {0,0,1,1,1,1,1,1,1,1,60};
    if ((lin_mask(a_bk, 11) & 16) == 16) (*gp)++; else (*gf)++;
    /* primary missing bus always sets bit 32 */
    i64 p_nb[11] = {0,0,1,0,1,0,0,0,0,0,0};
    if ((lin_mask(p_nb, 11) & 32) == 32) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    /* QUOTE_SOURCING never sold, mask 0 */
    i64 qs[11] = {1,0,1,1,0,0,0,0,1,0,0};
    if (lin_is_sold(qs, 11) == 0 && lin_mask(qs, 11) == 0 && lin_primary_ok(qs, 11) == 1) (*pp)++; else (*pf)++;
    /* sold_explicit_false overrides sold_flag */
    i64 sf[11] = {0,1,1,0,0,0,0,0,0,0,0};
    if (lin_is_sold(sf, 11) == 0 && lin_mask(sf, 11) == 0) (*pp)++; else (*pf)++;
    /* primary healthy + grace active at 180s */
    i64 p_ok[11] = {0,0,1,0,1,0,0,0,0,1,180};
    if (lin_is_sold(p_ok, 11) == 1 && lin_mask(p_ok, 11) == 0 && lin_primary_ok(p_ok, 11) == 1 && lin_bus_grace(p_ok, 11) == 1) (*pp)++; else (*pf)++;
    /* grace inactive at 181s */
    i64 p_late[11] = {0,0,1,0,1,0,0,0,0,1,181};
    if (lin_bus_grace(p_late, 11) == 0 && lin_primary_ok(p_late, 11) == 1) (*pp)++; else (*pf)++;
    /* primary invalid owner + missing bus => 1+32=33 */
    i64 p_bad[11] = {0,0,1,0,0,0,0,0,0,0,0};
    if (lin_mask(p_bad, 11) == 33 && lin_primary_ok(p_bad, 11) == 0) (*pp)++; else (*pf)++;
    /* assist healthy */
    i64 a_ok[11] = {0,0,1,1,1,1,1,1,0,1,10};
    if (lin_mask(a_ok, 11) == 0 && lin_primary_ok(a_ok, 11) == 1) (*pp)++; else (*pf)++;
    /* assist owner mismatch (4) + auth invalid (8) + booking allowed (16) = 28 */
    i64 a_bad1[11] = {0,0,1,1,1,1,0,0,1,0,0};
    if (lin_mask(a_bad1, 11) == 28) (*pp)++; else (*pf)++;
    /* assist invalid owner (1) + missing primary (2) + auth invalid (8) + booking (16) = 27 */
    i64 a_bad2[11] = {0,0,1,1,0,0,0,0,1,0,0};
    if (lin_mask(a_bad2, 11) == 27) (*pp)++; else (*pf)++;

    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[11]; for (int i = 0; i < 11; i++) { v[i] = 0; }
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 11; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "sold")) res = lin_is_sold(v, n);
        else if (str_eq(mode, "grace")) res = lin_bus_grace(v, n);
        else if (str_eq(mode, "mask")) res = lin_mask(v, n);
        else if (str_eq(mode, "ok")) res = lin_primary_ok(v, n);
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
        const char *tag = "execution-lineage-health-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"execution-lineage-health", 24);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_EXECUTION_LINEAGE_HEALTH PASS parity=" : "OM_VERIFY_EXECUTION_LINEAGE_HEALTH FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/8 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/6 total=");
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
