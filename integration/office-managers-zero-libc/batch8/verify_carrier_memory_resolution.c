/*
 * verify_carrier_memory_resolution.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-carrier-memory-resolution.mjs (12,367 B)
 * Mirrors integration/office-managers/carrier-memory-resolution.gs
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

static int cm_bool_ok(i64 v)  { return v == 0 || v == 1; }
static int cm_id_ok(i64 v)    { return v >= 0 && v <= 1000000000L; }
static int cm_count_ok(i64 v) { return v >= 0 && v <= 1000000L; }
static int cm_code_ok(i64 v)  { return v >= 0 && v <= 10; }
static int cm_alias_ok(i64 v) { return v >= 0 && v <= 10; }

static i64 cm_resolve_existing(i64 ati, i64 ref, i64 phone, i64 phone_claim_conf,
                               i64 has_phone_in, i64 has_ref_in, i64 weak_ok) {
    if (!cm_id_ok(ati) || !cm_id_ok(ref) || !cm_id_ok(phone) ||
        !cm_bool_ok(phone_claim_conf) || !cm_bool_ok(has_phone_in) ||
        !cm_bool_ok(has_ref_in) || !cm_bool_ok(weak_ok)) return -1;
    if (ati > 0 && ref > 0 && ati != ref) return 10;
    if (ati > 0 || ref > 0) {
        i64 strong = (ati > 0) ? ati : ref;
        if (has_phone_in == 1 && phone > 0 && phone != strong) return 11;
        return 1;
    }
    if (has_phone_in == 1 && phone > 0) return (phone_claim_conf == 1) ? 12 : 2;
    if (has_phone_in == 0 && has_ref_in == 0 && weak_ok == 1) return 3;
    return 0;
}
static i64 cm_conflict_code_valid(i64 is_rt, i64 is_sub, i64 code_kind, i64 alias_kind) {
    if (!cm_bool_ok(is_rt) || !cm_bool_ok(is_sub) || !cm_code_ok(code_kind) || !cm_alias_ok(alias_kind)) return -1;
    if (is_rt == 0) return 0;
    if (is_sub == 1) return 1;
    if (code_kind >= 1 && code_kind <= 7) return 1;
    if ((code_kind == 8 || code_kind == 9) && alias_kind >= 1 && alias_kind <= 9) return 1;
    return 0;
}
static i64 cm_weak_email_eligible(i64 has_phone_in, i64 has_ref_in, i64 comp_match, i64 card_cnt) {
    if (!cm_bool_ok(has_phone_in) || !cm_bool_ok(has_ref_in) || !cm_bool_ok(comp_match) || !cm_count_ok(card_cnt)) return -1;
    return (has_phone_in == 0 && has_ref_in == 0 && comp_match == 1 && card_cnt <= 1) ? 1 : 0;
}
static i64 cm_resolve_person(i64 has_phone_in, i64 phone_alias, i64 phone_direct,
                             i64 other_alias, i64 has_aliases, i64 sole_cnt) {
    if (!cm_bool_ok(has_phone_in) || !cm_bool_ok(phone_alias) || !cm_bool_ok(phone_direct) ||
        !cm_bool_ok(other_alias) || !cm_bool_ok(has_aliases) || !cm_count_ok(sole_cnt)) return -1;
    if (has_phone_in == 1) {
        if (phone_alias == 1) return 1;
        if (phone_direct == 1) return 2;
        return 0;
    }
    if (other_alias == 1) return 3;
    if (has_aliases == 1) return 0;
    if (sole_cnt == 1) return 4;
    return 0;
}
static i64 cm_dedupe_merge_score(i64 strong, i64 phone, i64 email, i64 msg, i64 conf) {
    if (!cm_bool_ok(strong) || !cm_bool_ok(phone) || !cm_bool_ok(email) ||
        !cm_bool_ok(msg) || !cm_bool_ok(conf)) return -1;
    if (conf == 1) return 0;
    return strong * 50 + phone * 30 + email * 10 + msg * 10;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (cm_resolve_existing(-1, 0, 0, 0, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (cm_resolve_existing(0, 0, 0, 2, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (cm_resolve_existing(10, 20, 0, 0, 0, 0, 0) == 10) (*gp)++; else (*gf)++;
    if (cm_resolve_existing(10, 0, 20, 0, 1, 0, 0) == 11) (*gp)++; else (*gf)++;
    if (cm_resolve_existing(0, 0, 15, 1, 1, 0, 0) == 12) (*gp)++; else (*gf)++;
    if (cm_conflict_code_valid(2, 0, 1, 0) == -1) (*gp)++; else (*gf)++;
    if (cm_conflict_code_valid(1, 0, 8, 0) == 0) (*gp)++; else (*gf)++;
    if (cm_weak_email_eligible(0, 0, 1, -1) == -1) (*gp)++; else (*gf)++;
    if (cm_resolve_person(0, 0, 0, 0, 0, -1) == -1) (*gp)++; else (*gf)++;
    if (cm_dedupe_merge_score(1, 1, 1, 1, 2) == -1) (*gp)++; else (*gf)++;
    if (cm_dedupe_merge_score(1, 1, 1, 1, 1) == 0) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    /* _resolve_existing */
    if (cm_resolve_existing(0, 0, 0, 0, 0, 0, 0) == 0) (*pp)++; else (*pf)++;
    if (cm_resolve_existing(10, 10, 10, 0, 1, 1, 0) == 1) (*pp)++; else (*pf)++;
    if (cm_resolve_existing(10, 0, 0, 0, 0, 0, 0) == 1) (*pp)++; else (*pf)++;
    if (cm_resolve_existing(0, 22, 22, 0, 1, 1, 0) == 1) (*pp)++; else (*pf)++;
    if (cm_resolve_existing(0, 0, 33, 0, 1, 0, 0) == 2) (*pp)++; else (*pf)++;
    if (cm_resolve_existing(0, 0, 0, 0, 0, 0, 1) == 3) (*pp)++; else (*pf)++;
    if (cm_resolve_existing(0, 0, 0, 0, 1, 0, 1) == 0) (*pp)++; else (*pf)++;
    if (cm_resolve_existing(0, 0, 0, 0, 0, 1, 1) == 0) (*pp)++; else (*pf)++;
    /* identity_conflict_code */
    if (cm_conflict_code_valid(0, 1, 1, 1) == 0) (*pp)++; else (*pf)++;
    if (cm_conflict_code_valid(1, 1, 0, 0) == 1) (*pp)++; else (*pf)++;
    if (cm_conflict_code_valid(1, 0, 7, 0) == 1) (*pp)++; else (*pf)++;
    if (cm_conflict_code_valid(1, 0, 8, 3) == 1) (*pp)++; else (*pf)++;
    if (cm_conflict_code_valid(1, 0, 9, 9) == 1) (*pp)++; else (*pf)++;
    if (cm_conflict_code_valid(1, 0, 10, 1) == 0) (*pp)++; else (*pf)++;
    /* weak_email_eligible */
    if (cm_weak_email_eligible(0, 0, 1, 0) == 1) (*pp)++; else (*pf)++;
    if (cm_weak_email_eligible(0, 0, 1, 1) == 1) (*pp)++; else (*pf)++;
    if (cm_weak_email_eligible(0, 0, 1, 2) == 0) (*pp)++; else (*pf)++;
    if (cm_weak_email_eligible(1, 0, 1, 0) == 0) (*pp)++; else (*pf)++;
    if (cm_weak_email_eligible(0, 1, 1, 0) == 0) (*pp)++; else (*pf)++;
    if (cm_weak_email_eligible(0, 0, 0, 0) == 0) (*pp)++; else (*pf)++;
    /* _resolve_person */
    if (cm_resolve_person(1, 1, 1, 1, 1, 1) == 1) (*pp)++; else (*pf)++;
    if (cm_resolve_person(1, 0, 1, 1, 1, 1) == 2) (*pp)++; else (*pf)++;
    if (cm_resolve_person(1, 0, 0, 1, 0, 1) == 0) (*pp)++; else (*pf)++;
    if (cm_resolve_person(0, 1, 1, 1, 1, 1) == 3) (*pp)++; else (*pf)++;
    if (cm_resolve_person(0, 0, 0, 0, 1, 1) == 0) (*pp)++; else (*pf)++;
    if (cm_resolve_person(0, 0, 0, 0, 0, 1) == 4) (*pp)++; else (*pf)++;
    if (cm_resolve_person(0, 0, 0, 0, 0, 2) == 0) (*pp)++; else (*pf)++;
    /* dedupe_merge_score */
    if (cm_dedupe_merge_score(0, 0, 0, 0, 0) == 0) (*pp)++; else (*pf)++;
    if (cm_dedupe_merge_score(1, 0, 0, 0, 0) == 50) (*pp)++; else (*pf)++;
    if (cm_dedupe_merge_score(0, 1, 1, 0, 0) == 40) (*pp)++; else (*pf)++;
    if (cm_dedupe_merge_score(1, 1, 1, 1, 0) == 100) (*pp)++; else (*pf)++;

    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[8]; for (int i = 0; i < 8; i++) { v[i] = 0; }
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 8; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "existing")) res = (n < 7) ? -1 : cm_resolve_existing(v[0], v[1], v[2], v[3], v[4], v[5], v[6]);
        else if (str_eq(mode, "conflict")) res = (n < 4) ? -1 : cm_conflict_code_valid(v[0], v[1], v[2], v[3]);
        else if (str_eq(mode, "weak")) res = (n < 4) ? -1 : cm_weak_email_eligible(v[0], v[1], v[2], v[3]);
        else if (str_eq(mode, "person")) res = (n < 6) ? -1 : cm_resolve_person(v[0], v[1], v[2], v[3], v[4], v[5]);
        else if (str_eq(mode, "score")) res = (n < 5) ? -1 : cm_dedupe_merge_score(v[0], v[1], v[2], v[3], v[4]);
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
        const char *tag = "carrier-memory-resolution-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"carrier-memory-resolution", 25);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_CARRIER_MEMORY_RESOLUTION PASS parity=" : "OM_VERIFY_CARRIER_MEMORY_RESOLUTION FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/31 guards=");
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
