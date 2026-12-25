/*
 * verify_carrier_payment_policy.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-carrier-payment-policy.mjs (10,742 B)
 * Mirrors integration/office-managers/carrier-payment-policy.gs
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

static int cp_days_valid(i64 has_days, i64 d) { return has_days == 1 && d >= 0 && d <= 36500; }
static int cp_days_invalid(i64 has_days, i64 d) {
    return (has_days != 0 && has_days != 1) || (has_days == 1 && (d < 0 || d > 36500));
}
static i64 cp_proposed_days(i64 has_days, i64 d) {
    if (!cp_days_valid(has_days, d)) return -1;
    return (d > 1500) ? d : 1500;
}
static i64 cp_policy_status(i64 has_days, i64 d, i64 dk, i64 tr, i64 sr, i64 req_flag) {
    if ((dk != 0 && dk != 1) || (tr != 0 && tr != 1) || (sr != 0 && sr != 1)) return 6;
    if (req_flag == 1) return 3;
    if (req_flag == 2) return 4;
    if (req_flag == 3) return 5;
    if (req_flag != 0) return 6;
    if (cp_days_invalid(has_days, d)) return 2;
    return (has_days == 1) ? 0 : 1;
}
static i64 cp_missing_mask(i64 has_days, i64 d, i64 dk, i64 tr, i64 sr) {
    if ((dk != 0 && dk != 1) || (tr != 0 && tr != 1) || (sr != 0 && sr != 1)) return -1;
    i64 m = 0;
    if (!cp_days_valid(has_days, d)) m |= 1;
    if (dk == 0) m |= 2;
    if (tr == 0) m |= 4;
    if (sr == 0) m |= 8;
    return m;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (cp_policy_status(1, 3000, 1, 1, 1, 1) == 3) (*gp)++; else (*gf)++;
    if (cp_policy_status(1, 3000, 1, 1, 1, 2) == 4) (*gp)++; else (*gf)++;
    if (cp_policy_status(1, 3000, 1, 1, 1, 3) == 5) (*gp)++; else (*gf)++;
    if (cp_policy_status(1, 3000, 1, 1, 1, 9) == 6) (*gp)++; else (*gf)++;
    if (cp_policy_status(1, 3000, 2, 1, 1, 0) == 6) (*gp)++; else (*gf)++;
    if (cp_proposed_days(1, 36501) == -1) (*gp)++; else (*gf)++;
    if (cp_policy_status(1, 36501, 1, 1, 1, 0) == 2) (*gp)++; else (*gf)++;
    if (cp_missing_mask(1, 3000, 1, 5, 1) == -1) (*gp)++; else (*gf)++;
    /* Law 1: proposed_days >= 1500 and >= input across 0..36500 */
    int l1 = 1;
    for (i64 d = 0; d <= 36500; d += 250) {
        i64 p = cp_proposed_days(1, d);
        if (p < 1500 || p < d) l1 = 0;
    }
    if (l1) (*gp)++; else (*gf)++;
    /* Law 2: non-zero request flags never authorize */
    if (cp_policy_status(1, 1500, 1, 1, 1, 1) >= 3 &&
        cp_policy_status(1, 1500, 1, 1, 1, 2) >= 3 &&
        cp_policy_status(1, 1500, 1, 1, 1, 3) >= 3) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

typedef struct { i64 hd, d, dk, tr, sr, exp_p, exp_st, exp_m; } Case;
static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    const Case cases[12] = {
        {1,    0, 1, 1, 1, 1500, 0,  0},
        {1,  700, 1, 1, 1, 1500, 0,  0},
        {1, 1450, 1, 1, 1, 1500, 0,  0},
        {1, 1500, 1, 1, 1, 1500, 0,  0},
        {1, 1525, 1, 1, 1, 1525, 0,  0},
        {1, 3000, 1, 1, 1, 3000, 0,  0},
        {1, 4500, 1, 0, 0, 4500, 0, 12},
        {1, 6000, 0, 1, 1, 6000, 0,  2},
        {0,    0, 1, 1, 1,   -1, 1,  1},
        {0,    0, 0, 0, 0,   -1, 1, 15},
        {1, -500, 1, 1, 1,   -1, 2,  1},
        {2,    0, 1, 1, 1,   -1, 2,  1},
    };
    for (int i = 0; i < 12; i++) {
        if (cp_proposed_days(cases[i].hd, cases[i].d) == cases[i].exp_p &&
            cp_policy_status(cases[i].hd, cases[i].d, cases[i].dk, cases[i].tr, cases[i].sr, 0) == cases[i].exp_st &&
            cp_missing_mask(cases[i].hd, cases[i].d, cases[i].dk, cases[i].tr, cases[i].sr) == cases[i].exp_m) {
            (*pp)++;
        } else {
            (*pf)++;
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
        i64 v[6]; for (int i = 0; i < 6; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 6; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "days")) res = (n < 2) ? -1 : cp_proposed_days(v[0], v[1]);
        else if (str_eq(mode, "status")) res = (n < 6) ? -1 : cp_policy_status(v[0], v[1], v[2], v[3], v[4], v[5]);
        else if (str_eq(mode, "mask")) res = (n < 5) ? -1 : cp_missing_mask(v[0], v[1], v[2], v[3], v[4]);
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
        const char *tag = "carrier-payment-policy-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"carrier-payment-policy", 22);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_CARRIER_PAYMENT_POLICY PASS parity=" : "OM_VERIFY_CARRIER_PAYMENT_POLICY FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/12 guards=");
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
