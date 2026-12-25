/*
 * verify_stage_guard.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-stage-guard.mjs (11,501 B)
 * Mirrors integration/office-managers/stage-guard.gs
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

static i64 is_bin(i64 v) { return (v == 0 || v == 1) ? 1 : 0; }

static i64 shadow_prereq_mask(i64 g0, i64 g1, i64 g2) {
    if (!is_bin(g0) || !is_bin(g1) || !is_bin(g2)) return -1;
    return (1 - g0) + (1 - g1) * 2 + (1 - g2) * 4;
}
static i64 post_g5_blocker_mask(const i64 v[13]) {
    for (int i = 0; i < 13; i++) {
        if (!is_bin(v[i])) return -1;
    }
    i64 m = (1 - v[0]) + (1 - v[1]) * 2 + (1 - v[2]) * 4 +
            (1 - v[3]) * 8 + (1 - v[4]) * 16 + (1 - v[5]) * 32;
    if (v[6] == 0) m += 64;
    if (v[6] == 1 && v[7] == 0) m += 128;
    if (v[6] == 1 && v[8] == 0) m += 256;
    if (v[9] == 0 || v[10] == 0) m += 512;
    if (v[11] == 1 || v[12] == 1) m += 1024;
    return m;
}
static i64 stage_guard_mode(const i64 v[15]) {
    if (!is_bin(v[0]) || !is_bin(v[14])) return -1;
    i64 bm = post_g5_blocker_mask(v + 1);
    if (bm < 0) return -1;
    if (v[0] == 1) return (bm == 0) ? 2 : 3;
    return (v[1] == 1 && v[2] == 1 && v[3] == 1 && v[14] == 1) ? 1 : 0;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (shadow_prereq_mask(2, 1, 1) == -1) (*gp)++; else (*gf)++;
    if (shadow_prereq_mask(1, -1, 1) == -1) (*gp)++; else (*gf)++;
    i64 bad_post[13] = {1,1,1,1,1,1,1,1,1,1,1,0,2};
    if (post_g5_blocker_mask(bad_post) == -1) (*gp)++; else (*gf)++;
    i64 bad_mode1[15] = {2,1,1,1,1,1,1,1,1,1,1,1,0,0,1};
    i64 bad_mode2[15] = {1,1,1,1,1,1,1,1,1,1,1,1,0,0,-1};
    if (stage_guard_mode(bad_mode1) == -1) (*gp)++; else (*gf)++;
    if (stage_guard_mode(bad_mode2) == -1) (*gp)++; else (*gf)++;
    /* Law checks */
    if (shadow_prereq_mask(1, 1, 1) == 0) (*gp)++; else (*gf)++;
    i64 ok_mode[15] = {1,1,1,1,1,1,1,1,1,1,1,1,0,0,1};
    i64 mv = stage_guard_mode(ok_mode);
    if (mv >= 0 && mv <= 3 && mv == 2) (*gp)++; else (*gf)++;
    if (shadow_prereq_mask(0, 0, 0) == 7) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    for (i64 g0 = 0; g0 <= 1; g0++) {
        for (i64 g1 = 0; g1 <= 1; g1++) {
            for (i64 g2 = 0; g2 <= 1; g2++) {
                i64 exp = (1 - g0) + (1 - g1) * 2 + (1 - g2) * 4;
                if (shadow_prereq_mask(g0, g1, g2) == exp) (*pp)++; else (*pf)++;
            }
        }
    }
    const i64 post[15][13] = {
        {1,1,1,1,1,1,1,1,1,1,1,0,0},
        {0,1,1,1,1,1,1,1,1,1,1,0,0},
        {1,0,1,1,1,1,1,1,1,1,1,0,0},
        {1,1,0,1,1,1,1,1,1,1,1,0,0},
        {1,1,1,0,1,1,1,1,1,1,1,0,0},
        {1,1,1,1,0,1,1,1,1,1,1,0,0},
        {1,1,1,1,1,0,1,1,1,1,1,0,0},
        {1,1,1,1,1,1,0,0,0,1,1,0,0},
        {1,1,1,1,1,1,1,0,1,1,1,0,0},
        {1,1,1,1,1,1,1,1,0,1,1,0,0},
        {1,1,1,1,1,1,1,1,1,0,1,0,0},
        {1,1,1,1,1,1,1,1,1,1,0,0,0},
        {1,1,1,1,1,1,1,1,1,1,1,1,0},
        {1,1,1,1,1,1,1,1,1,1,1,0,1},
        {0,0,0,0,0,0,0,0,0,0,0,1,1},
    };
    const i64 pexp[15] = {0,1,2,4,8,16,32,64,128,256,512,512,1024,1024,1663};
    for (int i = 0; i < 15; i++) {
        if (post_g5_blocker_mask(post[i]) == pexp[i]) (*pp)++; else (*pf)++;
    }
    const i64 modes[7][15] = {
        {1,1,1,1,1,1,1,1,1,1,1,1,0,0,0},
        {1,1,1,1,1,1,0,1,1,1,1,1,0,0,1},
        {1,1,1,1,1,1,1,1,0,1,1,1,0,0,1},
        {0,1,1,1,0,0,0,1,1,1,1,1,0,0,1},
        {0,1,1,1,0,0,0,1,1,1,1,1,0,0,0},
        {0,1,0,1,0,0,0,1,1,1,1,1,0,0,1},
        {0,0,0,0,0,0,0,0,0,0,0,0,0,0,0},
    };
    const i64 mexp[7] = {2, 3, 3, 1, 0, 0, 0};
    for (int i = 0; i < 7; i++) {
        if (stage_guard_mode(modes[i]) == mexp[i]) (*pp)++; else (*pf)++;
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
        if (str_eq(mode, "prereq")) res = (n < 3) ? -1 : shadow_prereq_mask(v[0], v[1], v[2]);
        else if (str_eq(mode, "post")) res = (n < 13) ? -1 : post_g5_blocker_mask(v);
        else if (str_eq(mode, "mode")) res = (n < 15) ? -1 : stage_guard_mode(v);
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
        const char *tag = "stage-guard-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"stage-guard", 11);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_STAGE_GUARD PASS parity=" : "OM_VERIFY_STAGE_GUARD FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/30 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/8 total=");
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
