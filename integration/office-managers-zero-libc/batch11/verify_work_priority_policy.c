/*
 * verify_work_priority_policy.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-work-priority-policy.mjs (8,817 B)
 * Mirrors integration/office-managers/work-priority-policy.gs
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

static int wp_bool_ok(i64 v)  { return v == 0 || v == 1; }
static int wp_limit_ok(i64 v) { return v >= -1000 && v <= 10000; }
static int wp_count_ok(i64 v) { return v >= 0 && v <= 1000000L; }
static int wp_epoch_ok(i64 v) { return v >= 0 && v <= 4000000000L; }
static int wp_prio_ok(i64 v)  { return v >= -10000 && v <= 10000; }

static i64 wp_clamp_limit(i64 raw) {
    if (!wp_limit_ok(raw)) return -1;
    if (raw < 1) return 1;
    return (raw > 20) ? 20 : raw;
}
static i64 wp_live_intake_lease(i64 cl, i64 he, i64 ev, i64 etz, i64 ee, i64 now) {
    if (!wp_bool_ok(cl) || !wp_bool_ok(he) || !wp_bool_ok(ev) || !wp_bool_ok(etz) ||
        !wp_epoch_ok(ee) || !wp_epoch_ok(now)) return -1;
    if (cl == 0) return 0;
    if (he == 0 || ev == 0 || etz == 0) return 1;
    return (ee > now) ? 1 : 0;
}
static i64 wp_packet_shown(i64 pending) {
    if (!wp_count_ok(pending)) return -1;
    return (pending < 16) ? pending : 16;
}
static i64 wp_packet_remaining(i64 pending) {
    if (!wp_count_ok(pending)) return -1;
    return (pending > 16) ? (pending - 16) : 0;
}
static i64 wp_packet_has_more(i64 pending) {
    if (!wp_count_ok(pending)) return -1;
    return (pending > 16) ? 1 : 0;
}
static i64 wp_obligation_claimable(i64 tm, i64 cf, i64 wl) {
    if (!wp_bool_ok(tm) || !wp_bool_ok(cf) || !wp_bool_ok(wl)) return -1;
    return (tm == 1 && cf == 1 && wl == 0) ? 1 : 0;
}
static i64 wp_compare_obligations(i64 pa, i64 oa, i64 da, i64 pb, i64 ob, i64 db) {
    if (!wp_prio_ok(pa) || !wp_bool_ok(oa) || !wp_epoch_ok(da) ||
        !wp_prio_ok(pb) || !wp_bool_ok(ob) || !wp_epoch_ok(db)) return -2;
    if (pa > pb) return -1;
    if (pa < pb) return 1;
    if (oa > ob) return -1;
    if (oa < ob) return 1;
    if (da < db) return -1;
    if (da > db) return 1;
    return 0;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (wp_clamp_limit(-1001) == -1) (*gp)++; else (*gf)++;
    if (wp_clamp_limit(10001) == -1) (*gp)++; else (*gf)++;
    if (wp_live_intake_lease(2, 1, 1, 1, 100, 50) == -1) (*gp)++; else (*gf)++;
    if (wp_live_intake_lease(1, 0, 0, 0, 0, 50) == 1) (*gp)++; else (*gf)++;
    if (wp_live_intake_lease(1, 1, 0, 1, 100, 50) == 1) (*gp)++; else (*gf)++;
    if (wp_live_intake_lease(1, 1, 1, 0, 100, 50) == 1) (*gp)++; else (*gf)++;
    if (wp_packet_shown(-1) == -1) (*gp)++; else (*gf)++;
    if (wp_packet_remaining(1000001L) == -1) (*gp)++; else (*gf)++;
    if (wp_obligation_claimable(2, 1, 0) == -1) (*gp)++; else (*gf)++;
    if (wp_compare_obligations(10001, 0, 100, 1, 0, 100) == -2) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    /* clamp_limit */
    if (wp_clamp_limit(-5) == 1) (*pp)++; else (*pf)++;
    if (wp_clamp_limit(0) == 1) (*pp)++; else (*pf)++;
    if (wp_clamp_limit(12) == 12) (*pp)++; else (*pf)++;
    if (wp_clamp_limit(25) == 20) (*pp)++; else (*pf)++;
    /* live_intake_lease */
    if (wp_live_intake_lease(0, 0, 0, 0, 0, 100) == 0) (*pp)++; else (*pf)++;
    if (wp_live_intake_lease(1, 1, 1, 1, 200, 100) == 1) (*pp)++; else (*pf)++;
    if (wp_live_intake_lease(1, 1, 1, 1, 100, 100) == 0) (*pp)++; else (*pf)++;
    if (wp_live_intake_lease(1, 1, 1, 1, 99, 100) == 0) (*pp)++; else (*pf)++;
    /* packet capping */
    if (wp_packet_shown(0) == 0 && wp_packet_remaining(0) == 0 && wp_packet_has_more(0) == 0) (*pp)++; else (*pf)++;
    if (wp_packet_shown(16) == 16 && wp_packet_remaining(16) == 0 && wp_packet_has_more(16) == 0) (*pp)++; else (*pf)++;
    if (wp_packet_shown(25) == 16 && wp_packet_remaining(25) == 9 && wp_packet_has_more(25) == 1) (*pp)++; else (*pf)++;
    /* claimable */
    if (wp_obligation_claimable(1, 1, 0) == 1) (*pp)++; else (*pf)++;
    if (wp_obligation_claimable(0, 1, 0) == 0) (*pp)++; else (*pf)++;
    if (wp_obligation_claimable(1, 0, 0) == 0) (*pp)++; else (*pf)++;
    if (wp_obligation_claimable(1, 1, 1) == 0) (*pp)++; else (*pf)++;
    /* compare_obligations */
    if (wp_compare_obligations(5, 0, 999, 3, 1, 100) == -1) (*pp)++; else (*pf)++;
    if (wp_compare_obligations(3, 1, 100, 5, 0, 999) == 1) (*pp)++; else (*pf)++;
    if (wp_compare_obligations(5, 1, 999, 5, 0, 100) == -1) (*pp)++; else (*pf)++;
    if (wp_compare_obligations(5, 1, 100, 5, 1, 200) == -1) (*pp)++; else (*pf)++;
    if (wp_compare_obligations(5, 1, 200, 5, 1, 200) == 0) (*pp)++; else (*pf)++;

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
        if (str_eq(mode, "clamp")) res = (n < 1) ? -1 : wp_clamp_limit(v[0]);
        else if (str_eq(mode, "lease")) res = (n < 6) ? -1 : wp_live_intake_lease(v[0], v[1], v[2], v[3], v[4], v[5]);
        else if (str_eq(mode, "shown")) res = (n < 1) ? -1 : wp_packet_shown(v[0]);
        else if (str_eq(mode, "rem")) res = (n < 1) ? -1 : wp_packet_remaining(v[0]);
        else if (str_eq(mode, "more")) res = (n < 1) ? -1 : wp_packet_has_more(v[0]);
        else if (str_eq(mode, "claim")) res = (n < 3) ? -1 : wp_obligation_claimable(v[0], v[1], v[2]);
        else if (str_eq(mode, "cmp")) res = (n < 6) ? -2 : wp_compare_obligations(v[0], v[1], v[2], v[3], v[4], v[5]);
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
        const char *tag = "work-priority-policy-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"work-priority-policy", 20);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_WORK_PRIORITY_POLICY PASS parity=" : "OM_VERIFY_WORK_PRIORITY_POLICY FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/20 guards=");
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
