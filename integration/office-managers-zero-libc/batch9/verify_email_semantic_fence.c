/*
 * verify_email_semantic_fence.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-email-semantic-fence.mjs (9,994 B)
 * Mirrors integration/office-managers/email-semantic-fence.gs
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

static int esf_bool_ok(i64 v)  { return v == 0 || v == 1; }
static int esf_age_ok(i64 v)   { return v >= 0 && v <= 1000000000L; }
static int esf_id_ok(i64 v)    { return v >= 0 && v <= 1000000000L; }
static int esf_state_ok(i64 v) { return v >= 0 && v <= 4; }

static i64 esf_confirmed_reclaim_eligible(i64 age) {
    if (!esf_age_ok(age)) return -1;
    return (age >= 21600L) ? 1 : 0;
}
static i64 esf_stale_prepared_recoverable(i64 has_row, i64 stale_s) {
    if (!esf_bool_ok(has_row) || !esf_age_ok(stale_s)) return -1;
    return (has_row == 0 && stale_s >= 300L) ? 1 : 0;
}
static i64 esf_reply_scope_class(i64 reply_id, i64 has_ref, i64 is_factual) {
    if (!esf_id_ok(reply_id) || !esf_bool_ok(has_ref) || !esf_bool_ok(is_factual)) return -1;
    if (has_ref == 1) {
        if (reply_id > 0 || is_factual == 0) return -1;
        return 2;
    }
    return (reply_id > 0) ? 1 : 0;
}
static i64 esf_claim_decision(i64 exists, i64 st, i64 same_req, i64 age, i64 has_row) {
    if (!esf_bool_ok(exists) || !esf_state_ok(st) || !esf_bool_ok(same_req) ||
        !esf_age_ok(age) || !esf_bool_ok(has_row)) return -1;
    if (exists == 0) return 0;
    if (same_req == 1 && st == 1) return 1;
    if (st == 2) return 2;
    if (st == 3 && same_req == 0 && age >= 21600L) return 3;
    if (st == 1 && same_req == 0 && has_row == 0 && age >= 300L) return 4;
    return 5;
}
static i64 esf_descriptor_mode(i64 scope_cls, i64 has_anchor) {
    if (scope_cls < 0 || scope_cls > 2 || !esf_bool_ok(has_anchor)) return -1;
    if (scope_cls == 2) return 2;
    if (scope_cls == 0) return (has_anchor == 1) ? 1 : 0;
    return 3;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (esf_confirmed_reclaim_eligible(-1) == -1) (*gp)++; else (*gf)++;
    if (esf_confirmed_reclaim_eligible(1000000001L) == -1) (*gp)++; else (*gf)++;
    if (esf_stale_prepared_recoverable(2, 300) == -1) (*gp)++; else (*gf)++;
    if (esf_stale_prepared_recoverable(0, -1) == -1) (*gp)++; else (*gf)++;
    if (esf_reply_scope_class(10, 1, 1) == -1) (*gp)++; else (*gf)++;
    if (esf_reply_scope_class(0, 1, 0) == -1) (*gp)++; else (*gf)++;
    if (esf_reply_scope_class(-1, 0, 1) == -1) (*gp)++; else (*gf)++;
    if (esf_claim_decision(2, 0, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (esf_claim_decision(1, 5, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (esf_descriptor_mode(3, 0) == -1) (*gp)++; else (*gf)++;
    if (esf_descriptor_mode(0, 2) == -1) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    /* confirmed suppression window (21600s) */
    if (esf_confirmed_reclaim_eligible(0) == 0) (*pp)++; else (*pf)++;
    if (esf_confirmed_reclaim_eligible(21599) == 0) (*pp)++; else (*pf)++;
    if (esf_confirmed_reclaim_eligible(21600) == 1) (*pp)++; else (*pf)++;
    if (esf_confirmed_reclaim_eligible(86400) == 1) (*pp)++; else (*pf)++;
    /* stale prepared gap (300s, no outreach row) */
    if (esf_stale_prepared_recoverable(0, 299) == 0) (*pp)++; else (*pf)++;
    if (esf_stale_prepared_recoverable(0, 300) == 1) (*pp)++; else (*pf)++;
    if (esf_stale_prepared_recoverable(1, 300) == 0) (*pp)++; else (*pf)++;
    /* reply_scope_class */
    if (esf_reply_scope_class(0, 0, 0) == 0) (*pp)++; else (*pf)++;
    if (esf_reply_scope_class(42, 0, 0) == 1) (*pp)++; else (*pf)++;
    if (esf_reply_scope_class(0, 1, 1) == 2) (*pp)++; else (*pf)++;
    /* claim_decision */
    if (esf_claim_decision(0, 0, 0, 0, 0) == 0) (*pp)++; else (*pf)++;
    if (esf_claim_decision(1, 1, 1, 10, 1) == 1) (*pp)++; else (*pf)++;
    if (esf_claim_decision(1, 2, 0, 0, 0) == 2) (*pp)++; else (*pf)++;
    if (esf_claim_decision(1, 3, 0, 21600, 1) == 3) (*pp)++; else (*pf)++;
    if (esf_claim_decision(1, 3, 0, 21599, 1) == 5) (*pp)++; else (*pf)++;
    if (esf_claim_decision(1, 3, 1, 30000, 1) == 5) (*pp)++; else (*pf)++;
    if (esf_claim_decision(1, 1, 0, 300, 0) == 4) (*pp)++; else (*pf)++;
    if (esf_claim_decision(1, 1, 0, 299, 0) == 5) (*pp)++; else (*pf)++;
    if (esf_claim_decision(1, 1, 0, 500, 1) == 5) (*pp)++; else (*pf)++;
    if (esf_claim_decision(1, 4, 0, 99999, 0) == 5) (*pp)++; else (*pf)++;
    /* descriptor_mode */
    if (esf_descriptor_mode(0, 0) == 0) (*pp)++; else (*pf)++;
    if (esf_descriptor_mode(0, 1) == 1) (*pp)++; else (*pf)++;
    if (esf_descriptor_mode(2, 0) == 2) (*pp)++; else (*pf)++;
    if (esf_descriptor_mode(1, 0) == 3) (*pp)++; else (*pf)++;
    if (esf_descriptor_mode(1, 1) == 3) (*pp)++; else (*pf)++;

    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[6]; for (int i = 0; i < 6; i++) { v[i] = 0; }
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 6; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "reclaim")) res = (n < 1) ? -1 : esf_confirmed_reclaim_eligible(v[0]);
        else if (str_eq(mode, "stale")) res = (n < 2) ? -1 : esf_stale_prepared_recoverable(v[0], v[1]);
        else if (str_eq(mode, "scope")) res = (n < 3) ? -1 : esf_reply_scope_class(v[0], v[1], v[2]);
        else if (str_eq(mode, "claim")) res = (n < 5) ? -1 : esf_claim_decision(v[0], v[1], v[2], v[3], v[4]);
        else if (str_eq(mode, "desc")) res = (n < 2) ? -1 : esf_descriptor_mode(v[0], v[1]);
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
        const char *tag = "email-semantic-fence-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"email-semantic-fence", 20);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_EMAIL_SEMANTIC_FENCE PASS parity=" : "OM_VERIFY_EMAIL_SEMANTIC_FENCE FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/25 guards=");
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
