/*
 * verify_contract_semantics.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-contract-semantics.mjs (17,117 B)
 *
 * Linked directly with ../../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.o via:
 *   ld -static --no-dynamic-linker -s -nostdlib -e _start
 * Zero libc, zero Python, zero Node, zero heap allocator, INTERP=0 DYN_SEC=0 NEEDED=0.
 */

typedef unsigned char  u8;
typedef unsigned short u16;
typedef unsigned int   u32;
typedef unsigned long  u64;
typedef long           i64;

typedef struct {
    u8 *base;
    u64 cap;
    u64 pos;
} Arena;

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

static u8 g_out_buf[16384];
static u8 g_jscratch_buf[2048];
static Arena g_out;
static Arena g_jscratch;

static int str_eq(const char *a, const char *b) {
    u64 la = gs_cstr_len(a);
    u64 lb = gs_cstr_len(b);
    return la == lb && (int)gs_mem_eq((const u8 *)a, (const u8 *)b, la);
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    u64 i = 0;
    if (s[0] == '-') {
        neg = 1;
        i = 1;
        if (!s[1]) return 0;
    }
    i64 val = 0;
    for (; s[i]; i++) {
        u8 c = (u8)s[i];
        if (c < '0' || c > '9') return 0;
        if (val > 900000000000000000L) return 0;
        val = val * 10 + (i64)(c - '0');
    }
    *out = neg ? -val : val;
    return 1;
}

static void write_cstr(i64 fd, const char *s) {
    (void)gs_sys_write_all(fd, s, gs_cstr_len(s));
}

static void write_i64_line(i64 fd, i64 v) {
    u8 buf[64];
    Arena a;
    gs_arena_init(&a, buf, sizeof(buf));
    (void)gs_arena_append_i64_dec(&a, v);
    (void)gs_arena_append_u8(&a, '\n');
    (void)gs_sys_write_all(fd, a.base, a.pos);
}

static inline int bool_ok(i64 v) { return v == 0 || v == 1; }
static inline i64 max2(i64 a, i64 b) { return a >= b ? a : b; }

static i64 cs_level_order_core(
    i64 inc, i64 ex, i64 ec, i64 cm, i64 pr, i64 tg, i64 ak,
    i64 bm, i64 cok, i64 tok, i64 uok, i64 no_emb, i64 sc_ok, i64 fin_ok
) {
    if (!bool_ok(inc) || !bool_ok(bm) || !bool_ok(cok) || !bool_ok(tok)
        || !bool_ok(uok) || !bool_ok(no_emb) || !bool_ok(sc_ok) || !bool_ok(fin_ok)) {
        return -1;
    }
    i64 m = 0;
    if (inc == 1 && ex > 0 && ec > 0 && ec < ex) m |= 1;
    if (ec > 0 && cm > 0 && cm < ec) m |= 2;
    if (ec > 0 && cm > 0 && pr > 0 && pr < max2(ec, cm)) m |= 4;
    if (pr > 0 && tg > 0 && tg < pr) m |= 8;
    if (tg > 0 && ak > 0 && ak < tg) m |= 16;
    if (bm == 0) m |= 32;
    if (cok == 0) m |= 64;
    if (tok == 0) m |= 128;
    if (uok == 0) m |= 256;
    if (no_emb == 0) m |= 512;
    if (sc_ok == 0) m |= 1024;
    if (fin_ok == 0) m |= 2048;
    if ((inc == 1 && ex <= 0) || ec <= 0 || cm <= 0 || pr <= 0 || tg <= 0 || ak <= 0) m |= 4096;
    return m;
}

static i64 cs_distribution_core(i64 p10, i64 p50, i64 p75, i64 p90, i64 p95, i64 low, i64 high) {
    i64 m = 0;
    if (p10 < 0 || p50 < 0 || p75 < 0 || p90 < 0 || p95 < 0 || low < 0 || high < 0) m |= 32;
    if (p10 > 0) {
        if (p50 > 0 ? p50 < p10 : (p75 > 0 ? p75 < p10 : (p90 > 0 ? p90 < p10 : (p95 > 0 ? p95 < p10 : 0)))) m |= 1;
    }
    if (p50 > 0) {
        if (p75 > 0 ? p75 < p50 : (p90 > 0 ? p90 < p50 : (p95 > 0 ? p95 < p50 : 0))) m |= 2;
    }
    if (p75 > 0) {
        if (p90 > 0 ? p90 < p75 : (p95 > 0 ? p95 < p75 : 0)) m |= 4;
    }
    if (p90 > 0 && p95 > 0 && p95 < p90) m |= 8;
    if (low > 0 && high > 0 && low > high) m |= 16;
    return m;
}

static i64 cs_quote_decision_core(
    i64 lm, i64 cl, i64 pr, i64 bm, i64 cok, i64 tok, i64 uok, i64 no_emb,
    i64 qcls, i64 act, i64 vu_ts
) {
    if (lm < 0 || !bool_ok(bm) || !bool_ok(cok) || !bool_ok(tok) || !bool_ok(uok) || !bool_ok(no_emb)
        || qcls < 0 || qcls > 2 || act < 0 || act > 2 || vu_ts < 0) {
        return -1;
    }
    i64 m = 0;
    if (lm != 0) m |= 1;
    if (cl <= 0) m |= 2;
    if (bm == 0 || cok == 0 || tok == 0 || uok == 0 || no_emb == 0) m |= 4;
    if (cl > 0 && pr > 0 && cl < pr) m |= 8;
    if (qcls == 2 && act != 1) m |= 16;
    if (act == 1 && qcls != 1 && qcls != 2) m |= 32;
    if (vu_ts <= 0) m |= 64;
    if (cok == 0 || tok == 0 || uok == 0 || no_emb == 0) m |= 128;
    return m;
}

static i64 cs_send_gate_core(
    i64 imm, i64 fp_ok, i64 ev_ok, i64 ver_ok, i64 gmask, i64 dg_ok,
    i64 ids_ok, i64 act_ok, i64 cr, i64 sv, i64 qv, i64 now
) {
    if (!bool_ok(imm) || !bool_ok(fp_ok) || !bool_ok(ev_ok) || !bool_ok(ver_ok)
        || gmask < 0 || gmask > 15 || !bool_ok(dg_ok) || !bool_ok(ids_ok) || !bool_ok(act_ok)
        || cr < 0 || sv < 0 || qv < 0 || now < 0) {
        return -1;
    }
    i64 m = 0;
    if (imm == 0) m |= 1;
    if (fp_ok == 0) m |= 2;
    if (ev_ok == 0) m |= 4;
    if (ver_ok == 0) m |= 8;
    if (gmask != 15) m |= 16;
    if (dg_ok == 0) m |= 32;
    if (ids_ok == 0) m |= 64;
    if (act_ok == 0) m |= 128;
    if (cr <= 0 || sv <= 0 || sv <= cr) m |= 256;
    if (qv <= 0 || qv <= now) m |= 512;
    if (sv <= 0 || sv <= now) m |= 1024;
    if (qv > 0 && sv > 0 && qv > sv) m |= 2048;
    return m;
}

static i64 level_vec(const i64 *v, i64 n) {
    return n < 14 ? -1 : cs_level_order_core(v[0],v[1],v[2],v[3],v[4],v[5],v[6],v[7],v[8],v[9],v[10],v[11],v[12],v[13]);
}
static i64 dist_vec(const i64 *v, i64 n) {
    return n < 7 ? -1 : cs_distribution_core(v[0],v[1],v[2],v[3],v[4],v[5],v[6]);
}
static i64 quote_vec(const i64 *v, i64 n) {
    return n < 11 ? -1 : cs_quote_decision_core(v[0],v[1],v[2],v[3],v[4],v[5],v[6],v[7],v[8],v[9],v[10]);
}
static i64 send_vec(const i64 *v, i64 n) {
    return n < 12 ? -1 : cs_send_gate_core(v[0],v[1],v[2],v[3],v[4],v[5],v[6],v[7],v[8],v[9],v[10],v[11]);
}

#define T0 1767225600L

static const i64 LEVEL_CASES[15][15] = {
    { 1, 90,100,110,120,130,140,1,1,1,1,1,1,1,    0 },
    { 0,  0,100,110,120,130,140,1,1,1,1,1,1,1,    0 },
    { 1,100, 90,110,120,130,140,1,1,1,1,1,1,1,    1 },
    { 1, 90,110,100,120,130,140,1,1,1,1,1,1,1,    2 },
    { 1, 90,100,120,115,130,140,1,1,1,1,1,1,1,    4 },
    { 1, 90,100,110,130,125,140,1,1,1,1,1,1,1,    8 },
    { 1, 90,100,110,120,140,135,1,1,1,1,1,1,1,   16 },
    { 1, 90,100,110,120,130,140,0,1,1,1,1,1,1,   32 },
    { 1, 90,100,110,120,130,140,1,0,1,1,1,1,1,   64 },
    { 1, 90,100,110,120,130,140,1,1,0,1,1,1,1,  128 },
    { 1, 90,100,110,120,130,140,1,1,1,0,1,1,1,  256 },
    { 1, 90,100,110,120,130,140,1,1,1,1,0,1,1,  512 },
    { 1, 90,100,110,120,130,140,1,1,1,1,1,0,1, 1024 },
    { 1, 90,100,110,120,130,140,1,1,1,1,1,1,0, 2048 },
    { 1, 90, -5,110,120,130,140,1,1,1,1,1,1,1, 4096 },
};

static const i64 DIST_CASES[10][8] = {
    { 10,20,30,40,50, 5,60,  0 },
    { 10, 0,30, 0,50, 5,60,  0 },
    { 25,20,30,40,50, 5,60,  1 },
    { 10,35,30,40,50, 5,60,  2 },
    { 10,20,45,40,50, 5,60,  4 },
    { 10,20,30,55,50, 5,60,  8 },
    { 30, 0,20, 0,50, 5,60,  1 },
    { 10,20,30,40,50,70,60, 16 },
    { 10,20,30,40,50,-1,60, 32 },
    {  0, 0, 0, 0, 0, 0, 0,  0 },
};

static const i64 QUOTE_CASES[10][12] = {
    { 0,130,120,1,1,1,1,1,2,1,T0,   0 },
    { 0,120,120,1,1,1,1,1,1,1,T0,   0 },
    { 0,110,120,1,1,1,1,1,2,1,T0,   8 },
    { 1,130,120,1,1,1,1,1,2,1,T0,   1 },
    { 0,130,120,0,1,1,1,1,2,1,T0,   4 },
    { 0,130,120,1,1,1,1,1,2,2,T0,  16 },
    { 0,130,120,1,1,1,1,1,0,1,T0,  32 },
    { 0,130,120,1,1,1,1,1,2,1, 0,  64 },
    { 0,130,120,1,1,0,1,1,2,1,T0, 132 },
    { 0, -1,120,1,1,1,1,1,2,1,T0,   2 },
};

static const i64 SEND_CASES[12][13] = {
    { 1,1,1,1,15,1,1,1,T0,      T0+3600, T0+1800, T0+600,    0 },
    { 0,1,1,1,15,1,1,1,T0,      T0+3600, T0+1800, T0+600,    1 },
    { 1,0,1,1,15,1,1,1,T0,      T0+3600, T0+1800, T0+600,    2 },
    { 1,1,0,1,15,1,1,1,T0,      T0+3600, T0+1800, T0+600,    4 },
    { 1,1,1,0,15,1,1,1,T0,      T0+3600, T0+1800, T0+600,    8 },
    { 1,1,1,1,14,1,1,1,T0,      T0+3600, T0+1800, T0+600,   16 },
    { 1,1,1,1,15,0,1,1,T0,      T0+3600, T0+1800, T0+600,   32 },
    { 1,1,1,1,15,1,0,1,T0,      T0+3600, T0+1800, T0+600,   64 },
    { 1,1,1,1,15,1,1,0,T0,      T0+3600, T0+1800, T0+600,  128 },
    { 1,1,1,1,15,1,1,1,T0+5000, T0+3600, T0+1800, T0+600,  256 },
    { 1,1,1,1,15,1,1,1,T0,      T0+3600, T0+500,  T0+600,  512 },
    { 1,1,1,1,15,1,1,1,T0,      T0+500,  T0+1800, T0+600, 3072 },
};

static int run_guards(i64 *gp, i64 *gf) {
    i64 empty[1] = { 0 };
    i64 s3[3] = { 1, 2, 3 };
    i64 l1[14] = { 2,90,100,110,120,130,140,1,1,1,1,1,1,1 };
    i64 l2[14] = { 1,90,100,110,120,130,140,1,1,1,1,1,1,5 };
    i64 q0[2]  = { 0,130 };
    i64 q1[11] = { -1,130,120,1,1,1,1,1,2,1,T0 };
    i64 q2[11] = {  0,130,120,1,1,1,1,1,9,1,T0 };
    i64 q3[11] = {  0,130,120,1,1,1,1,1,2,7,T0 };
    i64 g0[3]  = { 1,1,1 };
    i64 g1[12] = { 1,1,1,1,16,1,1,1,T0,T0+10,T0+5,T0 };
    i64 g2[12] = { 1,1,1,1,15,1,1,1,-1,T0+10,T0+5,T0 };

    if (level_vec(empty, 0) == -1) (*gp)++; else (*gf)++;
    if (level_vec(s3, 3)    == -1) (*gp)++; else (*gf)++;
    if (level_vec(l1, 14)   == -1) (*gp)++; else (*gf)++;
    if (level_vec(l2, 14)   == -1) (*gp)++; else (*gf)++;
    if (dist_vec(s3, 3)     == -1) (*gp)++; else (*gf)++;
    if (quote_vec(q0, 2)    == -1) (*gp)++; else (*gf)++;
    if (quote_vec(q1, 11)   == -1) (*gp)++; else (*gf)++;
    if (quote_vec(q2, 11)   == -1) (*gp)++; else (*gf)++;
    if (quote_vec(q3, 11)   == -1) (*gp)++; else (*gf)++;
    if (send_vec(g0, 3)     == -1) (*gp)++; else (*gf)++;
    if (send_vec(g1, 12)    == -1) (*gp)++; else (*gf)++;
    if (send_vec(g2, 12)    == -1) (*gp)++; else (*gf)++;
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
        if (str_eq(argv[2], "level")) { write_i64_line(1, level_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "dist"))  { write_i64_line(1, dist_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "quote")) { write_i64_line(1, quote_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "send"))  { write_i64_line(1, send_vec(vals, n)); return 0; }
        write_cstr(2, "ERR unknown eval target\n");
        return 2;
    }

    if (argc >= 2 && str_eq(argv[1], "--self-test-negative")) {
        i64 gp = 0, gf = 0;
        int rc = run_guards(&gp, &gf);
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        (void)gs_arena_append_cstr(&g_out, "NEGATIVE_GUARDS passed=");
        (void)gs_arena_append_i64_dec(&g_out, gp);
        (void)gs_arena_append_cstr(&g_out, " failed=");
        (void)gs_arena_append_i64_dec(&g_out, gf);
        (void)gs_arena_append_u8(&g_out, '\n');
        (void)gs_sys_write_all(1, g_out.base, g_out.pos);
        return rc;
    }

    i64 lp = 0, dp = 0, qp = 0, sp = 0, gp = 0, fail = 0;
    for (int i = 0; i < 15; i++) { if (level_vec(LEVEL_CASES[i], 14) == LEVEL_CASES[i][14]) lp++; else fail++; }
    for (int i = 0; i < 10; i++) { if (dist_vec(DIST_CASES[i], 7)    == DIST_CASES[i][7])  dp++; else fail++; }
    for (int i = 0; i < 10; i++) { if (quote_vec(QUOTE_CASES[i], 11) == QUOTE_CASES[i][11]) qp++; else fail++; }
    for (int i = 0; i < 12; i++) { if (send_vec(SEND_CASES[i], 12)   == SEND_CASES[i][12]) sp++; else fail++; }
    (void)run_guards(&gp, &fail);

    i64 parity = lp + dp + qp + sp;
    i64 total = parity + gp;
    static const char SIG[] = "contract-semantics-zero-libc-v1:level15:dist10:quote10:send12:guards12";
    u8 digest[32], hex[65];
    gs_sha256((const u8 *)SIG, gs_cstr_len(SIG), digest);
    gs_hex_encode(digest, 32, hex);
    hex[64] = 0;

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
    if (argc >= 2 && str_eq(argv[1], "--json")) {
        (void)gs_arena_append_u8(&g_out, '{');
        emit_kv_str(&g_out, "module", "contract-semantics", 1);
        emit_kv_str(&g_out, "status", fail == 0 ? "PASS" : "FAIL", 1);
        emit_kv_i64(&g_out, "level_passed", lp, 1);
        emit_kv_i64(&g_out, "dist_passed", dp, 1);
        emit_kv_i64(&g_out, "quote_passed", qp, 1);
        emit_kv_i64(&g_out, "send_passed", sp, 1);
        emit_kv_i64(&g_out, "parity_passed", parity, 1);
        emit_kv_i64(&g_out, "guards_passed", gp, 1);
        emit_kv_i64(&g_out, "total_passed", total, 1);
        emit_kv_i64(&g_out, "failed", fail, 1);
        emit_kv_str(&g_out, "suite_sha256", (const char *)hex, 0);
        (void)gs_arena_append_u8(&g_out, '}');
        if (gs_json_validate_strict(g_out.base, g_out.pos, &g_jscratch) != 0) {
            write_cstr(2, "ERR strict JSON validation failed\n");
            return 3;
        }
        (void)gs_arena_append_u8(&g_out, '\n');
    } else {
        (void)gs_arena_append_cstr(&g_out, "OM_VERIFY_CONTRACT_SEMANTICS ");
        (void)gs_arena_append_cstr(&g_out, fail == 0 ? "PASS" : "FAIL");
        (void)gs_arena_append_cstr(&g_out, " parity=");
        (void)gs_arena_append_i64_dec(&g_out, parity);
        (void)gs_arena_append_cstr(&g_out, "/47 guards=");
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

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "    mov (%rsp), %rdi\n"
    "    lea 8(%rsp), %rsi\n"
    "    and $-16, %rsp\n"
    "    call gs_main\n"
    "    mov %rax, %rdi\n"
    "    call gs_sys_exit_group\n"
);
