/*
 * verify_tender_price_guard.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-tender-price-guard.mjs (16,458 B)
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

static inline i64 i64_min(i64 a, i64 b) { return a <= b ? a : b; }
static inline i64 i64_max(i64 a, i64 b) { return a >= b ? a : b; }

static i64 buy_offer_mask_core(
    i64 amt, i64 cur, i64 unit, i64 tax, i64 kind, i64 from_pfx,
    i64 src_ok, i64 obs_ok, i64 obs_d, i64 vu_ok, i64 vu_d, i64 req_m, i64 match_m
) {
    i64 m = 0;
    if (amt <= 0 || amt > 2000000000L) m |= 1;
    if (cur != 1) m |= 2;
    if (unit != 1) m |= 4;
    if (tax != 1) m |= 8;
    if (kind < 1 || kind > 4) m |= 16;
    if (kind == 2 || from_pfx == 1) m |= 32;
    if (kind == 3) m |= 64;
    if (kind == 4) m |= 128;
    if (src_ok != 1) m |= 256;
    if (obs_ok != 1 || obs_d > 0) m |= 512;
    if (vu_ok != 1 || vu_d < 0) m |= 1024;
    if (obs_ok == 1 && vu_ok == 1 && vu_d < obs_d) m |= 2048;
    if (req_m != 15) m |= 4096;
    if (req_m == 15 && match_m != 15) m |= 8192;
    return m;
}

static i64 scope_status_core(i64 base, i64 m_lease, i64 m_drv, i64 m_cal, i64 ovlp, i64 m_ext, i64 err_cnt) {
    if (base <= 0 || base > 2000000000L || err_cnt < 0) return -1;
    if (err_cnt > 0) return 2;
    if (m_lease == 1 || m_drv == 1 || m_cal == 1 || ovlp == 1 || m_ext == 1) return 1;
    return 0;
}

static i64 scope_floor_core(i64 base, i64 v1, i64 v2, i64 v3, i64 v4, i64 err_cnt) {
    if (base <= 0 || base > 2000000000L || err_cnt != 0) return -1;
    i64 m = base;
    m = i64_max(m, i64_min(v1, 2000000000L));
    m = i64_max(m, i64_min(v2, 2000000000L));
    m = i64_max(m, i64_min(v3, 2000000000L));
    m = i64_max(m, i64_min(v4, 2000000000L));
    return m;
}

static i64 exposure_core(i64 base, i64 v1, i64 v2, i64 v3, i64 v4, i64 err_cnt) {
    i64 fl = scope_floor_core(base, v1, v2, v3, v4, err_cnt);
    return fl < 0 ? -1 : i64_max(0, fl - base);
}

static i64 mask_vec(const i64 *v, i64 n)   { return n < 13 ? -1 : buy_offer_mask_core(v[0],v[1],v[2],v[3],v[4],v[5],v[6],v[7],v[8],v[9],v[10],v[11],v[12]); }
static i64 status_vec(const i64 *v, i64 n) { return n < 7 ? -1 : scope_status_core(v[0],v[1],v[2],v[3],v[4],v[5],v[6]); }
static i64 floor_vec(const i64 *v, i64 n)  { return n < 6 ? -1 : scope_floor_core(v[0],v[1],v[2],v[3],v[4],v[5]); }
static i64 exp_vec(const i64 *v, i64 n)    { return n < 6 ? -1 : exposure_core(v[0],v[1],v[2],v[3],v[4],v[5]); }

static int run_guards(i64 *gp, i64 *gf) {
    i64 s2[2] = { 1, 2 };
    i64 bad_st[7] = { 0,0,0,0,0,0,0 };
    i64 neg_err[7] = { 100000,0,0,0,0,0,-1 };
    i64 bad_fl[6] = { 0,100000,110000,120000,130000,0 };
    i64 nz_err[6] = { 100000,110000,120000,130000,140000,1 };
    i64 ov_base[6] = { 2000000001L,100,100,100,100,0 };

    if (mask_vec(s2, 2) == -1) (*gp)++; else (*gf)++;
    if (status_vec(s2, 2) == -1) (*gp)++; else (*gf)++;
    if (status_vec(bad_st, 7) == -1) (*gp)++; else (*gf)++;
    if (status_vec(neg_err, 7) == -1) (*gp)++; else (*gf)++;
    if (floor_vec(s2, 2) == -1) (*gp)++; else (*gf)++;
    if (floor_vec(bad_fl, 6) == -1) (*gp)++; else (*gf)++;
    if (floor_vec(nz_err, 6) == -1) (*gp)++; else (*gf)++;
    if (floor_vec(ov_base, 6) == -1) (*gp)++; else (*gf)++;
    if (exp_vec(s2, 2) == -1) (*gp)++; else (*gf)++;
    if (exp_vec(bad_fl, 6) == -1) (*gp)++; else (*gf)++;
    if (exp_vec(nz_err, 6) == -1) (*gp)++; else (*gf)++;
    if (exp_vec(ov_base, 6) == -1) (*gp)++; else (*gf)++;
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
        if (str_eq(argv[2], "mask"))     { write_i64_line(1, mask_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "status"))   { write_i64_line(1, status_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "floor"))    { write_i64_line(1, floor_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "exposure")) { write_i64_line(1, exp_vec(vals, n)); return 0; }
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

    static const i64 MASKS[15][14] = {
        {150000,1,1,1,1,0,1,1,-60,1,3600,15,15,    0},
        {     0,1,1,1,1,0,1,1,-60,1,3600,15,15,    1},
        {150000,2,1,1,1,0,1,1,-60,1,3600,15,15,    2},
        {150000,1,2,1,1,0,1,1,-60,1,3600,15,15,    4},
        {150000,1,1,2,1,0,1,1,-60,1,3600,15,15,    8},
        {150000,1,1,1,0,0,1,1,-60,1,3600,15,15,   16},
        {150000,1,1,1,2,0,1,1,-60,1,3600,15,15,   32},
        {150000,1,1,1,3,0,1,1,-60,1,3600,15,15,   64},
        {150000,1,1,1,4,0,1,1,-60,1,3600,15,15,  128},
        {150000,1,1,1,1,0,0,1,-60,1,3600,15,15,  256},
        {150000,1,1,1,1,0,1,1, 60,1,3600,15,15,  512},
        {150000,1,1,1,1,0,1,1,-60,1, -10,15,15, 1024},
        {150000,1,1,1,1,0,1,1,-60,1,-120,15,15, 3072},
        {150000,1,1,1,1,0,1,1,-60,1,3600, 7,15, 4096},
        {150000,1,1,1,1,0,1,1,-60,1,3600,15, 7, 8192},
    };
    static const i64 STATS[4][8] = {
        {100000,0,0,0,0,0,0,0},
        {100000,1,0,0,0,0,0,1},
        {100000,0,0,1,0,0,0,1},
        {100000,0,0,0,0,0,2,2},
    };
    static const i64 FLOORS[5][8] = {
        {100000,105000, 99000,112000,108000,0,112000,12000},
        {100000, 90000, 95000, 99000, 80000,0,100000,    0},
        {150000,150000,150000,150000,150000,0,150000,    0},
        {100000,200000,120000,110000,130000,0,200000,100000},
        {100000,105000,110000,115000,120000,1,    -1,   -1},
    };

    i64 mp=0, sp=0, fp=0, gp=0, fail=0;
    for (int i=0;i<15;i++) { if (mask_vec(MASKS[i],13)==MASKS[i][13]) mp++; else fail++; }
    for (int i=0;i<4;i++)  { if (status_vec(STATS[i],7)==STATS[i][7]) sp++; else fail++; }
    for (int i=0;i<5;i++)  { if (floor_vec(FLOORS[i],6)==FLOORS[i][6] && exp_vec(FLOORS[i],6)==FLOORS[i][7]) fp++; else fail++; }
    (void)run_guards(&gp, &fail);

    i64 parity = mp+sp+fp, total = parity+gp;
    static const char SIG[] = "tender-price-guard-zero-libc-v1:mask15:stat4:floor5:guards12";
    u8 digest[32], hex[65];
    gs_sha256((const u8 *)SIG, gs_cstr_len(SIG), digest);
    gs_hex_encode(digest, 32, hex); hex[64] = 0;

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
    if (argc >= 2 && str_eq(argv[1], "--json")) {
        (void)gs_arena_append_u8(&g_out, '{');
        emit_kv_str(&g_out, "module", "tender-price-guard", 1);
        emit_kv_str(&g_out, "status", fail==0 ? "PASS" : "FAIL", 1);
        emit_kv_i64(&g_out, "mask_passed", mp, 1);
        emit_kv_i64(&g_out, "status_passed", sp, 1);
        emit_kv_i64(&g_out, "floor_exp_passed", fp, 1);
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
        (void)gs_arena_append_cstr(&g_out, "OM_VERIFY_TENDER_PRICE_GUARD ");
        (void)gs_arena_append_cstr(&g_out, fail==0 ? "PASS" : "FAIL");
        (void)gs_arena_append_cstr(&g_out, " parity=");
        (void)gs_arena_append_i64_dec(&g_out, parity);
        (void)gs_arena_append_cstr(&g_out, "/24 guards=");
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
