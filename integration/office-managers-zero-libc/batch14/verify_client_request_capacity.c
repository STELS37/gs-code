/*
 * verify_client_request_capacity.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-client-request-capacity.mjs (13,105 B)
 * Mirrors integration/office-managers/client-request-capacity.gs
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

static int is_bool(i64 v) { return v == 0 || v == 1; }
static i64 cap_offer(i64 st, i64 qty, i64 hv, i64 hr, i64 rate, i64 hreq) {
    if (!is_bool(hv) || !is_bool(hr) || !is_bool(hreq) || hreq == 0) return -1;
    if (st != 1 && st != 2) return -2;
    if (qty <= 0) return -3;
    if (qty > 1000000L) return -7;
    if (st == 2 && qty != 1) return -4;
    if (st == 2 && hv == 0) return -5;
    if (hr == 1 && rate <= 0) return -6;
    return 0;
}
static i64 cap_window(i64 mode, i64 hs, i64 sts, i64 he, i64 ets, i64 now) {
    if ((mode != 1 && mode != 2 && mode != 3) || !is_bool(hs) || !is_bool(he) ||
        sts < 0 || ets < 0 || now < 0) return -1;
    if (mode == 1) {
        if (hs != he) return -2;
        if (hs == 0) return 0;
        return (ets <= sts) ? -3 : 0;
    }
    if (mode == 2) {
        if (hs == 0) return -5;
        if (he == 0) return -6;
        return (ets <= sts) ? -3 : 0;
    }
    if (he == 0) return -6;
    return (ets <= now) ? -4 : 0;
}
static i64 cap_reserve(i64 ver, i64 verified, i64 reserved, i64 rq, i64 own, i64 reloc, i64 hwin) {
    if (!is_bool(own) || !is_bool(hwin)) return -1;
    if (ver < 0) return -2;
    if (verified <= 0 || reserved < 0 || rq <= 0) return -3;
    if (verified > 1000000L || reserved > 1000000L || rq > 1000000L) return -8;
    if (own == 1 && (verified != 1 || rq != 1)) return -4;
    if (own == 1 && reloc < 0) return -5;
    if (own == 1 && hwin == 0) return -6;
    if (reserved + rq > verified) return -7;
    return verified - reserved - rq;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (cap_reserve(1, 10, 4, 6, 0, 0, 1) == 0) (*gp)++; else (*gf)++;
    if (cap_reserve(2, 10, 3, 2, 0, 0, 0) == 5) (*gp)++; else (*gf)++;
    if (cap_reserve(1, 10, 7, 4, 0, 0, 1) == -7) (*gp)++; else (*gf)++;
    if (cap_reserve(-1, 5, 0, 1, 0, 0, 1) == -2) (*gp)++; else (*gf)++;
    if (cap_reserve(0, 5, 0, 0, 0, 0, 1) == -3) (*gp)++; else (*gf)++;
    if (cap_reserve(0, 2, 0, 1, 1, 15, 1) == -4) (*gp)++; else (*gf)++;
    if (cap_reserve(0, 1, 0, 1, 1, -5, 1) == -5) (*gp)++; else (*gf)++;
    if (cap_reserve(0, 1, 0, 1, 1, 15, 0) == -6) (*gp)++; else (*gf)++;
    if (cap_reserve(0, 1000001, 0, 1, 0, 0, 1) == -8) (*gp)++; else (*gf)++;
    if (cap_offer(1, 1000001, 0, 0, 0, 1) == -7) (*gp)++; else (*gf)++;
    if (cap_window(9, 0, 0, 0, 0, 0) == -1) (*gp)++; else (*gf)++;
    /* Law: over-allocation always fails closed (-7) */
    if (cap_reserve(0, 100, 100, 1, 0, 0, 1) == -7 &&
        cap_offer(2, 1, 1, 0, 0, 1) == 0 &&
        cap_reserve(0, 1, 0, 1, 1, 0, 1) == 0) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    const i64 oc[9][7] = {
        {1,  3, 0, 1, 150050, 1,  0},
        {1, 10, 0, 0,      0, 1,  0},
        {2,  1, 1, 1, 250000, 1,  0},
        {3,  1, 0, 0,      0, 1, -2},
        {1,  0, 0, 0,      0, 1, -3},
        {2,  2, 1, 0,      0, 1, -4},
        {2,  1, 0, 0,      0, 1, -5},
        {1,  1, 0, 1,  -1000, 1, -6},
        {1,  1, 0, 0,      0, 0, -1},
    };
    for (int i = 0; i < 9; i++) {
        if (cap_offer(oc[i][0],oc[i][1],oc[i][2],oc[i][3],oc[i][4],oc[i][5]) == oc[i][6]) (*pp)++; else (*pf)++;
    }
    const i64 wc[9][7] = {
        {1, 0,    0, 0,    0, 1000,  0},
        {1, 1, 1000, 1, 2000,  500,  0},
        {1, 1, 1000, 0,    0,  500, -2},
        {1, 1, 2000, 1, 1000,  500, -3},
        {2, 1, 1000, 1, 2000,  500,  0},
        {2, 0,    0, 1, 2000,  500, -5},
        {2, 1, 2000, 1, 1000,  500, -3},
        {3, 0,    0, 1, 2000, 1000,  0},
        {3, 0,    0, 1,  900, 1000, -4},
    };
    for (int i = 0; i < 9; i++) {
        if (cap_window(wc[i][0],wc[i][1],wc[i][2],wc[i][3],wc[i][4],wc[i][5]) == wc[i][6]) (*pp)++; else (*pf)++;
    }
    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[7]; for (int i = 0; i < 7; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 7; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "offer")) res = (n < 6) ? -1 : cap_offer(v[0],v[1],v[2],v[3],v[4],v[5]);
        else if (str_eq(mode, "window")) res = (n < 6) ? -1 : cap_window(v[0],v[1],v[2],v[3],v[4],v[5]);
        else if (str_eq(mode, "reserve")) res = (n < 7) ? -1 : cap_reserve(v[0],v[1],v[2],v[3],v[4],v[5],v[6]);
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
        const char *tag = "client-request-capacity-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"client-request-capacity", 23);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_CLIENT_REQUEST_CAPACITY PASS parity=" : "OM_VERIFY_CLIENT_REQUEST_CAPACITY FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/18 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/12 total=");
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
