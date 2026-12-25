/*
 * verify_decision_effort.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-decision-effort.mjs (12,722 B)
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

static inline int is_bool(i64 v) { return v == 0 || v == 1; }
static i64 eff_validate(const i64 *r, i64 n) {
    if (n < 16) return -1;
    if (!is_bool(r[0]) || !is_bool(r[1]) || !is_bool(r[2]) || !is_bool(r[7])
        || !is_bool(r[8]) || !is_bool(r[9]) || !is_bool(r[10]) || !is_bool(r[11])
        || !is_bool(r[12]) || !is_bool(r[13]) || !is_bool(r[14]) || !is_bool(r[15])) return -1;
    if (r[3] < 0 || r[3] > 3 || r[4] < 0 || r[4] > 4 || r[5] < 0 || r[5] > 5 || r[6] < 0 || r[6] > 5) return -1;
    if (r[13] == 1) return -2;
    if (r[14] == 1) return -3;
    if (r[15] == 1) return -4;
    return 0;
}
static i64 eff_tier(const i64 *r, i64 n) {
    i64 v = eff_validate(r, n);
    if (v != 0) return v;
    int raw = (r[1] == 1 || r[4] == 1);
    int unit_mm = (r[5] > 0 && r[6] > 0 && r[5] != r[6]);
    int deep = unit_mm || r[7] == 1 || r[8] == 1 || r[9] == 1 || r[10] == 1 || r[11] == 1;
    if (r[2] == 1 || raw) return 3;
    if (r[0] == 1) return 1;
    if (r[3] == 1) return 0;
    if (r[3] == 3) return 1;
    if (r[4] == 2) return 1;
    if (deep) return 2;
    if (r[12] == 1 || r[4] == 3) return 1;
    return 0;
}
static i64 eff_step(const i64 *r, i64 n) {
    i64 v = eff_validate(r, n);
    if (v != 0) return v;
    int raw = (r[1] == 1 || r[4] == 1);
    int unit_mm = (r[5] > 0 && r[6] > 0 && r[5] != r[6]);
    int deep = unit_mm || r[7] == 1 || r[8] == 1 || r[9] == 1 || r[10] == 1 || r[11] == 1;
    if (r[2] == 1 || raw) return 6;
    if (r[0] == 1) return 3;
    if (r[3] == 1) return 1;
    if (r[3] == 3) return 3;
    if (r[4] == 2) return 4;
    if (deep) return 5;
    if (r[12] == 1 || r[4] == 3) return 2;
    return 0;
}
static i64 eff_mask(const i64 *r, i64 n) {
    i64 v = eff_validate(r, n);
    if (v != 0) return v;
    int raw = (r[1] == 1 || r[4] == 1);
    int unit_mm = (r[5] > 0 && r[6] > 0 && r[5] != r[6]);
    int deep = unit_mm || r[7] == 1 || r[8] == 1 || r[9] == 1 || r[10] == 1 || r[11] == 1;
    if (r[2] == 1 || raw) return (r[2] == 1 ? 1 : 2) + (r[0] == 1 ? 4 : 0);
    if (r[0] == 1) return 4;
    if (r[3] == 1) return 8;
    if (r[3] == 3) return 16;
    if (r[4] == 2) return 32;
    if (deep) {
        return (unit_mm ? 64 : 0) + (r[7] == 1 ? 128 : 0) + (r[8] == 1 ? 256 : 0)
             + (r[9] == 1 ? 512 : 0) + (r[10] == 1 ? 1024 : 0) + (r[11] == 1 ? 2048 : 0);
    }
    if (r[12] == 1 || r[4] == 3) return 4096;
    return 8192;
}

static int run_guards(i64 *gp, i64 *gf) {
    i64 s4[4] = { 0,0,0,0 };
    i64 bad_b[16] = { 2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0 };
    i64 bad_k[16] = { 0,0,0,4,0,0,0,0,0,0,0,0,0,0,0,0 };
    i64 bad_u[16] = { 0,0,0,0,0,6,0,0,0,0,0,0,0,0,0,0 };
    i64 f_send[16] = { 0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0 };
    i64 f_mod[16]  = { 0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0 };
    i64 f_auto[16] = { 0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1 };
    if (eff_tier(s4, 4) == -1) (*gp)++; else (*gf)++;
    if (eff_tier(bad_b, 16) == -1) (*gp)++; else (*gf)++;
    if (eff_tier(bad_k, 16) == -1) (*gp)++; else (*gf)++;
    if (eff_tier(bad_u, 16) == -1) (*gp)++; else (*gf)++;
    if (eff_tier(f_send, 16) == -2) (*gp)++; else (*gf)++;
    if (eff_step(f_mod, 16) == -3) (*gp)++; else (*gf)++;
    if (eff_mask(f_auto, 16) == -4) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *cp, i64 *gp, i64 *pf) {
    struct { i64 v[16]; i64 et, es, em; } cases[] = {
        { {0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0}, 0, 0, 8192 },
        { {0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0}, 1, 2, 4096 },
        { {0,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0}, 1, 2, 4096 },
        { {0,0,0,0,0,1,2,0,0,0,0,0,0,0,0,0}, 2, 5, 64 },
        { {0,0,0,0,0,0,0,1,1,1,1,1,0,0,0,0}, 2, 5, 3968 },
        { {0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0}, 1, 4, 32 },
        { {0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0}, 1, 3, 16 },
        { {0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0}, 0, 1, 8 },
        { {1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0}, 1, 3, 4 },
        { {0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0}, 3, 6, 2 },
        { {1,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0}, 3, 6, 5 },
    };
    for (u64 i=0; i<sizeof(cases)/sizeof(cases[0]); i++) {
        if (eff_tier(cases[i].v, 16) == cases[i].et
            && eff_step(cases[i].v, 16) == cases[i].es
            && eff_mask(cases[i].v, 16) == cases[i].em) (*cp)++; else (*pf)++;
    }
    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[16]; for (int i=0;i<16;i++) { v[i]=0; }
        i64 n = argc - 3;
        for (i64 i=0; i<n && i<16; i++) {
            if (!parse_i64(argv[3+i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "tier")) res = eff_tier(v, n);
        else if (str_eq(mode, "step")) res = eff_step(v, n);
        else if (str_eq(mode, "mask")) res = eff_mask(v, n);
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
    i64 cp = 0, gp = 0, pf = 0;
    int ok = run_suite(&cp, &gp, &pf);
    i64 total = cp + gp;
    if (argc == 2 && str_eq(argv[1], "--json")) {
        const char *tag = "decision-effort-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"decision-effort", 15);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_DECISION_EFFORT PASS cases=" : "OM_VERIFY_DECISION_EFFORT FAIL cases=");
    (void)gs_arena_append_i64_dec(&g_out, cp); (void)gs_arena_append_cstr(&g_out, "/11 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/7 total=");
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
