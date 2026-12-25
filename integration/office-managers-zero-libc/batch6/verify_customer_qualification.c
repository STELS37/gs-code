/*
 * verify_customer_qualification.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-customer-qualification.mjs (13,862 B)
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

static inline int valid_bool(i64 v) { return v == 0 || v == 1; }
static int valid_cq(const i64 *r, i64 n) {
    if (n < 12) return 0;
    return valid_bool(r[0]) && valid_bool(r[1]) && valid_bool(r[2])
        && r[3] >= 0 && r[3] <= 2 && r[4] >= 0 && r[4] <= 2
        && r[5] >= 0 && r[5] <= 3 && r[6] >= 0 && r[6] <= 3
        && valid_bool(r[7]) && r[8] >= 0 && r[8] <= 5
        && valid_bool(r[9]) && valid_bool(r[10]) && valid_bool(r[11]);
}
static int can_leg_only(const i64 *r) {
    return r[6] == 2 && r[10] == 1 && r[11] == 1
        && (r[5] == 2 || r[5] == 3) && (r[8] == 1 || r[8] == 2)
        && r[3] == 0 && r[4] == 1;
}
static int can_exc(const i64 *r) {
    return r[6] == 2 && r[9] == 1 && r[5] == 3 && r[8] == 1 && r[3] == 0 && r[4] == 1;
}
static i64 cq_admission(const i64 *r, i64 n) {
    if (!valid_cq(r, n)) return -1;
    if (r[0] == 0 || r[1] == 0 || r[2] == 0) return 0;
    if (r[5] == 1) return 2;
    if (r[8] == 4 || r[8] == 5) return 3;
    if (r[6] == 2 || r[6] == 3) return can_exc(r) ? 5 : (can_leg_only(r) ? 6 : 4);
    if (r[6] != 1 || r[4] != 1 || r[3] != 0 || r[8] == 0) return 0;
    return 1;
}
static i64 cq_eligible(const i64 *r, i64 n) {
    i64 a = cq_admission(r, n);
    if (a < 0) return -1;
    return (a == 1 || a == 5 || a == 6) ? 1 : 0;
}
static i64 cq_scope(const i64 *r, i64 n) {
    i64 a = cq_admission(r, n);
    if (a < 0) return -1;
    if (a == 1 || a == 5) return 1;
    if (a == 6) return 2;
    return 0;
}
static i64 cq_flags(const i64 *r, i64 n) {
    i64 a = cq_admission(r, n);
    if (a < 0) return -1;
    if (a == 2 || a == 3) return 8;
    if (a == 5) return 5;
    if (a == 6) return 7;
    if (a == 1) return 1;
    return 0;
}

static int run_guards(i64 *gp, i64 *gf) {
    i64 s4[4] = { 1,1,1,0 };
    i64 bad_bool[12] = { 2,1,1,0,1,2,1,1,1,0,0,0 };
    i64 bad_ver[12]  = { 1,1,1,3,1,2,1,1,1,0,0,0 };
    i64 bad_bkt[12]  = { 1,1,1,0,1,4,1,1,1,0,0,0 };
    i64 bad_role[12] = { 1,1,1,0,1,2,4,1,1,0,0,0 };
    i64 bad_rel[12]  = { 1,1,1,0,1,2,1,1,6,0,0,0 };
    i64 neg_rel[12]  = { 1,1,1,0,1,2,1,1,-1,0,0,0 };
    i64 bad_exc[12]  = { 1,1,1,0,1,2,1,1,1,2,0,0 };
    if (cq_admission(s4, 4) == -1) (*gp)++; else (*gf)++;
    if (cq_admission(bad_bool, 12) == -1) (*gp)++; else (*gf)++;
    if (cq_admission(bad_ver, 12) == -1) (*gp)++; else (*gf)++;
    if (cq_admission(bad_bkt, 12) == -1) (*gp)++; else (*gf)++;
    if (cq_admission(bad_role, 12) == -1) (*gp)++; else (*gf)++;
    if (cq_admission(bad_rel, 12) == -1) (*gp)++; else (*gf)++;
    if (cq_admission(neg_rel, 12) == -1) (*gp)++; else (*gf)++;
    if (cq_eligible(bad_exc, 12) == -1) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *cp, i64 *gp, i64 *pf) {
    struct { i64 v[12]; i64 ea, ee, es, ef; } cases[] = {
        { {1,1,1,0,1,2,1,1,1,0,0,0}, 1, 1, 1, 1 }, /* ALLOWED direct */
        { {1,1,1,0,1,3,1,1,3,0,0,0}, 1, 1, 1, 1 }, /* ALLOWED medium rel */
        { {0,1,1,0,1,2,1,1,1,0,0,0}, 0, 0, 0, 0 }, /* REVIEW no profile */
        { {1,0,1,0,1,2,1,1,1,0,0,0}, 0, 0, 0, 0 }, /* REVIEW tax mismatch */
        { {1,1,0,0,1,2,1,1,1,0,0,0}, 0, 0, 0, 0 }, /* REVIEW identity */
        { {1,1,1,0,1,1,1,1,1,0,0,0}, 2, 0, 0, 8 }, /* BELOW_REVENUE */
        { {1,1,1,0,1,1,2,1,1,1,1,1}, 2, 0, 0, 8 }, /* BELOW_REVENUE beats exc */
        { {1,1,1,0,1,2,1,1,4,0,0,0}, 3, 0, 0, 8 }, /* RISK unstable */
        { {1,1,1,0,1,3,2,1,5,1,1,1}, 3, 0, 0, 8 }, /* RISK unacceptable */
        { {1,1,1,0,1,2,3,1,1,0,0,0}, 4, 0, 0, 0 }, /* SUPPLIER restricted */
        { {1,1,1,0,1,2,2,1,1,0,0,0}, 4, 0, 0, 0 }, /* INTERMEDIARY restricted */
        { {1,1,1,0,1,3,2,1,1,1,0,0}, 5, 1, 1, 5 }, /* APPROVED_EXCEPTION */
        { {1,1,1,0,1,2,2,1,2,0,1,1}, 6, 1, 2, 7 }, /* LARGE_INTERMEDIARY_LEG_ONLY */
        { {1,1,1,1,1,2,1,1,1,0,0,0}, 0, 0, 0, 0 }, /* REVIEW stale verif */
    };
    for (u64 i = 0; i < sizeof(cases)/sizeof(cases[0]); i++) {
        if (cq_admission(cases[i].v, 12) == cases[i].ea
            && cq_eligible(cases[i].v, 12) == cases[i].ee
            && cq_scope(cases[i].v, 12) == cases[i].es
            && cq_flags(cases[i].v, 12) == cases[i].ef) (*cp)++; else (*pf)++;
    }
    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[12]; for (int i=0;i<12;i++) { v[i]=0; }
        i64 n = argc - 3;
        for (i64 i=0; i<n && i<12; i++) {
            if (!parse_i64(argv[3+i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "admission")) res = cq_admission(v, n);
        else if (str_eq(mode, "eligible")) res = cq_eligible(v, n);
        else if (str_eq(mode, "scope")) res = cq_scope(v, n);
        else if (str_eq(mode, "flags")) res = cq_flags(v, n);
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
    i64 cp = 0, gp = 0, pf = 0;
    int ok = run_suite(&cp, &gp, &pf);
    i64 total = cp + gp;
    if (argc == 2 && str_eq(argv[1], "--json")) {
        const char *tag = "customer-qualification-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"customer-qualification", 22);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"status", 6, ok ? (const u8 *)"PASS" : (const u8 *)"FAIL", 4);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"cases_passed", 12, cp);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_CUSTOMER_QUALIFICATION PASS cases=" : "OM_VERIFY_CUSTOMER_QUALIFICATION FAIL cases=");
    (void)gs_arena_append_i64_dec(&g_out, cp); (void)gs_arena_append_cstr(&g_out, "/14 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/8 total=");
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
