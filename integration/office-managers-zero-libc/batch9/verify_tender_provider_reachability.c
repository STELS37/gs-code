/*
 * verify_tender_provider_reachability.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-tender-provider-reachability.mjs (9,725 B)
 * Mirrors integration/office-managers/tender-provider-reachability.gs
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

static int valid_probe(i64 reach, i64 rc) {
    return reach >= 0 && reach <= 1 && rc >= 0 && rc <= 5;
}
static int valid_outage(i64 pk, i64 req, i64 p0, i64 p1, i64 p2) {
    return pk >= 0 && pk <= 1 && req >= 1 && req <= 3 &&
           p0 >= 0 && p0 <= 5 && p1 >= 0 && p1 <= 5 && p2 >= 0 && p2 <= 5;
}
static int is_silent(i64 rc) { return rc == 1 || rc == 2; }

static i64 reach_is_silent(i64 reach, i64 rc) {
    if (!valid_probe(reach, rc)) return -1;
    if (reach == 1) return 0;
    return is_silent(rc) ? 1 : 0;
}
static i64 reach_outage_verdict(i64 pk, i64 req, i64 p0, i64 p1, i64 p2) {
    if (!valid_outage(pk, req, p0, p1, p2)) return -1;
    if (pk == 0) return 0;
    if (req == 1) return is_silent(p0) ? 1 : 0;
    if (req == 2) return (is_silent(p0) && is_silent(p1)) ? 1 : 0;
    return (is_silent(p0) && is_silent(p1) && is_silent(p2)) ? 1 : 0;
}
static i64 reach_outage_attempts(i64 pk, i64 req, i64 p0, i64 p1, i64 p2) {
    if (!valid_outage(pk, req, p0, p1, p2)) return -1;
    if (pk == 0 || req == 1 || !is_silent(p0)) return 1;
    if (req == 2 || !is_silent(p1)) return 2;
    return 3;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (reach_is_silent(2, 0) == -1) (*gp)++; else (*gf)++;
    if (reach_is_silent(0, 6) == -1) (*gp)++; else (*gf)++;
    if (reach_is_silent(0, -1) == -1) (*gp)++; else (*gf)++;
    if (reach_outage_verdict(2, 1, 1, 1, 1) == -1) (*gp)++; else (*gf)++;
    if (reach_outage_verdict(1, 0, 1, 1, 1) == -1) (*gp)++; else (*gf)++;
    if (reach_outage_verdict(1, 4, 1, 1, 1) == -1) (*gp)++; else (*gf)++;
    if (reach_outage_verdict(1, 2, 6, 1, 1) == -1) (*gp)++; else (*gf)++;
    if (reach_outage_attempts(1, 3, 1, -1, 1) == -1) (*gp)++; else (*gf)++;
    if (reach_outage_attempts(1, 3, 1, 1, 9) == -1) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    /* Law: reachable never silent for all codes 0..5 */
    int law1 = 1;
    for (i64 rc = 0; rc <= 5; rc++) { if (reach_is_silent(1, rc) != 0) law1 = 0; }
    if (law1) (*pp)++; else (*pf)++;
    /* unreachable silence classification */
    if (reach_is_silent(0, 0) == 0) (*pp)++; else (*pf)++;
    if (reach_is_silent(0, 1) == 1) (*pp)++; else (*pf)++;
    if (reach_is_silent(0, 2) == 1) (*pp)++; else (*pf)++;
    if (reach_is_silent(0, 3) == 0) (*pp)++; else (*pf)++;
    if (reach_is_silent(0, 4) == 0) (*pp)++; else (*pf)++;
    if (reach_is_silent(0, 5) == 0) (*pp)++; else (*pf)++;
    /* unknown platform never triggers outage, stops at attempt 1 */
    if (reach_outage_verdict(0, 3, 1, 1, 1) == 0 && reach_outage_attempts(0, 3, 1, 1, 1) == 1) (*pp)++; else (*pf)++;
    if (reach_outage_verdict(0, 1, 2, 2, 2) == 0 && reach_outage_attempts(0, 1, 2, 2, 2) == 1) (*pp)++; else (*pf)++;
    /* req_fail=1 */
    if (reach_outage_verdict(1, 1, 1, 0, 0) == 1 && reach_outage_attempts(1, 1, 1, 0, 0) == 1) (*pp)++; else (*pf)++;
    if (reach_outage_verdict(1, 1, 3, 1, 1) == 0 && reach_outage_attempts(1, 1, 3, 1, 1) == 1) (*pp)++; else (*pf)++;
    /* req_fail=2 */
    if (reach_outage_verdict(1, 2, 1, 2, 0) == 1 && reach_outage_attempts(1, 2, 1, 2, 0) == 2) (*pp)++; else (*pf)++;
    if (reach_outage_verdict(1, 2, 1, 3, 1) == 0 && reach_outage_attempts(1, 2, 1, 3, 1) == 2) (*pp)++; else (*pf)++;
    if (reach_outage_verdict(1, 2, 4, 1, 1) == 0 && reach_outage_attempts(1, 2, 4, 1, 1) == 1) (*pp)++; else (*pf)++;
    /* req_fail=3 */
    if (reach_outage_verdict(1, 3, 1, 2, 1) == 1 && reach_outage_attempts(1, 3, 1, 2, 1) == 3) (*pp)++; else (*pf)++;
    if (reach_outage_verdict(1, 3, 1, 2, 0) == 0 && reach_outage_attempts(1, 3, 1, 2, 0) == 3) (*pp)++; else (*pf)++;
    if (reach_outage_verdict(1, 3, 1, 4, 1) == 0 && reach_outage_attempts(1, 3, 1, 4, 1) == 2) (*pp)++; else (*pf)++;
    if (reach_outage_verdict(1, 3, 0, 1, 1) == 0 && reach_outage_attempts(1, 3, 0, 1, 1) == 1) (*pp)++; else (*pf)++;

    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[5]; for (int i = 0; i < 5; i++) { v[i] = 0; }
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 5; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "silent")) res = (n < 2) ? -1 : reach_is_silent(v[0], v[1]);
        else if (str_eq(mode, "verdict")) res = (n < 5) ? -1 : reach_outage_verdict(v[0], v[1], v[2], v[3], v[4]);
        else if (str_eq(mode, "attempts")) res = (n < 5) ? -1 : reach_outage_attempts(v[0], v[1], v[2], v[3], v[4]);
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
        const char *tag = "tender-provider-reachability-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"tender-provider-reachability", 28);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_TENDER_PROVIDER_REACHABILITY PASS parity=" : "OM_VERIFY_TENDER_PROVIDER_REACHABILITY FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/18 guards=");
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
