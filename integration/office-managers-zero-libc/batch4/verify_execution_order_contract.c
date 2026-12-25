/*
 * verify_execution_order_contract.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-execution-order-contract.mjs (15,896 B)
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
static i64 sourcing_vec(const i64 *v, i64 n) {
    if (n < 11 || !bool_ok(v[0]) || !bool_ok(v[1]) || !bool_ok(v[2]) || !bool_ok(v[3])
        || !bool_ok(v[4]) || v[5] < 0 || v[5] > 2 || !bool_ok(v[6]) || !bool_ok(v[7])
        || !bool_ok(v[8]) || !bool_ok(v[9]) || !bool_ok(v[10])) return -1;
    if (!v[0]) return 1;
    if (!v[1]) return 2;
    if (v[2] || v[3]) return 3;
    if (!v[4]) return 4;
    if (v[5] == 0 || !v[6] || !v[7] || (v[5] == 2 && !v[8]) || !v[9] || !v[10]) return 5;
    return 0;
}
static i64 scope_vec(const i64 *v, i64 n) {
    if (n < 4 || !bool_ok(v[0]) || !bool_ok(v[1]) || !bool_ok(v[2]) || v[3] < 0) return -1;
    if (v[0]) return 0;
    if (v[1]) return v[2] ? 1 : 2;
    return v[3] == 0 ? 1 : 2;
}
static i64 admission_vec(const i64 *v, i64 n) {
    if (n < 8 || !bool_ok(v[0]) || !bool_ok(v[1]) || !bool_ok(v[2]) || v[3] < 0 || v[3] > 2
        || v[4] < 0 || v[5] < 0 || v[5] > 2 || !bool_ok(v[6]) || !bool_ok(v[7])) return -1;
    if (!v[0]) return 2;
    if (v[1])  return 3;
    if (v[2])  return 4;
    if (v[3] != 1) return 5;
    if (v[4] > 0) return 6;
    if (v[5] == 0) return 7;
    if (v[6] && !v[7]) return 8;
    if (v[5] == 2 && !v[7]) return 9;
    return v[7] ? 1 : 0;
}

static int run_guards(i64 *gp, i64 *gf) {
    i64 s2[2] = { 1, 0 };
    i64 b1[11] = { 2,1,0,0,1,1,1,1,1,1,1 };
    i64 b2[11] = { 1,1,0,0,1,3,1,1,1,1,1 };
    i64 sc_bad[4] = { 0,0,0,-1 };
    i64 ad_b1[8] = { 1,0,0,3,0,1,0,0 };
    i64 ad_b2[8] = { 1,0,0,1,-1,1,0,0 };
    i64 ad_b3[8] = { 1,0,0,1,0,3,0,0 };
    if (sourcing_vec(s2, 2) == -1) (*gp)++; else (*gf)++;
    if (sourcing_vec(b1, 11) == -1) (*gp)++; else (*gf)++;
    if (sourcing_vec(b2, 11) == -1) (*gp)++; else (*gf)++;
    if (scope_vec(s2, 2) == -1) (*gp)++; else (*gf)++;
    if (scope_vec(sc_bad, 4) == -1) (*gp)++; else (*gf)++;
    if (admission_vec(s2, 2) == -1) (*gp)++; else (*gf)++;
    if (admission_vec(ad_b1, 8) == -1) (*gp)++; else (*gf)++;
    if (admission_vec(ad_b2, 8) == -1) (*gp)++; else (*gf)++;
    if (admission_vec(ad_b3, 8) == -1) (*gp)++; else (*gf)++;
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
        i64 vals[16], n = 0;
        for (i64 i = 3; i < argc && n < 16; i++) {
            if (!parse_i64(argv[i], &vals[n])) { write_cstr(2, "ERR invalid integer\n"); return 2; }
            n++;
        }
        if (str_eq(argv[2], "sourcing"))  { write_i64_line(1, sourcing_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "scope"))     { write_i64_line(1, scope_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "admission")) { write_i64_line(1, admission_vec(vals, n)); return 0; }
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

    static const i64 SRC[8][12] = {
        {1,1,0,0,1,1,1,1,0,1,1, 0},
        {1,1,0,0,1,2,1,1,1,1,1, 0},
        {0,1,0,0,1,1,1,1,0,1,1, 1},
        {1,0,0,0,1,1,1,1,0,1,1, 2},
        {1,1,1,0,1,1,1,1,0,1,1, 3},
        {1,1,0,0,0,1,1,1,0,1,1, 4},
        {1,1,0,0,1,2,1,1,0,1,1, 5},
        {1,1,0,0,1,0,1,1,0,1,1, 5},
    };
    static const i64 SCOPE[5][5] = {
        {1,0,0,0, 0}, {0,1,1,0, 1}, {0,1,0,0, 2}, {0,0,0,0, 1}, {0,0,0,2, 2},
    };
    static const i64 ADM[10][9] = {
        {1,0,0,1,0,1,0,0, 0}, {1,0,0,1,0,1,1,1, 1}, {0,0,0,1,0,1,0,0, 2},
        {1,1,0,1,0,1,0,0, 3}, {1,0,1,1,0,1,0,0, 4}, {1,0,0,0,0,1,0,0, 5},
        {1,0,0,1,1,1,0,0, 6}, {1,0,0,1,0,0,0,0, 7}, {1,0,0,1,0,1,1,0, 8},
        {1,0,0,1,0,2,0,0, 9},
    };

    i64 sp=0, cp=0, ap=0, gp=0, fail=0;
    for (int i=0;i<8;i++)  { if (sourcing_vec(SRC[i], 11)==SRC[i][11]) sp++; else fail++; }
    for (int i=0;i<5;i++)  { if (scope_vec(SCOPE[i], 4)==SCOPE[i][4]) cp++; else fail++; }
    for (int i=0;i<10;i++) { if (admission_vec(ADM[i], 8)==ADM[i][8]) ap++; else fail++; }
    (void)run_guards(&gp, &fail);

    i64 parity = sp+cp+ap, total = parity+gp;
    static const char SIG[] = "execution-order-contract-zero-libc-v1:src8:scope5:adm10:guards9";
    u8 digest[32], hex[65];
    gs_sha256((const u8 *)SIG, gs_cstr_len(SIG), digest);
    gs_hex_encode(digest, 32, hex); hex[64] = 0;

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
    if (argc >= 2 && str_eq(argv[1], "--json")) {
        (void)gs_arena_append_u8(&g_out, '{');
        emit_kv_str(&g_out, "module", "execution-order-contract", 1);
        emit_kv_str(&g_out, "status", fail==0 ? "PASS" : "FAIL", 1);
        emit_kv_i64(&g_out, "sourcing_passed", sp, 1);
        emit_kv_i64(&g_out, "scope_passed", cp, 1);
        emit_kv_i64(&g_out, "admission_passed", ap, 1);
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
        (void)gs_arena_append_cstr(&g_out, "OM_VERIFY_EXECUTION_ORDER_CONTRACT ");
        (void)gs_arena_append_cstr(&g_out, fail==0 ? "PASS" : "FAIL");
        (void)gs_arena_append_cstr(&g_out, " parity=");
        (void)gs_arena_append_i64_dec(&g_out, parity);
        (void)gs_arena_append_cstr(&g_out, "/23 guards=");
        (void)gs_arena_append_i64_dec(&g_out, gp);
        (void)gs_arena_append_cstr(&g_out, "/9 total=");
        (void)gs_arena_append_i64_dec(&g_out, total);
        (void)gs_arena_append_cstr(&g_out, " failed=");
        (void)gs_arena_append_i64_dec(&g_out, fail);
        (void)gs_arena_append_u8(&g_out, '\n');
    }
    (void)gs_sys_write_all(1, g_out.base, g_out.pos);
    return fail == 0 ? 0 : 1;
}

__asm__(".text\n.global _start\n_start:\n mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %rax, %rdi\n call gs_sys_exit_group\n");
