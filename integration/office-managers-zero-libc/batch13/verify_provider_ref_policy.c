/*
 * verify_provider_ref_policy.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-provider-ref-policy.mjs (7,936 B)
 * Mirrors integration/office-managers/provider-ref-policy.gs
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

static int valid_inputs(i64 has_ref, i64 host_kind, i64 ch, i64 has_native) {
    return (has_ref >= 0 && has_ref <= 1 &&
            host_kind >= 0 && host_kind <= 3 &&
            ch >= 0 && ch <= 5 &&
            has_native >= 0 && has_native <= 1);
}
static i64 pr_is_browser(i64 has_ref, i64 host_kind, i64 ch, i64 has_native) {
    if (!valid_inputs(has_ref, host_kind, ch, has_native)) return -1;
    return (has_ref == 1 && host_kind >= 1) ? 1 : 0;
}
static i64 pr_decision(i64 has_ref, i64 host_kind, i64 ch, i64 has_native) {
    if (!valid_inputs(has_ref, host_kind, ch, has_native)) return -1;
    if (has_ref == 0) return 0;
    return (host_kind >= 1) ? 2 : 1;
}
static i64 pr_code(i64 has_ref, i64 host_kind, i64 ch, i64 has_native) {
    if (!valid_inputs(has_ref, host_kind, ch, has_native)) return -1;
    if (has_ref == 0) return ch;
    return (host_kind >= 1) ? (32 + ch) : (16 + ch);
}

static int run_guards(i64 *gp, i64 *gf) {
    /* Out-of-range fail-closed checks */
    if (pr_is_browser(-1, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (pr_is_browser(2, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (pr_is_browser(1, -1, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (pr_is_browser(1, 4, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (pr_decision(1, 1, -1, 0) == -1) (*gp)++; else (*gf)++;
    if (pr_decision(1, 1, 6, 0) == -1) (*gp)++; else (*gf)++;
    if (pr_decision(1, 1, 1, -1) == -1) (*gp)++; else (*gf)++;
    if (pr_decision(1, 1, 1, 2) == -1) (*gp)++; else (*gf)++;
    if (pr_code(1, 5, 1, 0) == -1) (*gp)++; else (*gf)++;
    if (pr_code(1, 1, 9, 0) == -1) (*gp)++; else (*gf)++;
    if (pr_code(0, 0, 0, 7) == -1) (*gp)++; else (*gf)++;

    /* Law 1: empty_ref_never_browser_law */
    int l1 = 1;
    for (i64 hk = 0; hk <= 3; hk++) {
        for (i64 ch = 0; ch <= 5; ch++) {
            for (i64 nat = 0; nat <= 1; nat++) {
                if (pr_is_browser(0, hk, ch, nat) != 0 || pr_decision(0, hk, ch, nat) != 0) l1 = 0;
            }
        }
    }
    if (l1) (*gp)++; else (*gf)++;

    /* Law 2: browser_host_always_forbidden_law */
    int l2 = 1;
    for (i64 hk = 1; hk <= 3; hk++) {
        for (i64 ch = 0; ch <= 5; ch++) {
            for (i64 nat = 0; nat <= 1; nat++) {
                if (pr_decision(1, hk, ch, nat) != 2 || pr_code(1, hk, ch, nat) != 32 + ch) l2 = 0;
            }
        }
    }
    if (l2) (*gp)++; else (*gf)++;

    /* Law 3: non_browser_ref_allowed_law */
    int l3 = 1;
    for (i64 ch = 0; ch <= 5; ch++) {
        for (i64 nat = 0; nat <= 1; nat++) {
            if (pr_decision(1, 0, ch, nat) != 1 || pr_code(1, 0, ch, nat) != 16 + ch) l3 = 0;
        }
    }
    if (l3) (*gp)++; else (*gf)++;

    return (*gf == 0);
}

typedef struct { i64 h, hk, ch, nat, exp_b, exp_d, exp_c; } Case;
static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    const Case cases[12] = {
        { 0, 0, 0, 0,  0, 0,  0 },
        { 0, 0, 1, 0,  0, 0,  1 },
        { 0, 1, 2, 1,  0, 0,  2 },
        { 1, 1, 1, 0,  1, 2, 33 },
        { 1, 1, 1, 1,  1, 2, 33 },
        { 1, 2, 2, 0,  1, 2, 34 },
        { 1, 3, 0, 0,  1, 2, 32 },
        { 1, 3, 3, 1,  1, 2, 35 },
        { 1, 0, 4, 1,  0, 1, 20 },
        { 1, 0, 1, 1,  0, 1, 17 },
        { 1, 0, 5, 0,  0, 1, 21 },
        { 1, 0, 0, 0,  0, 1, 16 },
    };
    for (int i = 0; i < 12; i++) {
        if (pr_is_browser(cases[i].h, cases[i].hk, cases[i].ch, cases[i].nat) == cases[i].exp_b) (*pp)++; else (*pf)++;
        if (pr_decision(cases[i].h, cases[i].hk, cases[i].ch, cases[i].nat) == cases[i].exp_d) (*pp)++; else (*pf)++;
        if (pr_code(cases[i].h, cases[i].hk, cases[i].ch, cases[i].nat) == cases[i].exp_c) (*pp)++; else (*pf)++;
    }
    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[4]; for (int i = 0; i < 4; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 4; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "browser")) res = (n < 4) ? -1 : pr_is_browser(v[0], v[1], v[2], v[3]);
        else if (str_eq(mode, "decision")) res = (n < 4) ? -1 : pr_decision(v[0], v[1], v[2], v[3]);
        else if (str_eq(mode, "code")) res = (n < 4) ? -1 : pr_code(v[0], v[1], v[2], v[3]);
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
        const char *tag = "provider-ref-policy-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"provider-ref-policy", 19);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_PROVIDER_REF_POLICY PASS parity=" : "OM_VERIFY_PROVIDER_REF_POLICY FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/36 guards=");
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
