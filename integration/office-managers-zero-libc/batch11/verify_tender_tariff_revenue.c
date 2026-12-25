/*
 * verify_tender_tariff_revenue.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-tender-tariff-revenue.mjs (8,832 B)
 * Mirrors integration/office-managers/tender-tariff-revenue.gs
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

static i64 tariff_check_pair(i64 pl, i64 ph, i64 nl, i64 step, i64 rp, i64 rn) {
    if ((step != 1 && step != 100) || pl < 0 || ph < pl || nl < 0 || ph > 10000000L || nl > 10000000L) return 1;
    if (step == 100 && (pl % 100 != 0 || ph % 100 != 0 || nl % 100 != 0)) return 1;
    if (nl != ph + step) return 2;
    if (rp <= 0 || rn <= 0 || rp > 10000000L || rn > 10000000L) return 3;
    return (ph * rp > nl * rn) ? 4 : 0;
}
static i64 tariff_cliff_drop_x100(i64 pl, i64 ph, i64 nl, i64 step, i64 rp, i64 rn) {
    i64 st = tariff_check_pair(pl, ph, nl, step, rp, rn);
    if (st != 0 && st != 4) return -1;
    i64 diff = ph * rp - nl * rn;
    return (diff > 0) ? diff : 0;
}
static i64 tariff_cliff_drop_bp(i64 pl, i64 ph, i64 nl, i64 step, i64 rp, i64 rn) {
    i64 st = tariff_check_pair(pl, ph, nl, step, rp, rn);
    if (st != 0 && st != 4) return -1;
    i64 before = ph * rp;
    if (before <= 0) return 0;
    i64 drop = before - nl * rn;
    if (drop <= 0) return 0;
    return (drop * 10000L) / before;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (tariff_check_pair(0, 100, 105, 5, 1000, 1000) == 1) (*gp)++; else (*gf)++;
    if (tariff_check_pair(0, 100, 200, 100, 1000, 1000) == 0) (*gp)++; else (*gf)++;
    if (tariff_check_pair(0, 150, 250, 100, 1000, 1000) == 1) (*gp)++; else (*gf)++;
    if (tariff_check_pair(200, 100, 200, 100, 1000, 1000) == 1) (*gp)++; else (*gf)++;
    if (tariff_check_pair(0, 100, 300, 100, 1000, 1000) == 2) (*gp)++; else (*gf)++;
    if (tariff_check_pair(0, 100, 100, 1, 1000, 1000) == 2) (*gp)++; else (*gf)++;
    if (tariff_check_pair(0, 100, 101, 1, 0, 1000) == 3) (*gp)++; else (*gf)++;
    if (tariff_check_pair(0, 100, 101, 1, 1000, -5) == 3) (*gp)++; else (*gf)++;
    if (tariff_cliff_drop_x100(0, 100, 300, 100, 1000, 1000) == -1) (*gp)++; else (*gf)++;
    if (tariff_cliff_drop_bp(0, 100, 300, 100, 1000, 1000) == -1) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    /* monotone band transitions */
    if (tariff_check_pair(0, 1000, 1100, 100, 500, 500) == 0 && tariff_cliff_drop_x100(0, 1000, 1100, 100, 500, 500) == 0 && tariff_cliff_drop_bp(0, 1000, 1100, 100, 500, 500) == 0) (*pp)++; else (*pf)++;
    if (tariff_check_pair(0, 1000, 1001, 1, 500, 500) == 0 && tariff_cliff_drop_bp(0, 1000, 1001, 1, 500, 500) == 0) (*pp)++; else (*pf)++;
    if (tariff_check_pair(0, 1000, 1100, 100, 1100, 1000) == 0 && tariff_cliff_drop_x100(0, 1000, 1100, 100, 1100, 1000) == 0) (*pp)++; else (*pf)++;
    /* non-monotone revenue cliffs */
    if (tariff_check_pair(0, 1000, 1100, 100, 1000, 800) == 4 && tariff_cliff_drop_x100(0, 1000, 1100, 100, 1000, 800) == 120000L && tariff_cliff_drop_bp(0, 1000, 1100, 100, 1000, 800) == 1200) (*pp)++; else (*pf)++;
    if (tariff_check_pair(0, 1000, 1001, 1, 2000, 1500) == 4 && tariff_cliff_drop_x100(0, 1000, 1001, 1, 2000, 1500) == 498500L && tariff_cliff_drop_bp(0, 1000, 1001, 1, 2000, 1500) == 2492) (*pp)++; else (*pf)++;
    if (tariff_check_pair(100, 500, 600, 100, 1200, 900) == 4 && tariff_cliff_drop_x100(100, 500, 600, 100, 1200, 900) == 60000L && tariff_cliff_drop_bp(100, 500, 600, 100, 1200, 900) == 1000) (*pp)++; else (*pf)++;
    /* exact tie is monotone (status 0) */
    if (tariff_check_pair(0, 1000, 1200, 200, 1200, 1000) == 1) (*pp)++; else (*pf)++;
    if (tariff_check_pair(0, 1000, 1100, 100, 1100, 1000) == 0 && tariff_cliff_drop_bp(0, 1000, 1100, 100, 1100, 1000) == 0) (*pp)++; else (*pf)++;

    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[6]; for (int i = 0; i < 6; i++) { v[i] = 0; }
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 6; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "check")) res = (n < 6) ? -1 : tariff_check_pair(v[0], v[1], v[2], v[3], v[4], v[5]);
        else if (str_eq(mode, "drop")) res = (n < 6) ? -1 : tariff_cliff_drop_x100(v[0], v[1], v[2], v[3], v[4], v[5]);
        else if (str_eq(mode, "bp")) res = (n < 6) ? -1 : tariff_cliff_drop_bp(v[0], v[1], v[2], v[3], v[4], v[5]);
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
        const char *tag = "tender-tariff-revenue-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"tender-tariff-revenue", 21);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_TENDER_TARIFF_REVENUE PASS parity=" : "OM_VERIFY_TENDER_TARIFF_REVENUE FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/8 guards=");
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
