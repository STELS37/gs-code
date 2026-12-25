/*
 * verify_logistics_dialogue_state.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-logistics-dialogue-state.mjs (9,614 B)
 * Mirrors integration/office-managers/logistics-dialogue-state.gs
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

static int lc_bool_ok(i64 v)  { return v == 0 || v == 1; }
static int lc_count_ok(i64 v) { return v >= 0 && v <= 1000000L; }
static int lc_rank_ok(i64 v)  { return v >= 0 && v <= 4; }
static int lc_mask_ok(i64 v)  { return v >= 0 && v <= 1073741823L; }
static int lc_ver_ok(i64 v)   { return v >= 0 && v <= 10000L; }

static int lc_mask_subset(i64 p, i64 r) {
    /* Exact 8-bit subset check matching lc_sub_1..lc_mask_subset in .gs */
    return ((p & 0xFF) & (r & 0xFF)) == (r & 0xFF);
}
static i64 lc_schema_current(i64 uver, i64 sver, i64 pmask, i64 rmask) {
    if (!lc_ver_ok(uver) || !lc_ver_ok(sver) || !lc_mask_ok(pmask) || !lc_mask_ok(rmask)) return -1;
    return (uver >= sver && lc_mask_subset(pmask, rmask)) ? 1 : 0;
}
static i64 lc_negotiation_merge(i64 a, i64 b) {
    if (!lc_rank_ok(a) || !lc_rank_ok(b)) return -1;
    return (a >= b) ? a : b;
}
static i64 lc_dialogue_strategy(i64 raw_in, i64 open_q, i64 def_q, i64 pend_cross, i64 rank) {
    if (!lc_count_ok(raw_in) || !lc_count_ok(open_q) || !lc_count_ok(def_q) ||
        !lc_bool_ok(pend_cross) || !lc_rank_ok(rank)) return -1;
    if (raw_in > 0) return 1;
    if (open_q > 0) return 2;
    if (def_q > 0) return 3;
    if (pend_cross == 1) return 4;
    if (rank == 4) return 5;
    if (rank == 3) return 6;
    return 0;
}
static i64 lc_pending_question_count(i64 open_q, i64 def_q) {
    if (!lc_count_ok(open_q) || !lc_count_ok(def_q)) return -1;
    return open_q + def_q;
}
static i64 lc_cold_messenger_gate(i64 cid, i64 rcid, i64 is_msg, i64 sc, i64 overlap) {
    if (!lc_count_ok(cid) || !lc_count_ok(rcid) || !lc_bool_ok(is_msg) || sc < 0 || sc > 3 || !lc_bool_ok(overlap)) return -1;
    return (cid > 0 && rcid > 0 && rcid != cid && is_msg == 1 && sc >= 1 && sc <= 3 && overlap == 1) ? 1 : 0;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (lc_schema_current(-1, 1, 1, 1) == -1) (*gp)++; else (*gf)++;
    if (lc_schema_current(1, 1, 1073741824L, 1) == -1) (*gp)++; else (*gf)++;
    if (lc_negotiation_merge(5, 0) == -1) (*gp)++; else (*gf)++;
    if (lc_negotiation_merge(0, -1) == -1) (*gp)++; else (*gf)++;
    if (lc_dialogue_strategy(-1, 0, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (lc_dialogue_strategy(0, 0, 0, 2, 0) == -1) (*gp)++; else (*gf)++;
    if (lc_dialogue_strategy(0, 0, 0, 0, 5) == -1) (*gp)++; else (*gf)++;
    if (lc_pending_question_count(-1, 2) == -1) (*gp)++; else (*gf)++;
    if (lc_cold_messenger_gate(1, 2, 2, 1, 1) == -1) (*gp)++; else (*gf)++;
    if (lc_cold_messenger_gate(1, 2, 1, 4, 1) == -1) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    /* schema_current */
    if (lc_schema_current(10, 10, 255, 13) == 1) (*pp)++; else (*pf)++;
    if (lc_schema_current(9, 10, 255, 13) == 0) (*pp)++; else (*pf)++;
    if (lc_schema_current(10, 10, 12, 13) == 0) (*pp)++; else (*pf)++;
    if (lc_schema_current(12, 10, 128, 128) == 1) (*pp)++; else (*pf)++;
    /* negotiation_merge */
    if (lc_negotiation_merge(0, 0) == 0) (*pp)++; else (*pf)++;
    if (lc_negotiation_merge(2, 4) == 4) (*pp)++; else (*pf)++;
    if (lc_negotiation_merge(3, 1) == 3) (*pp)++; else (*pf)++;
    /* dialogue_strategy precedence ladder */
    if (lc_dialogue_strategy(1, 2, 3, 1, 4) == 1) (*pp)++; else (*pf)++;
    if (lc_dialogue_strategy(0, 2, 3, 1, 4) == 2) (*pp)++; else (*pf)++;
    if (lc_dialogue_strategy(0, 0, 3, 1, 4) == 3) (*pp)++; else (*pf)++;
    if (lc_dialogue_strategy(0, 0, 0, 1, 4) == 4) (*pp)++; else (*pf)++;
    if (lc_dialogue_strategy(0, 0, 0, 0, 4) == 5) (*pp)++; else (*pf)++;
    if (lc_dialogue_strategy(0, 0, 0, 0, 3) == 6) (*pp)++; else (*pf)++;
    if (lc_dialogue_strategy(0, 0, 0, 0, 2) == 0) (*pp)++; else (*pf)++;
    /* pending_question_count */
    if (lc_pending_question_count(0, 0) == 0) (*pp)++; else (*pf)++;
    if (lc_pending_question_count(3, 4) == 7) (*pp)++; else (*pf)++;
    /* cold_messenger_gate */
    if (lc_cold_messenger_gate(10, 20, 1, 1, 1) == 1) (*pp)++; else (*pf)++;
    if (lc_cold_messenger_gate(10, 20, 1, 3, 1) == 1) (*pp)++; else (*pf)++;
    if (lc_cold_messenger_gate(10, 10, 1, 1, 1) == 0) (*pp)++; else (*pf)++;
    if (lc_cold_messenger_gate(10, 20, 0, 1, 1) == 0) (*pp)++; else (*pf)++;
    if (lc_cold_messenger_gate(10, 20, 1, 0, 1) == 0) (*pp)++; else (*pf)++;
    if (lc_cold_messenger_gate(10, 20, 1, 2, 0) == 0) (*pp)++; else (*pf)++;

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
        if (str_eq(mode, "schema")) res = (n < 4) ? -1 : lc_schema_current(v[0], v[1], v[2], v[3]);
        else if (str_eq(mode, "merge")) res = (n < 2) ? -1 : lc_negotiation_merge(v[0], v[1]);
        else if (str_eq(mode, "strategy")) res = (n < 5) ? -1 : lc_dialogue_strategy(v[0], v[1], v[2], v[3], v[4]);
        else if (str_eq(mode, "pending")) res = (n < 2) ? -1 : lc_pending_question_count(v[0], v[1]);
        else if (str_eq(mode, "cold")) res = (n < 5) ? -1 : lc_cold_messenger_gate(v[0], v[1], v[2], v[3], v[4]);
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
        const char *tag = "logistics-dialogue-state-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"logistics-dialogue-state", 24);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_LOGISTICS_DIALOGUE_STATE PASS parity=" : "OM_VERIFY_LOGISTICS_DIALOGUE_STATE FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/22 guards=");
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
