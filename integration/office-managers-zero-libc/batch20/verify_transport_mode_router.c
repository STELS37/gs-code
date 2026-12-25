/*
 * verify_transport_mode_router.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-transport-mode-router.mjs (10,038 B)
 * Mirrors integration/office-managers/transport-mode-router.gs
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

static int mode_is_physical(i64 m) { return m == 1 || m == 2 || m == 4 || m == 8 || m == 16; }
static int cc_len_valid(i64 l) { return l == 0 || l == 2 || l == 3; }
static i64 resolve_mask_to_mode(i64 mask) {
    if (mask <= 0) return 0;
    return mode_is_physical(mask) ? mask : 32;
}
static i64 validate_leg(i64 seq, i64 mode, i64 occ, i64 dcc) {
    if (seq <= 0 || seq > 1000000) return -3;
    if (!mode_is_physical(mode)) return -2;
    if (!cc_len_valid(occ) || !cc_len_valid(dcc)) return -5;
    return 0;
}
static i64 route_legs_mask(const i64 *req, i64 len) {
    if (len < 1) return -1;
    i64 n = req[0];
    if (n <= 0 || n > 4 || len < 1 + n * 4) return -1;
    i64 mask = 0;
    i64 seqs[4];
    for (i64 i = 0; i < n; i++) {
        i64 s = req[1 + i * 4];
        i64 m = req[2 + i * 4];
        i64 o = req[3 + i * 4];
        i64 d = req[4 + i * 4];
        i64 err = validate_leg(s, m, o, d);
        if (err != 0) return err;
        for (i64 j = 0; j < i; j++) {
            if (seqs[j] == s) return -4;
        }
        seqs[i] = s;
        mask |= m;
    }
    return mask;
}
static i64 route_legs_mode(const i64 *req, i64 len) {
    i64 mask = route_legs_mask(req, len);
    return mask < 0 ? mask : resolve_mask_to_mode(mask);
}
static i64 classify_service_mode(const i64 f[7]) {
    for (int i = 0; i < 7; i++) {
        if (f[i] != 0 && f[i] != 1) return -1;
    }
    if (f[0] == 1) return 32;
    i64 mask = f[1] * 1 + f[2] * 2 + f[3] * 4 + f[4] * 8 + f[5] * 16;
    return resolve_mask_to_mode(mask);
}

static int run_guards(i64 *gp, i64 *gf) {
    i64 z[1] = {0};
    i64 over[1] = {5};
    i64 trunc[5] = {2, 1, 1, 2, 2};
    i64 bad_m[5] = {1, 1, 3, 2, 2};
    i64 bad_s[5] = {1, 0, 1, 2, 2};
    i64 dup_s[9] = {2, 1, 1, 2, 2, 1, 2, 2, 2};
    i64 bad_c1[5] = {1, 1, 1, 1, 2};
    i64 bad_c4[5] = {1, 1, 1, 2, 4};
    i64 bad_f[7] = {2, 0, 0, 0, 0, 0, 0};
    if (route_legs_mask(z, 1) == -1 && route_legs_mode(z, 1) == -1) (*gp)++; else (*gf)++;
    if (route_legs_mask(over, 1) == -1 && route_legs_mode(over, 1) == -1) (*gp)++; else (*gf)++;
    if (route_legs_mask(trunc, 5) == -1 && route_legs_mode(trunc, 5) == -1) (*gp)++; else (*gf)++;
    if (route_legs_mask(bad_m, 5) == -2 && route_legs_mode(bad_m, 5) == -2) (*gp)++; else (*gf)++;
    if (route_legs_mask(bad_s, 5) == -3 && route_legs_mode(bad_s, 5) == -3) (*gp)++; else (*gf)++;
    if (route_legs_mask(dup_s, 9) == -4 && route_legs_mode(dup_s, 9) == -4) (*gp)++; else (*gf)++;
    if (route_legs_mask(bad_c1, 5) == -5 && route_legs_mode(bad_c1, 5) == -5) (*gp)++; else (*gf)++;
    if (route_legs_mask(bad_c4, 5) == -5 && route_legs_mode(bad_c4, 5) == -5) (*gp)++; else (*gf)++;
    if (classify_service_mode(bad_f) == -1) (*gp)++; else (*gf)++;
    /* Law checks */
    i64 geo[7] = {0,0,0,0,0,0,1};
    if (classify_service_mode(geo) == 0) (*gp)++; else (*gf)++;
    i64 mul[7] = {1,1,0,0,0,0,0};
    if (classify_service_mode(mul) == 32) (*gp)++; else (*gf)++;
    if (resolve_mask_to_mode(3) == 32 && resolve_mask_to_mode(16) == 16) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    i64 l0[] = {1, 1,1,2,2};
    i64 l1[] = {1, 1,2,2,2};
    i64 l2[] = {1, 1,4,2,3};
    i64 l3[] = {1, 1,8,0,0};
    i64 l4[] = {1, 1,16,0,0};
    i64 l5[] = {2, 1,1,2,2, 2,1,2,2};
    i64 l6[] = {2, 3,2,2,2, 1,1,2,2};
    i64 l7[] = {3, 10,1,0,0, 20,8,0,0, 30,16,0,0};
    const i64 *legs[8] = {l0,l1,l2,l3,l4,l5,l6,l7};
    const i64 llens[8] = {5,5,5,5,5,9,9,13};
    const i64 lmasks[8] = {1,2,4,8,16,1,3,25};
    const i64 lmodes[8] = {1,2,4,8,16,1,32,32};
    for (int i = 0; i < 8; i++) {
        if (route_legs_mask(legs[i], llens[i]) == lmasks[i]) (*pp)++; else (*pf)++;
        if (route_legs_mode(legs[i], llens[i]) == lmodes[i]) (*pp)++; else (*pf)++;
    }
    const i64 svc[10][8] = {
        {0,0,0,0,0,0,1,  0},
        {1,0,0,0,0,0,0, 32},
        {1,1,0,0,0,0,0, 32},
        {0,1,0,0,0,0,0,  1},
        {0,0,1,0,0,0,0,  2},
        {0,0,0,1,0,0,0,  4},
        {0,0,0,0,1,0,0,  8},
        {0,0,0,0,0,1,0, 16},
        {0,1,0,0,1,0,0, 32},
        {0,0,0,0,0,0,0,  0},
    };
    for (int i = 0; i < 10; i++) {
        if (classify_service_mode(svc[i]) == svc[i][7]) (*pp)++; else (*pf)++;
    }
    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[20]; for (int i = 0; i < 20; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 20; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "mask")) res = route_legs_mask(v, n);
        else if (str_eq(mode, "mode")) res = route_legs_mode(v, n);
        else if (str_eq(mode, "service")) res = (n < 7) ? -1 : classify_service_mode(v);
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
        const char *tag = "transport-mode-router-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"transport-mode-router", 21);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_TRANSPORT_MODE_ROUTER PASS parity=" : "OM_VERIFY_TRANSPORT_MODE_ROUTER FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/26 guards=");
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
