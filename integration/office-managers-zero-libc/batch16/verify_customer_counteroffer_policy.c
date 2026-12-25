/*
 * verify_customer_counteroffer_policy.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-customer-counteroffer-policy.mjs (10,177 B)
 * Mirrors integration/office-managers/customer-counteroffer-policy.gs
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

static int is_bin(i64 v) { return v == 0 || v == 1; }
static int valid_co(const i64 *v) {
    return (is_bin(v[0]) && is_bin(v[1]) && is_bin(v[2]) && is_bin(v[3]) &&
            is_bin(v[4]) && is_bin(v[5]) && is_bin(v[6]) && is_bin(v[7]) &&
            is_bin(v[8]) && v[9] >= 0 && v[9] <= 3 && is_bin(v[10]));
}
static i64 co_pol(const i64 *v) {
    if (!valid_co(v)) return -1;
    return (v[0] && v[1] && v[2] && v[3] && v[4] && v[5] && v[6]) ? 1 : 0;
}
static i64 co_code(const i64 *v) {
    if (!valid_co(v)) return -1;
    if (v[7] == 0) return 1;
    if (v[8] == 0) return 2;
    if (v[9] == 1) return 0;
    if (v[9] == 2) return (v[10] == 1) ? 0 : 3;
    return 1;
}
static i64 co_can(const i64 *v) {
    if (!valid_co(v)) return -1;
    return (co_pol(v) == 1 && co_code(v) == 0) ? 1 : 0;
}
static i64 co_flags(const i64 *v) {
    if (!valid_co(v)) return -1;
    return (co_pol(v) == 1 ? 1 : 0) + (co_code(v) == 0 ? 2 : 0) + (co_can(v) == 1 ? 4 : 0);
}

static int run_guards(i64 *gp, i64 *gf) {
    const i64 bad0[11] = {2,1,1,1,1,1,1,1,1,1,1};
    const i64 bad1[11] = {1,1,1,1,1,1,1,1,1,4,1};
    const i64 bad2[11] = {1,1,1,1,1,1,1,1,1,-1,1};
    const i64 bad3[11] = {1,-1,1,1,1,1,1,1,1,1,1};
    const i64 bad4[11] = {1,1,1,1,1,1,1,2,1,1,1};
    const i64 bad5[11] = {1,1,1,1,1,1,1,1,-1,1,1};
    const i64 bad6[11] = {1,1,1,1,1,1,1,1,1,2,2};
    const i64 bad7[11] = {1,1,1,1,2,1,1,1,1,1,1};
    if (co_pol(bad0) == -1) (*gp)++; else (*gf)++;
    if (co_code(bad1) == -1) (*gp)++; else (*gf)++;
    if (co_flags(bad2) == -1) (*gp)++; else (*gf)++;
    if (co_can(bad3) == -1) (*gp)++; else (*gf)++;
    if (co_code(bad4) == -1) (*gp)++; else (*gf)++;
    if (co_code(bad5) == -1) (*gp)++; else (*gf)++;
    if (co_code(bad6) == -1) (*gp)++; else (*gf)++;
    if (co_pol(bad7) == -1) (*gp)++; else (*gf)++;

    /* Law 1: missing any safety flag disables policy and blocks proceed */
    const i64 no_book[11] = {1,1,1,1,0,1,1,1,1,1,1};
    if (co_pol(no_book) == 0 && co_can(no_book) == 0) (*gp)++; else (*gf)++;
    /* Law 2: scope mismatch with rows present always returns 2 */
    const i64 bad_scope[11] = {1,1,1,1,1,1,1,1,0,1,1};
    if (co_code(bad_scope) == 2 && co_can(bad_scope) == 0) (*gp)++; else (*gf)++;
    /* Law 3: SENT_VERIFIED with rows & scope match always passes delivery */
    const i64 sent_ok[11] = {0,1,1,1,1,1,1,1,1,1,0};
    if (co_code(sent_ok) == 0) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    /* 1. Policy enablement matrix: 8 * 4 = 32 cases */
    for (int off = -1; off < 7; off++) {
        for (int ds = 0; ds < 4; ds++) {
            i64 v[11] = {1,1,1,1,1,1,1, 1,1, ds, 1};
            if (off >= 0) v[off] = 0;
            i64 exp_pol = (off < 0) ? 1 : 0;
            i64 exp_code = (ds == 1 || ds == 2) ? 0 : 1;
            i64 exp_can = (exp_pol && exp_code == 0) ? 1 : 0;
            i64 exp_flags = exp_pol + (exp_code == 0 ? 2 : 0) + (exp_can ? 4 : 0);
            if (co_pol(v) == exp_pol && co_code(v) == exp_code &&
                co_can(v) == exp_can && co_flags(v) == exp_flags) (*pp)++;
            else (*pf)++;
        }
    }
    /* 2. Full delivery matrix: 2 * 2 * 4 * 2 = 32 cases */
    for (int rows = 0; rows <= 1; rows++) {
        for (int scope = 0; scope <= 1; scope++) {
            for (int ds = 0; ds < 4; ds++) {
                for (int rec = 0; rec <= 1; rec++) {
                    i64 v[11] = {1,1,1,1,1,1,1, rows, scope, ds, rec};
                    i64 exp_code = rows == 0 ? 1 : (scope == 0 ? 2 : (ds == 1 ? 0 : (ds == 2 ? (rec ? 0 : 3) : 1)));
                    i64 exp_can = (exp_code == 0) ? 1 : 0;
                    i64 exp_flags = 1 + (exp_code == 0 ? 2 : 0) + (exp_can ? 4 : 0);
                    if (co_pol(v) == 1 && co_code(v) == exp_code &&
                        co_can(v) == exp_can && co_flags(v) == exp_flags) (*pp)++;
                    else (*pf)++;
                }
            }
        }
    }
    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[11]; for (int i = 0; i < 11; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 11; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (n < 11) res = -1;
        else if (str_eq(mode, "pol")) res = co_pol(v);
        else if (str_eq(mode, "code")) res = co_code(v);
        else if (str_eq(mode, "can")) res = co_can(v);
        else if (str_eq(mode, "flags")) res = co_flags(v);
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
        const char *tag = "customer-counteroffer-policy-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"customer-counteroffer-policy", 28);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_CUSTOMER_COUNTEROFFER_POLICY PASS parity=" : "OM_VERIFY_CUSTOMER_COUNTEROFFER_POLICY FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/64 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/11 total=");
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
