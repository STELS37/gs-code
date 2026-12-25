/*
 * verify_workstream_control_policy.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-workstream-control-policy.mjs (12,091 B)
 * Mirrors integration/office-managers/workstream-control-policy.gs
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
static int r_ok(i64 v) { return v >= 0 && v <= 2; }
static int a_ok(i64 v) { return v >= 0 && v <= 3; }

static i64 wsc_clamp_limit(i64 raw) {
    if (raw < -10000 || raw > 100000) return -1;
    if (raw < 1) return 1;
    if (raw > 100) return 100;
    return raw;
}
static i64 wsc_publish_valid(i64 role, i64 act, i64 hm, i64 ht, i64 hr, i64 he) {
    if (!r_ok(role) || !a_ok(act) || !b_ok(hm) || !b_ok(ht) || !b_ok(hr) || !b_ok(he)) return -1;
    return ((role == 1 || role == 2) && act >= 1 && act <= 3 && hm && ht && hr && he) ? 1 : 0;
}
static i64 wsc_effective_state(i64 hrow, i64 role, i64 act, i64 tmatch, i64 hexp, i64 mmatch) {
    if (!b_ok(hrow) || !r_ok(role) || !a_ok(act) || !b_ok(tmatch) || !b_ok(hexp) || !b_ok(mmatch)) return -1;
    if (hrow == 0) return 0;
    if (!((role == 1 || role == 2) && (role == 2 || hexp == 0 || mmatch == 1) && tmatch == 1 && act >= 1 && act <= 3)) return 3;
    if (act == 1) return 1;
    if (act == 2) return 0;
    return 2;
}
static i64 wsc_verify_action(i64 hrow, i64 role, i64 asales, i64 aowner, i64 act, i64 want, i64 tmatch, i64 hexp, i64 mmatch) {
    if (!b_ok(hrow) || !r_ok(role) || !b_ok(asales) || !b_ok(aowner) ||
        !a_ok(act) || !a_ok(want) || !b_ok(tmatch) || !b_ok(hexp) || !b_ok(mmatch)) return -1;
    if (hrow == 0) return 0;
    return (((role == 1 && asales == 1) || (role == 2 && aowner == 1)) &&
            act == want && tmatch == 1 && (role == 2 || hexp == 0 || mmatch == 1)) ? 1 : 2;
}
static i64 wsc_verify_cancel(i64 hrow, i64 role, i64 act, i64 tmatch, i64 hexp, i64 mmatch) {
    if (!b_ok(hrow) || !r_ok(role) || !a_ok(act) || !b_ok(tmatch) || !b_ok(hexp) || !b_ok(mmatch)) return -1;
    return wsc_verify_action(hrow, role, 1, 0, act, 3, tmatch, hexp, mmatch);
}

static int run_guards(i64 *gp, i64 *gf) {
    if (wsc_clamp_limit(999999) == -1) (*gp)++; else (*gf)++;
    if (wsc_clamp_limit(-10001) == -1) (*gp)++; else (*gf)++;
    if (wsc_publish_valid(5, 1, 1, 1, 1, 1) == -1) (*gp)++; else (*gf)++;
    if (wsc_effective_state(2, 1, 1, 1, 1, 1) == -1) (*gp)++; else (*gf)++;
    if (wsc_verify_action(1, 9, 1, 1, 1, 1, 1, 1, 1) == -1) (*gp)++; else (*gf)++;
    if (wsc_verify_cancel(1, 1, 9, 1, 0, 0) == -1) (*gp)++; else (*gf)++;
    /* Law checks */
    if (wsc_clamp_limit(-50) == 1 && wsc_clamp_limit(999) == 100) (*gp)++; else (*gf)++;
    if (wsc_verify_cancel(1, 2, 3, 1, 0, 0) == 2) (*gp)++; else (*gf)++;
    if (wsc_verify_cancel(1, 1, 3, 1, 1, 1) == 1) (*gp)++; else (*gf)++;
    if (wsc_effective_state(0, 0, 0, 0, 0, 0) == 0) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    const i64 lims[7][2] = {{-50,1},{0,1},{1,1},{20,20},{100,100},{101,100},{999,100}};
    for (int i = 0; i < 7; i++) {
        if (wsc_clamp_limit(lims[i][0]) == lims[i][1]) (*pp)++; else (*pf)++;
    }
    const i64 pubs[9][7] = {
        {1,1,1,1,1,1, 1}, {2,2,1,1,1,1, 1}, {1,3,1,1,1,1, 1},
        {0,1,1,1,1,1, 0}, {1,0,1,1,1,1, 0}, {1,1,0,1,1,1, 0},
        {1,1,1,0,1,1, 0}, {1,1,1,1,0,1, 0}, {1,1,1,1,1,0, 0},
    };
    for (int i = 0; i < 9; i++) {
        const i64 *c = pubs[i];
        if (wsc_publish_valid(c[0],c[1],c[2],c[3],c[4],c[5]) == c[6]) (*pp)++; else (*pf)++;
    }
    const i64 effs[10][7] = {
        {0,1,1,1,1,1, 0}, {1,1,1,1,1,1, 1}, {1,1,2,1,1,1, 0}, {1,1,3,1,1,1, 2},
        {1,2,1,1,1,0, 1}, {1,1,1,1,1,0, 3}, {1,1,1,1,0,0, 1}, {1,1,1,0,1,1, 3},
        {1,0,1,1,1,1, 3}, {1,1,0,1,1,1, 3},
    };
    for (int i = 0; i < 10; i++) {
        const i64 *c = effs[i];
        if (wsc_effective_state(c[0],c[1],c[2],c[3],c[4],c[5]) == c[6]) (*pp)++; else (*pf)++;
    }
    const i64 vas[7][10] = {
        {0,1,1,1,1,1,1,0,0, 0}, {1,1,1,1,1,1,1,1,1, 1}, {1,2,0,1,1,1,1,1,0, 1},
        {1,2,1,0,3,3,1,0,0, 2}, {1,1,1,1,1,2,1,1,1, 2}, {1,1,1,1,1,1,0,1,1, 2},
        {1,1,1,1,1,1,1,1,0, 2},
    };
    for (int i = 0; i < 7; i++) {
        const i64 *c = vas[i];
        if (wsc_verify_action(c[0],c[1],c[2],c[3],c[4],c[5],c[6],c[7],c[8]) == c[9]) (*pp)++; else (*pf)++;
    }
    const i64 vcs[6][7] = {
        {0,1,3,1,0,0, 0}, {1,1,3,1,1,1, 1}, {1,1,3,1,1,0, 2},
        {1,2,3,1,0,0, 2}, {1,1,1,1,0,0, 2}, {1,1,3,0,0,0, 2},
    };
    for (int i = 0; i < 6; i++) {
        const i64 *c = vcs[i];
        if (wsc_verify_cancel(c[0],c[1],c[2],c[3],c[4],c[5]) == c[6]) (*pp)++; else (*pf)++;
    }
    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[9]; for (int i = 0; i < 9; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 9; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "clamp")) res = (n < 1) ? -1 : wsc_clamp_limit(v[0]);
        else if (str_eq(mode, "publish")) res = (n < 6) ? -1 : wsc_publish_valid(v[0],v[1],v[2],v[3],v[4],v[5]);
        else if (str_eq(mode, "effective")) res = (n < 6) ? -1 : wsc_effective_state(v[0],v[1],v[2],v[3],v[4],v[5]);
        else if (str_eq(mode, "action")) res = (n < 9) ? -1 : wsc_verify_action(v[0],v[1],v[2],v[3],v[4],v[5],v[6],v[7],v[8]);
        else if (str_eq(mode, "cancel")) res = (n < 6) ? -1 : wsc_verify_cancel(v[0],v[1],v[2],v[3],v[4],v[5]);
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
        const char *tag = "workstream-control-policy-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"workstream-control-policy", 25);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_WORKSTREAM_CONTROL_POLICY PASS parity=" : "OM_VERIFY_WORKSTREAM_CONTROL_POLICY FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/39 guards=");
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
