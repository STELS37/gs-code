/*
 * verify_bank_economic_policy.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-bank-economic-policy.mjs (16,305 B)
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

static inline int bool_ok(i64 v) { return v == 0 || v == 1; }
static inline int tri_ok(i64 v)  { return v >= 0 && v <= 2; }
static inline int cost_pair_ok(i64 st, i64 amt) {
    return st >= 0 && st <= 3 && amt >= 0 && amt <= 1000000000L && (st == 3 ? amt >= 0 : amt == 0);
}
static int bank_args_valid(const i64 *v) {
    return bool_ok(v[0]) && tri_ok(v[1]) && cost_pair_ok(v[2], v[3]) && v[4] >= 1 && v[4] <= 1000000000L
        && cost_pair_ok(v[5], v[6]) && v[7] >= 1 && v[7] <= 1000000000L && bool_ok(v[8])
        && tri_ok(v[9]) && tri_ok(v[10]) && tri_ok(v[11]) && tri_ok(v[12]) && tri_ok(v[13]) && tri_ok(v[14]);
}
static i64 unknown_mask_raw(const i64 *v) {
    return (v[1] != 1 ? 1 : 0)
        + (v[2] != 1 && v[2] != 3 ? 2 : 0)
        + (v[5] != 1 && v[5] != 3 ? 4 : 0)
        + (v[9] != 1 ? 8 : 0)
        + (v[10] != 1 ? 16 : 0)
        + (v[11] != 1 ? 32 : 0)
        + (v[12] != 1 ? 64 : 0)
        + (v[13] != 1 ? 128 : 0)
        + (v[14] != 1 ? 256 : 0);
}
static i64 fit_classify_vec(const i64 *v, i64 n) {
    if (n < 15 || !bank_args_valid(v)) return -1;
    if (v[0] == 1 || v[1] == 2 || v[2] == 2 || (v[2] == 3 && v[3] > v[4])
        || v[5] == 2 || (v[5] == 3 && v[6] > v[7]) || v[8] == 1) return 3;
    if (v[9] == 2 || v[10] == 2) return 2;
    if (v[11] == 2 || v[12] == 2 || v[13] == 2 || v[14] == 2) return 3;
    return unknown_mask_raw(v) > 0 ? 1 : 0;
}
static i64 cls_to_delta(i64 cls) {
    if (cls == 0) return 35;
    if (cls == 1) return -60;
    if (cls == 2) return -200;
    if (cls == 3) return -1000;
    return -1;
}
static i64 umask_vec(const i64 *v, i64 n) {
    if (n < 15 || !bank_args_valid(v)) return -1;
    if (fit_classify_vec(v, n) >= 2) return -2;
    return unknown_mask_raw(v);
}
static i64 app_fit_vec(const i64 *v, i64 n) {
    if (n < 21 || !bool_ok(v[0]) || !bool_ok(v[1]) || !tri_ok(v[2]) || !tri_ok(v[3])
        || !tri_ok(v[4]) || !tri_ok(v[5]) || !bank_args_valid(v + 6)) return -1;
    if (v[0] == 0 || v[1] == 0) return 1;
    if (v[2] == 2 || v[3] == 2 || v[4] == 1 || v[5] == 1) return 3;
    i64 bc = fit_classify_vec(v + 6, 15);
    if (bc >= 2) return bc;
    if (v[2] != 1 || v[3] != 1 || v[4] != 2 || v[5] != 2) return 1;
    return bc;
}
static i64 locked_bal_vec(const i64 *v, i64 n) {
    if (n < 3 || !bool_ok(v[0]) || v[1] < 0 || v[1] > 1000000000L || !bool_ok(v[2])
        || (v[0] == 0 && v[1] != 0)) return -1;
    return (v[0] == 1 && v[2] == 0 && v[1] >= 1000000L) ? 1 : 0;
}

static int run_guards(i64 *gp, i64 *gf) {
    i64 s2[2] = { 0, 1 };
    i64 bad_cost[15] = { 0,1,1,500,10000,1,0,5000,0,1,1,1,1,1,1 };
    i64 bad_cap[15]  = { 0,1,1,0,0,1,0,5000,0,1,1,1,1,1,1 };
    i64 bad_tri[15]  = { 0,3,1,0,10000,1,0,5000,0,1,1,1,1,1,1 };
    i64 reject_u[15] = { 1,1,1,0,10000,1,0,5000,0,1,1,1,1,1,1 };
    i64 lb_bad[3]    = { 0,500,0 };
    i64 app_bad[21]  = { 2,1,1,1,2,2, 0,1,1,0,10000,1,0,5000,0,1,1,1,1,1,1 };
    if (fit_classify_vec(s2, 2) == -1) (*gp)++; else (*gf)++;
    if (fit_classify_vec(bad_cost, 15) == -1) (*gp)++; else (*gf)++;
    if (fit_classify_vec(bad_cap, 15) == -1) (*gp)++; else (*gf)++;
    if (fit_classify_vec(bad_tri, 15) == -1) (*gp)++; else (*gf)++;
    if (umask_vec(reject_u, 15) == -2) (*gp)++; else (*gf)++;
    if (cls_to_delta(fit_classify_vec(bad_cost, 15)) == -1) (*gp)++; else (*gf)++;
    if (locked_bal_vec(s2, 2) == -1) (*gp)++; else (*gf)++;
    if (locked_bal_vec(lb_bad, 3) == -1) (*gp)++; else (*gf)++;
    if (app_fit_vec(s2, 2) == -1) (*gp)++; else (*gf)++;
    if (app_fit_vec(app_bad, 21) == -1) (*gp)++; else (*gf)++;
    return (*gf == 0) ? 0 : 1;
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
        i64 vals[24], n = 0;
        for (i64 i = 3; i < argc && n < 24; i++) {
            if (!parse_i64(argv[i], &vals[n])) { write_cstr(2, "ERR invalid integer\n"); return 2; }
            n++;
        }
        if (str_eq(argv[2], "fit"))    { write_i64_line(1, fit_classify_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "delta"))  { write_i64_line(1, cls_to_delta(fit_classify_vec(vals, n))); return 0; }
        if (str_eq(argv[2], "umask"))  { write_i64_line(1, umask_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "app"))    { write_i64_line(1, app_fit_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "locked")) { write_i64_line(1, locked_bal_vec(vals, n)); return 0; }
        write_cstr(2, "ERR unknown eval target\n"); return 2;
    }
    if (argc >= 2 && str_eq(argv[1], "--self-test-negative")) {
        i64 gp = 0, gf = 0; int rc = run_guards(&gp, &gf);
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        (void)gs_arena_append_cstr(&g_out, "NEGATIVE_GUARDS passed=");
        (void)gs_arena_append_i64_dec(&g_out, gp);
        (void)gs_arena_append_cstr(&g_out, " failed=");
        (void)gs_arena_append_i64_dec(&g_out, gf);
        (void)gs_arena_append_u8(&g_out, '\n');
        (void)gs_sys_write_all(1, g_out.base, g_out.pos);
        return rc;
    }

    static const i64 FIT[10][17] = {
        {0,1,1,0,10000,1,0,5000,0,1,1,1,1,1,1, 0,   35},
        {0,1,3,5000,10000,3,5000,5000,0,1,1,1,1,1,1, 0, 35},
        {0,0,1,0,10000,1,0,5000,0,1,1,1,1,1,1, 1,  -60},
        {0,1,1,0,10000,1,0,5000,0,2,1,1,1,1,1, 2, -200},
        {0,1,1,0,10000,1,0,5000,0,1,2,1,1,1,1, 2, -200},
        {1,1,1,0,10000,1,0,5000,0,1,1,1,1,1,1, 3,-1000},
        {0,1,3,10001,10000,1,0,5000,0,1,1,1,1,1,1, 3,-1000},
        {0,1,1,0,10000,3,5001,5000,0,1,1,1,1,1,1, 3,-1000},
        {0,1,1,0,10000,1,0,5000,1,1,1,1,1,1,1, 3,-1000},
        {0,1,1,0,10000,1,0,5000,0,1,1,2,1,1,1, 3,-1000},
    };
    static const i64 LB[4][4] = {
        {1,1000000,0,1}, {1,999999,0,0}, {1,2000000,1,0}, {0,0,0,0},
    };
    static const i64 APP[4][22] = {
        {1,1,1,1,2,2, 0,1,1,0,10000,1,0,5000,0,1,1,1,1,1,1, 0},
        {0,1,1,1,2,2, 0,1,1,0,10000,1,0,5000,0,1,1,1,1,1,1, 1},
        {1,1,1,1,1,2, 0,1,1,0,10000,1,0,5000,0,1,1,1,1,1,1, 3},
        {1,1,0,1,2,2, 0,1,1,0,10000,1,0,5000,0,1,1,1,1,1,1, 1},
    };

    i64 fp=0, lp=0, ap=0, gp=0, fail=0;
    for (int i=0;i<10;i++) {
        i64 c = fit_classify_vec(FIT[i], 15);
        if (c == FIT[i][15] && cls_to_delta(c) == FIT[i][16]) fp++; else fail++;
    }
    for (int i=0;i<4;i++) { if (locked_bal_vec(LB[i], 3) == LB[i][3]) lp++; else fail++; }
    for (int i=0;i<4;i++) { if (app_fit_vec(APP[i], 21) == APP[i][21]) ap++; else fail++; }
    (void)run_guards(&gp, &fail);

    i64 parity = fp+lp+ap, total = parity+gp;
    static const char SIG[] = "bank-economic-policy-zero-libc-v1:fit10:lb4:app4:guards10";
    u8 digest[32], hex[65];
    gs_sha256((const u8 *)SIG, gs_cstr_len(SIG), digest);
    gs_hex_encode(digest, 32, hex); hex[64] = 0;

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
    if (argc >= 2 && str_eq(argv[1], "--json")) {
        (void)gs_arena_append_u8(&g_out, '{');
        emit_kv_str(&g_out, "module", "bank-economic-policy", 1);
        emit_kv_str(&g_out, "status", fail==0 ? "PASS" : "FAIL", 1);
        emit_kv_i64(&g_out, "fit_passed", fp, 1);
        emit_kv_i64(&g_out, "locked_passed", lp, 1);
        emit_kv_i64(&g_out, "app_passed", ap, 1);
        emit_kv_i64(&g_out, "parity_passed", parity, 1);
        emit_kv_i64(&g_out, "guards_passed", gp, 1);
        emit_kv_i64(&g_out, "total_passed", total, 1);
        emit_kv_i64(&g_out, "failed", fail, 1);
        emit_kv_str(&g_out, "suite_sha256", (const char *)hex, 0);
        (void)gs_arena_append_u8(&g_out, '}');
        if (gs_json_validate_strict(g_out.base, g_out.pos, &g_jscratch) != 0) {
            write_cstr(2, "ERR strict JSON validation failed\n"); return 3;
        }
        (void)gs_arena_append_u8(&g_out, '\n');
    } else {
        (void)gs_arena_append_cstr(&g_out, "OM_VERIFY_BANK_ECONOMIC_POLICY ");
        (void)gs_arena_append_cstr(&g_out, fail==0 ? "PASS" : "FAIL");
        (void)gs_arena_append_cstr(&g_out, " parity=");
        (void)gs_arena_append_i64_dec(&g_out, parity);
        (void)gs_arena_append_cstr(&g_out, "/18 guards=");
        (void)gs_arena_append_i64_dec(&g_out, gp);
        (void)gs_arena_append_cstr(&g_out, "/10 total=");
        (void)gs_arena_append_i64_dec(&g_out, total);
        (void)gs_arena_append_cstr(&g_out, " failed=");
        (void)gs_arena_append_i64_dec(&g_out, fail);
        (void)gs_arena_append_u8(&g_out, '\n');
    }
    (void)gs_sys_write_all(1, g_out.base, g_out.pos);
    return fail == 0 ? 0 : 1;
}

__asm__(".text\n.global _start\n_start:\n mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %rax, %rdi\n call gs_sys_exit_group\n");
