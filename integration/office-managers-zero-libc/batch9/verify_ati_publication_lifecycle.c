/*
 * verify_ati_publication_lifecycle.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-ati-publication-lifecycle.mjs (9,820 B)
 * Mirrors integration/office-managers/ati-publication-lifecycle.gs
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

static int apl_bool_ok(i64 v)   { return v == 0 || v == 1; }
static int apl_ctrl_ok(i64 v)   { return v >= 0 && v <= 2; }
static int apl_status_ok(i64 v) { return v >= 0 && v <= 10; }
static int apl_tri_ok(i64 v)    { return v >= 0 && v <= 2; }
static int apl_prov_ok(i64 v)   { return v >= 0 && v <= 3; }

static i64 apl_status_control_class(i64 sc) {
    if (!apl_status_ok(sc)) return -1;
    if (sc == 1 || sc == 2) return 1;
    return (sc >= 3) ? 2 : 0;
}
static i64 apl_case_control_merge(i64 a, i64 b) {
    if (!apl_ctrl_ok(a) || !apl_ctrl_ok(b)) return -1;
    return (a >= b) ? a : b;
}
static i64 apl_publication_active(i64 is_arch, i64 has_pub, i64 is_pub, i64 has_id) {
    if (!apl_tri_ok(is_arch) || !apl_bool_ok(has_pub) || !apl_bool_ok(is_pub) || !apl_bool_ok(has_id)) return -1;
    if (is_arch != 0) return 0;
    return (has_pub == 1) ? is_pub : has_id;
}
static i64 apl_target_desired_state(i64 ctrl, i64 prev, i64 is_grp, i64 dead) {
    if (!apl_ctrl_ok(ctrl) || !apl_ctrl_ok(prev) || !apl_bool_ok(is_grp) || !apl_bool_ok(dead)) return -1;
    if (ctrl >= 1) return 2;
    if (prev >= 1) return (is_grp == 1 || dead == 1) ? 2 : 1;
    return 0;
}
static i64 apl_provider_state_transition(i64 targ_arch, i64 has_id, i64 cur) {
    if (!apl_bool_ok(targ_arch) || !apl_bool_ok(has_id) || !apl_prov_ok(cur)) return -1;
    if (cur == 2) return 4;
    if (cur == 3) return 5;
    if (targ_arch == 1 && cur == 1) return 3;
    if (targ_arch == 1 && has_id == 1) return 2;
    return (targ_arch == 1) ? 1 : 0;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (apl_status_control_class(-1) == -1) (*gp)++; else (*gf)++;
    if (apl_status_control_class(11) == -1) (*gp)++; else (*gf)++;
    if (apl_case_control_merge(3, 0) == -1) (*gp)++; else (*gf)++;
    if (apl_case_control_merge(0, -1) == -1) (*gp)++; else (*gf)++;
    if (apl_publication_active(3, 1, 1, 1) == -1) (*gp)++; else (*gf)++;
    if (apl_publication_active(0, 2, 1, 1) == -1) (*gp)++; else (*gf)++;
    if (apl_target_desired_state(3, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (apl_target_desired_state(0, 0, 2, 0) == -1) (*gp)++; else (*gf)++;
    if (apl_provider_state_transition(2, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (apl_provider_state_transition(0, 0, 4) == -1) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    /* status_control_class */
    if (apl_status_control_class(0) == 0) (*pp)++; else (*pf)++;
    if (apl_status_control_class(1) == 1) (*pp)++; else (*pf)++;
    if (apl_status_control_class(2) == 1) (*pp)++; else (*pf)++;
    if (apl_status_control_class(3) == 2) (*pp)++; else (*pf)++;
    if (apl_status_control_class(10) == 2) (*pp)++; else (*pf)++;
    /* case_control_merge (CANCELLED > PAUSED > ACTIVE) */
    if (apl_case_control_merge(0, 0) == 0) (*pp)++; else (*pf)++;
    if (apl_case_control_merge(0, 1) == 1) (*pp)++; else (*pf)++;
    if (apl_case_control_merge(1, 2) == 2) (*pp)++; else (*pf)++;
    if (apl_case_control_merge(2, 0) == 2) (*pp)++; else (*pf)++;
    /* publication_active */
    if (apl_publication_active(1, 1, 1, 1) == 0) (*pp)++; else (*pf)++;
    if (apl_publication_active(2, 1, 1, 1) == 0) (*pp)++; else (*pf)++;
    if (apl_publication_active(0, 1, 1, 0) == 1) (*pp)++; else (*pf)++;
    if (apl_publication_active(0, 1, 0, 1) == 0) (*pp)++; else (*pf)++;
    if (apl_publication_active(0, 0, 0, 1) == 1) (*pp)++; else (*pf)++;
    if (apl_publication_active(0, 0, 1, 0) == 0) (*pp)++; else (*pf)++;
    /* target_desired_state */
    if (apl_target_desired_state(1, 0, 0, 0) == 2) (*pp)++; else (*pf)++;
    if (apl_target_desired_state(2, 0, 0, 0) == 2) (*pp)++; else (*pf)++;
    if (apl_target_desired_state(0, 1, 1, 0) == 2) (*pp)++; else (*pf)++;
    if (apl_target_desired_state(0, 1, 0, 1) == 2) (*pp)++; else (*pf)++;
    if (apl_target_desired_state(0, 1, 0, 0) == 1) (*pp)++; else (*pf)++;
    if (apl_target_desired_state(0, 0, 1, 1) == 0) (*pp)++; else (*pf)++;
    /* provider_state_transition */
    if (apl_provider_state_transition(1, 1, 2) == 4) (*pp)++; else (*pf)++;
    if (apl_provider_state_transition(1, 1, 3) == 5) (*pp)++; else (*pf)++;
    if (apl_provider_state_transition(1, 1, 1) == 3) (*pp)++; else (*pf)++;
    if (apl_provider_state_transition(1, 1, 0) == 2) (*pp)++; else (*pf)++;
    if (apl_provider_state_transition(1, 0, 0) == 1) (*pp)++; else (*pf)++;
    if (apl_provider_state_transition(0, 1, 0) == 0) (*pp)++; else (*pf)++;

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
        if (str_eq(mode, "class")) res = (n < 1) ? -1 : apl_status_control_class(v[0]);
        else if (str_eq(mode, "merge")) res = (n < 2) ? -1 : apl_case_control_merge(v[0], v[1]);
        else if (str_eq(mode, "active")) res = (n < 4) ? -1 : apl_publication_active(v[0], v[1], v[2], v[3]);
        else if (str_eq(mode, "target")) res = (n < 4) ? -1 : apl_target_desired_state(v[0], v[1], v[2], v[3]);
        else if (str_eq(mode, "prov")) res = (n < 3) ? -1 : apl_provider_state_transition(v[0], v[1], v[2]);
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
        const char *tag = "ati-publication-lifecycle-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"ati-publication-lifecycle", 25);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_ATI_PUBLICATION_LIFECYCLE PASS parity=" : "OM_VERIFY_ATI_PUBLICATION_LIFECYCLE FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/27 guards=");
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
