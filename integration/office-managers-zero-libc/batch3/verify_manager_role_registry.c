/*
 * verify_manager_role_registry.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-manager-role-registry.mjs (16,579 B)
 *
 * Linked directly with ../../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.o via:
 *   ld -static --no-dynamic-linker -s -nostdlib -e _start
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
static i64 resolve_role_code(i64 code) {
    if (code >= 1 && code <= 11) return code;
    if (code == 101 || code == 301) return 6;
    if (code >= 201 && code <= 211) return code - 200;
    return -1;
}

static i64 mrr_canonical_core(i64 code, i64 reg_ver, i64 root_ok) {
    if (reg_ver < 2 || reg_ver > 100 || !bool_ok(root_ok) || root_ok != 1) return -1;
    return resolve_role_code(code);
}

static i64 mrr_audit_core(
    i64 reg_ver, i64 root_ok, i64 fam_topo, i64 fam_path, i64 role_kind,
    i64 keys_pfx, i64 policy_f, i64 uniq, i64 sub_par, i64 owner_p, i64 role_cnt, i64 ws_cnt
) {
    if (reg_ver < 0 || reg_ver > 100 || !bool_ok(root_ok) || !bool_ok(fam_topo) || !bool_ok(fam_path)
        || !bool_ok(role_kind) || !bool_ok(keys_pfx) || !bool_ok(policy_f) || !bool_ok(uniq)
        || !bool_ok(sub_par) || !bool_ok(owner_p) || role_cnt < 1 || role_cnt > 64
        || ws_cnt < 0 || ws_cnt > role_cnt + 16) return -1;
    i64 m = 0;
    if (reg_ver < 2) m |= 1;
    if (!root_ok)    m |= 2;
    if (!fam_topo)   m |= 4;
    if (!fam_path)   m |= 8;
    if (!role_kind)  m |= 16;
    if (!keys_pfx)   m |= 32;
    if (!policy_f)   m |= 64;
    if (!uniq)       m |= 128;
    if (!sub_par)    m |= 256;
    if (!owner_p)    m |= 512;
    return m;
}

static i64 mrr_compile_policy_core(
    i64 is_obj, i64 has_r, i64 lp_mask, i64 lm_mask, i64 reg_ver,
    i64 st_ws, i64 ex_ws, i64 ws_pfx, i64 col_free, i64 raw_ver
) {
    if (!bool_ok(is_obj) || !bool_ok(has_r) || lp_mask < 0 || lp_mask > 15 || lm_mask < 0 || lm_mask > 15
        || reg_ver < 0 || reg_ver > 100 || st_ws < 0 || st_ws > 32 || ex_ws < 0 || ex_ws > 32
        || !bool_ok(ws_pfx) || !bool_ok(col_free) || raw_ver < 0 || raw_ver > 100) return -1;
    if (!is_obj) return -2;
    if (!has_r) return -3;
    if (lp_mask != 15) return -4;
    if (lm_mask != 15) return -5;
    if (reg_ver < 2) return -6;
    if (!ws_pfx) return -7;
    if (!col_free) return -8;
    return (st_ws + ex_ws) * 4;
}

static i64 canon_vec(const i64 *v, i64 n) { return n < 3 ? -1 : mrr_canonical_core(v[0],v[1],v[2]); }
static i64 audit_vec(const i64 *v, i64 n) { return n < 12 ? -1 : mrr_audit_core(v[0],v[1],v[2],v[3],v[4],v[5],v[6],v[7],v[8],v[9],v[10],v[11]); }
static i64 pol_vec(const i64 *v, i64 n)   { return n < 10 ? -1 : mrr_compile_policy_core(v[0],v[1],v[2],v[3],v[4],v[5],v[6],v[7],v[8],v[9]); }

static int run_guards(i64 *gp, i64 *gf) {
    i64 s2[2] = { 1, 2 };
    i64 c_old[3] = { 1, 1, 1 }, c_root[3] = { 1, 2, 0 }, c_unk[3] = { 99, 2, 1 };
    i64 a_ver[12] = { 101,1,1,1,1,1,1,1,1,1,11,11 };
    i64 a_cnt[12] = { 2,1,1,1,1,1,1,1,1,1,0,0 };
    i64 a_ws[12]  = { 2,1,1,1,1,1,1,1,1,1,11,28 };
    i64 p_bad[10] = { 1,1,16,15,2,11,0,1,1,2 };
    i64 p_obj[10] = { 0,1,15,15,2,11,0,1,1,2 };
    i64 p_hr[10]  = { 1,0,15,15,2,11,0,1,1,2 };
    i64 p_lp[10]  = { 1,1,14,15,2,11,0,1,1,2 };
    i64 p_col[10] = { 1,1,15,15,2,11,0,1,0,2 };

    if (canon_vec(s2, 2) == -1) (*gp)++; else (*gf)++;
    if (canon_vec(c_old, 3) == -1) (*gp)++; else (*gf)++;
    if (canon_vec(c_root, 3) == -1) (*gp)++; else (*gf)++;
    if (canon_vec(c_unk, 3) == -1) (*gp)++; else (*gf)++;
    if (audit_vec(s2, 2) == -1) (*gp)++; else (*gf)++;
    if (audit_vec(a_ver, 12) == -1) (*gp)++; else (*gf)++;
    if (audit_vec(a_cnt, 12) == -1) (*gp)++; else (*gf)++;
    if (audit_vec(a_ws, 12) == -1) (*gp)++; else (*gf)++;
    if (pol_vec(p_bad, 10) == -1) (*gp)++; else (*gf)++;
    if (pol_vec(p_obj, 10) == -2) (*gp)++; else (*gf)++;
    if (pol_vec(p_hr, 10) == -3) (*gp)++; else (*gf)++;
    if (pol_vec(p_lp, 10) == -4 && pol_vec(p_col, 10) == -8) (*gp)++; else (*gf)++;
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
        if (str_eq(argv[2], "canon"))  { write_i64_line(1, canon_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "audit"))  { write_i64_line(1, audit_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "policy")) { write_i64_line(1, pol_vec(vals, n)); return 0; }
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

    static const i64 CANON[14][4] = {
        {1,2,1,1},{2,2,1,2},{3,2,1,3},{4,2,1,4},{5,2,1,5},{6,2,1,6},
        {7,2,1,7},{8,2,1,8},{9,2,1,9},{10,2,1,10},{11,2,1,11},
        {101,2,1,6},{206,2,1,6},{301,2,1,6},
    };
    static const i64 AUDIT[11][13] = {
        {2,1,1,1,1,1,1,1,1,1,11,11,   0},
        {1,1,1,1,1,1,1,1,1,1,11,11,   1},
        {2,0,1,1,1,1,1,1,1,1,11,11,   2},
        {2,1,0,1,1,1,1,1,1,1,11,11,   4},
        {2,1,1,0,1,1,1,1,1,1,11,11,   8},
        {2,1,1,1,0,1,1,1,1,1,11,11,  16},
        {2,1,1,1,1,0,1,1,1,1,11,11,  32},
        {2,1,1,1,1,1,0,1,1,1,11,11,  64},
        {2,1,1,1,1,1,1,0,1,1,11,11, 128},
        {2,1,1,1,1,1,1,1,0,1,11,11, 256},
        {2,1,1,1,1,1,1,1,1,0,11,11, 512},
    };
    static const i64 POL[9][11] = {
        {1,1,15,15,2,11,0,1,1,2,44},
        {1,1,15,15,2,11,2,1,1,2,52},
        {0,1,15,15,2,11,0,1,1,2,-2},
        {1,0,15,15,2,11,0,1,1,2,-3},
        {1,1, 7,15,2,11,0,1,1,2,-4},
        {1,1,15, 3,2,11,0,1,1,2,-5},
        {1,1,15,15,1,11,0,1,1,2,-6},
        {1,1,15,15,2,11,0,0,1,2,-7},
        {1,1,15,15,2,11,0,1,0,2,-8},
    };

    i64 cp=0, ap=0, pp=0, gp=0, fail=0;
    for (int i=0;i<14;i++) { if (canon_vec(CANON[i],3)==CANON[i][3]) cp++; else fail++; }
    for (int i=0;i<11;i++) { if (audit_vec(AUDIT[i],12)==AUDIT[i][12]) ap++; else fail++; }
    for (int i=0;i<9;i++)  { if (pol_vec(POL[i],10)==POL[i][10]) pp++; else fail++; }
    (void)run_guards(&gp, &fail);

    i64 parity = cp+ap+pp, total = parity+gp;
    static const char SIG[] = "manager-role-registry-zero-libc-v1:canon14:audit11:pol9:guards12";
    u8 digest[32], hex[65];
    gs_sha256((const u8 *)SIG, gs_cstr_len(SIG), digest);
    gs_hex_encode(digest, 32, hex); hex[64] = 0;

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
    if (argc >= 2 && str_eq(argv[1], "--json")) {
        (void)gs_arena_append_u8(&g_out, '{');
        emit_kv_str(&g_out, "module", "manager-role-registry", 1);
        emit_kv_str(&g_out, "status", fail==0 ? "PASS" : "FAIL", 1);
        emit_kv_i64(&g_out, "canon_passed", cp, 1);
        emit_kv_i64(&g_out, "audit_passed", ap, 1);
        emit_kv_i64(&g_out, "policy_passed", pp, 1);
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
        (void)gs_arena_append_cstr(&g_out, "OM_VERIFY_MANAGER_ROLE_REGISTRY ");
        (void)gs_arena_append_cstr(&g_out, fail==0 ? "PASS" : "FAIL");
        (void)gs_arena_append_cstr(&g_out, " parity=");
        (void)gs_arena_append_i64_dec(&g_out, parity);
        (void)gs_arena_append_cstr(&g_out, "/34 guards=");
        (void)gs_arena_append_i64_dec(&g_out, gp);
        (void)gs_arena_append_cstr(&g_out, "/12 total=");
        (void)gs_arena_append_i64_dec(&g_out, total);
        (void)gs_arena_append_cstr(&g_out, " failed=");
        (void)gs_arena_append_i64_dec(&g_out, fail);
        (void)gs_arena_append_u8(&g_out, '\n');
    }
    (void)gs_sys_write_all(1, g_out.base, g_out.pos);
    return fail == 0 ? 0 : 1;
}

__asm__(".text\n.global _start\n_start:\n mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %rax, %rdi\n call gs_sys_exit_group\n");
