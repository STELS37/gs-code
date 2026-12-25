/*
 * verify_carrier_dialogue_policy.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-carrier-dialogue-policy.mjs (10,786 B)
 * Mirrors integration/office-managers/carrier-dialogue-policy.gs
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

static int cd_bool(i64 v) { return v == 0 || v == 1; }
static int cd_status(i64 v) { return v >= 0 && v <= 3; }
static int cd_topic(i64 v) { return v >= 0 && v <= 2; }
static int cd_mask(i64 v) { return v >= 0 && v <= 63; }
static int cd_amount(i64 v) { return v >= 0 && v <= 1000000000L; }
static int cd_count(i64 v) { return v >= 0 && v <= 100000L; }
static int cd_active(i64 s) { return s == 1 || s == 2; }

static i64 cd_topic_satisfied(i64 tid, i64 mask) {
    if (!cd_topic(tid) || !cd_mask(mask)) return -1;
    if (tid == 1) return ((mask & 3) != 0) ? 1 : 0;
    if (tid == 2) return (((mask & 4) != 0) && ((mask & 24) != 0)) ? 1 : 0;
    return (mask >= 32) ? 1 : 0;
}
static i64 cd_prepay_per_trip(i64 amt, i64 as, i64 cov, i64 cs) {
    if (!cd_amount(amt) || !cd_status(as) || !cd_count(cov) || !cd_status(cs)) return -1;
    if (!cd_active(as) || !cd_active(cs) || amt <= 0 || cov <= 0) return 0;
    return amt / cov;
}
static i64 cd_total_trips(i64 trucks, i64 ts, i64 trips, i64 ps) {
    if (!cd_count(trucks) || !cd_status(ts) || !cd_count(trips) || !cd_status(ps)) return -1;
    if (!cd_active(ts) || !cd_active(ps) || trucks <= 0 || trips <= 0) return 0;
    return trucks * trips;
}
static i64 cd_trips_status(i64 trucks, i64 ts, i64 trips, i64 ps, i64 is_prop) {
    if (!cd_count(trucks) || !cd_status(ts) || !cd_count(trips) || !cd_status(ps) || !cd_bool(is_prop)) return -1;
    if (!cd_active(ts) || !cd_active(ps) || trucks <= 0 || trips <= 0) return 0;
    return (is_prop == 1) ? 2 : 1;
}
static i64 cd_impl_mask(i64 amt, i64 as, i64 cov, i64 cs, i64 trucks, i64 ts, i64 trips, i64 ps) {
    if (!cd_amount(amt) || !cd_status(as) || !cd_count(cov) || !cd_status(cs) ||
        !cd_count(trucks) || !cd_status(ts) || !cd_count(trips) || !cd_status(ps)) return -1;
    i64 bm = 0;
    if (cd_active(as) && cd_active(cs) && amt > 0 && cov > 0) bm |= 1;
    if (cd_active(ts) && cd_active(ps) && trucks > 0 && trips > 0) bm |= 2;
    return bm;
}
static i64 cd_cross_blocks(i64 has_ref, i64 sc) {
    if (!cd_bool(has_ref) || !cd_status(sc)) return -1;
    return (has_ref == 1 && sc == 1) ? 1 : 0;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (cd_topic_satisfied(3, 0) == -1) (*gp)++; else (*gf)++;
    if (cd_topic_satisfied(1, 64) == -1) (*gp)++; else (*gf)++;
    if (cd_topic_satisfied(-1, 0) == -1) (*gp)++; else (*gf)++;
    if (cd_prepay_per_trip(-5, 1, 2, 1) == -1) (*gp)++; else (*gf)++;
    if (cd_prepay_per_trip(100, 4, 2, 1) == -1) (*gp)++; else (*gf)++;
    if (cd_total_trips(5, 1, -1, 1) == -1) (*gp)++; else (*gf)++;
    if (cd_trips_status(5, 1, 10, 1, 2) == -1) (*gp)++; else (*gf)++;
    if (cd_cross_blocks(2, 1) == -1 && cd_cross_blocks(1, 4) == -1) (*gp)++; else (*gf)++;
    /* Law 1: product & division bounds */
    if (cd_total_trips(100000, 1, 100000, 1) == 10000000000L &&
        cd_prepay_per_trip(1000000000L, 1, 1, 1) == 1000000000L) (*gp)++; else (*gf)++;
    /* Law 2: cross_channel_blocks only when has_ref==1 && state==PENDING(1) */
    int l2 = 1;
    for (i64 h = 0; h <= 1; h++) {
        for (i64 s = 0; s <= 3; s++) {
            if (cd_cross_blocks(h, s) != ((h == 1 && s == 1) ? 1 : 0)) l2 = 0;
        }
    }
    if (l2) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    const i64 tc[15][3] = {
        {1,0,0},{1,1,1},{1,2,1},{1,3,1},{1,4,0},
        {2,0,0},{2,4,0},{2,8,0},{2,12,1},{2,20,1},{2,28,1},
        {0,0,0},{0,31,0},{0,32,1},{0,63,1}
    };
    for (int i = 0; i < 15; i++) {
        if (cd_topic_satisfied(tc[i][0], tc[i][1]) == tc[i][2]) (*pp)++; else (*pf)++;
    }
    const i64 pc[8][5] = {
        {1000000,1,4,1,250000}, {1000000,1,3,1,333333}, {500000,2,2,1,250000}, {1000000,3,4,1,0},
        {1000000,1,4,3,0}, {1000000,0,4,1,0}, {0,1,4,1,0}, {1000000,1,0,1,0}
    };
    for (int i = 0; i < 8; i++) {
        if (cd_prepay_per_trip(pc[i][0], pc[i][1], pc[i][2], pc[i][3]) == pc[i][4]) (*pp)++; else (*pf)++;
    }
    const i64 trc[6][5] = {
        {5,1,10,1,50}, {12,1,4,2,48}, {5,3,10,1,0}, {5,1,10,0,0}, {0,1,10,1,0}, {3,2,7,2,21}
    };
    for (int i = 0; i < 6; i++) {
        if (cd_total_trips(trc[i][0], trc[i][1], trc[i][2], trc[i][3]) == trc[i][4]) (*pp)++; else (*pf)++;
    }
    const i64 tsc[5][6] = {
        {5,1,10,1,0,1}, {5,1,10,1,1,2}, {5,3,10,1,0,0}, {5,1,0,1,1,0}, {2,2,3,2,1,2}
    };
    for (int i = 0; i < 5; i++) {
        if (cd_trips_status(tsc[i][0], tsc[i][1], tsc[i][2], tsc[i][3], tsc[i][4]) == tsc[i][5]) (*pp)++; else (*pf)++;
    }
    const i64 mc[5][9] = {
        {1000000,1,4,1, 5,1,10,1, 3},
        {1000000,1,4,1, 5,3,10,1, 1},
        {1000000,3,4,1, 5,1,10,1, 2},
        {0,0,0,0, 0,0,0,0, 0},
        {50000,2,2,2, 3,2,4,2, 3}
    };
    for (int i = 0; i < 5; i++) {
        if (cd_impl_mask(mc[i][0],mc[i][1],mc[i][2],mc[i][3],mc[i][4],mc[i][5],mc[i][6],mc[i][7]) == mc[i][8]) (*pp)++; else (*pf)++;
    }
    const i64 xc[6][3] = {
        {0,0,0},{0,1,0},{1,1,1},{1,2,0},{1,3,0},{1,0,0}
    };
    for (int i = 0; i < 6; i++) {
        if (cd_cross_blocks(xc[i][0], xc[i][1]) == xc[i][2]) (*pp)++; else (*pf)++;
    }
    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[8]; for (int i = 0; i < 8; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 8; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "topic")) res = (n < 2) ? -1 : cd_topic_satisfied(v[0], v[1]);
        else if (str_eq(mode, "prepay")) res = (n < 4) ? -1 : cd_prepay_per_trip(v[0], v[1], v[2], v[3]);
        else if (str_eq(mode, "trips")) res = (n < 4) ? -1 : cd_total_trips(v[0], v[1], v[2], v[3]);
        else if (str_eq(mode, "status")) res = (n < 5) ? -1 : cd_trips_status(v[0], v[1], v[2], v[3], v[4]);
        else if (str_eq(mode, "mask")) res = (n < 8) ? -1 : cd_impl_mask(v[0],v[1],v[2],v[3],v[4],v[5],v[6],v[7]);
        else if (str_eq(mode, "cross")) res = (n < 2) ? -1 : cd_cross_blocks(v[0], v[1]);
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
        const char *tag = "carrier-dialogue-policy-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"carrier-dialogue-policy", 23);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_CARRIER_DIALOGUE_POLICY PASS parity=" : "OM_VERIFY_CARRIER_DIALOGUE_POLICY FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/45 guards=");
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
