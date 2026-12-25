/*
 * verify_resource_price_snapshot.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-resource-price-snapshot.mjs (16,981 B)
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

static inline int bool_ok(i64 v) { return v == 0 || v == 1; }
static i64 quality_rank(i64 q) {
    static const i64 tbl[10] = { 0, 5, 20, 10, 10, 35, 40, 45, 50, 60 };
    return (q < 0 || q > 9) ? -1 : tbl[q];
}
static i64 comp_max_age_secs(i64 c) {
    static const i64 tbl[8] = { 1209600, 7776000, 7776000, 3888000, 2592000, 7776000, 2592000, 2592000 };
    return tbl[c];
}
static int comp_source_type_firm(i64 c, i64 st) {
    if (c == 0) return st >= 1 && st <= 4;
    if (c == 1 || c == 2 || c == 3 || c == 5) return st == 1 || st == 2;
    if (c == 4 || c == 6) return st >= 1 && st <= 3;
    return st == 1 || st == 2 || st == 3 || st == 5;
}

static i64 rps_validate_header_core(i64 schema_ok, i64 imm, i64 has_id, i64 has_reg, i64 reg_ok, i64 cur_rub, i64 basis_ok, i64 created_s, i64 now_s) {
    if (!bool_ok(schema_ok) || !bool_ok(imm) || !bool_ok(has_id) || !bool_ok(has_reg)
        || !bool_ok(reg_ok) || !bool_ok(cur_rub) || !bool_ok(basis_ok)
        || created_s <= 0 || now_s <= 0) return -1;
    if (!schema_ok) return 1;
    if (!imm) return 2;
    if (!has_id) return 3;
    if (!has_reg) return 4;
    if (!reg_ok) return 5;
    if (!cur_rub) return 6;
    if (!basis_ok) return 7;
    if (created_s > now_s + 600) return 8;
    return 0;
}

static i64 rps_validate_component_core(
    i64 comp_id, i64 state, i64 unit_ok, i64 reg_ok, i64 src_ok, i64 q, i64 st,
    i64 tax_ok, i64 amt, i64 obs_s, i64 vu_s, i64 is_rub, i64 fx_ok, i64 fx_obs_s, i64 now_s
) {
    if (comp_id < 0 || comp_id > 7 || !bool_ok(state) || !bool_ok(unit_ok) || !bool_ok(reg_ok)
        || !bool_ok(src_ok) || q < 0 || q > 9 || st < 0 || st > 7 || !bool_ok(tax_ok)
        || amt < 0 || amt > 1000000000L || obs_s <= 0 || obs_s > 2147483647L
        || vu_s < 0 || vu_s > 2147483647L || !bool_ok(is_rub) || !bool_ok(fx_ok)
        || fx_obs_s < 0 || fx_obs_s > 2147483647L || now_s <= 0 || now_s > 2147483647L) return -1;
    if (!unit_ok) return 101;
    if (!reg_ok) return 102;
    if (!src_ok) return 103;
    if ((state == 0 && amt != 0) || (state == 1 && amt <= 0)) return 104;
    if (obs_s > now_s + 600) return 105;
    if (vu_s > 0 && vu_s <= obs_s) return 106;
    if (!is_rub && (!fx_ok || fx_obs_s <= 0)) return 107;
    i64 m = 0;
    if (q < 5) m |= 1;
    if (!comp_source_type_firm(comp_id, st)) m |= 2;
    if (!tax_ok) m |= 4;
    if (now_s >= obs_s + comp_max_age_secs(comp_id)) m |= 8;
    if (vu_s > 0 && now_s >= vu_s) m |= 16;
    if (!is_rub && now_s >= fx_obs_s + 172800L) m |= 32;
    return m;
}

static i64 rps_select_best_pair_core(i64 now_s, i64 obs_a, i64 max_ha, i64 qa, i64 obs_b, i64 max_hb, i64 qb) {
    if (now_s <= 0 || now_s > 2147483647L || obs_a <= 0 || obs_a > 2147483647L
        || obs_b <= 0 || obs_b > 2147483647L || max_ha <= 0 || max_ha > 87600
        || max_hb <= 0 || max_hb > 87600 || qa < 0 || qa > 9 || qb < 0 || qb > 9) return -1;
    i64 fa = now_s < obs_a + max_ha * 3600L ? 1 : 0;
    i64 fb = now_s < obs_b + max_hb * 3600L ? 1 : 0;
    if (fa != fb) return fa > fb ? 0 : 1;
    i64 ra = quality_rank(qa), rb = quality_rank(qb);
    if (ra != rb) return ra > rb ? 0 : 1;
    return obs_a >= obs_b ? 0 : 1;
}

static i64 hdr_vec(const i64 *v, i64 n)  { return n < 9 ? -1 : rps_validate_header_core(v[0],v[1],v[2],v[3],v[4],v[5],v[6],v[7],v[8]); }
static i64 comp_vec(const i64 *v, i64 n) { return n < 15 ? -1 : rps_validate_component_core(v[0],v[1],v[2],v[3],v[4],v[5],v[6],v[7],v[8],v[9],v[10],v[11],v[12],v[13],v[14]); }
static i64 rank_vec(const i64 *v, i64 n) { return n < 1 ? -1 : quality_rank(v[0]); }
static i64 pair_vec(const i64 *v, i64 n) { return n < 7 ? -1 : rps_select_best_pair_core(v[0],v[1],v[2],v[3],v[4],v[5],v[6]); }

#define NOW_S 1767225600L

static int run_guards(i64 *gp, i64 *gf) {
    i64 s2[2] = { 1, 1 };
    i64 hbad[9] = { 2,1,1,1,1,1,1,NOW_S,NOW_S };
    i64 hzero[9] = { 1,1,1,1,1,1,1,0,NOW_S };
    i64 cbad[15] = { 8,1,1,1,1,9,1,1,1000,NOW_S,0,1,1,0,NOW_S };
    i64 cqbad[15] = { 0,1,1,1,1,10,1,1,1000,NOW_S,0,1,1,0,NOW_S };
    i64 csbad[15] = { 0,1,1,1,1,9,8,1,1000,NOW_S,0,1,1,0,NOW_S };
    i64 camt[15] = { 0,1,1,1,1,9,1,1,0,NOW_S,0,1,1,0,NOW_S };
    i64 cna[15] = { 0,0,1,1,1,9,1,1,5,NOW_S,0,1,1,0,NOW_S };
    i64 cfut[15] = { 0,1,1,1,1,9,1,1,1000,NOW_S+601,0,1,1,0,NOW_S };
    i64 cvu[15] = { 0,1,1,1,1,9,1,1,1000,NOW_S,NOW_S,1,1,0,NOW_S };
    i64 cfx[15] = { 0,1,1,1,1,9,1,1,1000,NOW_S,0,0,0,0,NOW_S };
    i64 qneg[1] = { -1 }, q10[1] = { 10 };
    i64 pbad[7] = { NOW_S,NOW_S,0,5,NOW_S,24,5 };

    if (hdr_vec(s2, 2) == -1) (*gp)++; else (*gf)++;
    if (hdr_vec(hbad, 9) == -1) (*gp)++; else (*gf)++;
    if (hdr_vec(hzero, 9) == -1) (*gp)++; else (*gf)++;
    if (comp_vec(s2, 2) == -1) (*gp)++; else (*gf)++;
    if (comp_vec(cbad, 15) == -1) (*gp)++; else (*gf)++;
    if (comp_vec(cqbad, 15) == -1) (*gp)++; else (*gf)++;
    if (comp_vec(csbad, 15) == -1) (*gp)++; else (*gf)++;
    if (comp_vec(camt, 15) == 104) (*gp)++; else (*gf)++;
    if (comp_vec(cna, 15) == 104) (*gp)++; else (*gf)++;
    if (comp_vec(cfut, 15) == 105) (*gp)++; else (*gf)++;
    if (comp_vec(cvu, 15) == 106) (*gp)++; else (*gf)++;
    if (comp_vec(cfx, 15) == 107) (*gp)++; else (*gf)++;
    if (rank_vec(qneg, 1) == -1) (*gp)++; else (*gf)++;
    if (rank_vec(q10, 1) == -1) (*gp)++; else (*gf)++;
    if (pair_vec(s2, 2) == -1) (*gp)++; else (*gf)++;
    if (pair_vec(pbad, 7) == -1) (*gp)++; else (*gf)++;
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
        if (str_eq(argv[2], "header")) { write_i64_line(1, hdr_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "comp"))   { write_i64_line(1, comp_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "rank"))   { write_i64_line(1, rank_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "pair"))   { write_i64_line(1, pair_vec(vals, n)); return 0; }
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

    static const i64 HDR[9][10] = {
        {1,1,1,1,1,1,1,NOW_S,NOW_S,0}, {0,1,1,1,1,1,1,NOW_S,NOW_S,1},
        {1,0,1,1,1,1,1,NOW_S,NOW_S,2}, {1,1,0,1,1,1,1,NOW_S,NOW_S,3},
        {1,1,1,0,1,1,1,NOW_S,NOW_S,4}, {1,1,1,1,0,1,1,NOW_S,NOW_S,5},
        {1,1,1,1,1,0,1,NOW_S,NOW_S,6}, {1,1,1,1,1,1,0,NOW_S,NOW_S,7},
        {1,1,1,1,1,1,1,NOW_S+601,NOW_S,8},
    };
    static const i64 COMP[9][16] = {
        {0,1,1,1,1,9,4,1,6800,NOW_S-3600,0,1,1,0,NOW_S,0},
        {0,1,1,1,1,2,4,1,6800,NOW_S-3600,0,1,1,0,NOW_S,1},
        {1,1,1,1,1,9,4,1,1000,NOW_S-3600,0,1,1,0,NOW_S,2},
        {0,1,1,1,1,9,4,0,6800,NOW_S-3600,0,1,1,0,NOW_S,4},
        {0,1,1,1,1,9,4,1,6800,NOW_S-1209600,0,1,1,0,NOW_S,8},
        {0,1,1,1,1,9,4,1,6800,NOW_S-3600,NOW_S,1,1,0,NOW_S,16},
        {0,1,1,1,1,9,4,1,6800,NOW_S-3600,0,0,1,NOW_S-172800,NOW_S,32},
        {0,1,0,1,1,9,4,1,6800,NOW_S-3600,0,1,1,0,NOW_S,101},
        {0,1,1,0,1,9,4,1,6800,NOW_S-3600,0,1,1,0,NOW_S,102},
    };
    static const i64 RANK[10][2] = { {0,0},{1,5},{2,20},{3,10},{4,10},{5,35},{6,40},{7,45},{8,50},{9,60} };
    static const i64 PAIR[4][8] = {
        {NOW_S, NOW_S-3600, 24, 5, NOW_S-90000, 24, 9, 0},
        {NOW_S, NOW_S-3600, 24, 5, NOW_S-3600,  24, 9, 1},
        {NOW_S, NOW_S-7200, 24, 8, NOW_S-3600,  24, 8, 1},
        {NOW_S, NOW_S-3600, 24, 8, NOW_S-3600,  24, 8, 0},
    };

    i64 hp=0, cp=0, rp=0, pp=0, gp=0, fail=0;
    for (int i=0;i<9;i++)  { if (hdr_vec(HDR[i],9)==HDR[i][9]) hp++; else fail++; }
    for (int i=0;i<9;i++)  { if (comp_vec(COMP[i],15)==COMP[i][15]) cp++; else fail++; }
    for (int i=0;i<10;i++) { if (rank_vec(RANK[i],1)==RANK[i][1]) rp++; else fail++; }
    for (int i=0;i<4;i++)  { if (pair_vec(PAIR[i],7)==PAIR[i][7]) pp++; else fail++; }
    (void)run_guards(&gp, &fail);

    i64 parity = hp+cp+rp+pp, total = parity+gp;
    static const char SIG[] = "resource-price-snapshot-zero-libc-v1:hdr9:comp9:rank10:pair4:guards16";
    u8 digest[32], hex[65];
    gs_sha256((const u8 *)SIG, gs_cstr_len(SIG), digest);
    gs_hex_encode(digest, 32, hex); hex[64] = 0;

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
    if (argc >= 2 && str_eq(argv[1], "--json")) {
        (void)gs_arena_append_u8(&g_out, '{');
        emit_kv_str(&g_out, "module", "resource-price-snapshot", 1);
        emit_kv_str(&g_out, "status", fail==0 ? "PASS" : "FAIL", 1);
        emit_kv_i64(&g_out, "header_passed", hp, 1);
        emit_kv_i64(&g_out, "comp_passed", cp, 1);
        emit_kv_i64(&g_out, "rank_passed", rp, 1);
        emit_kv_i64(&g_out, "pair_passed", pp, 1);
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
        (void)gs_arena_append_cstr(&g_out, "OM_VERIFY_RESOURCE_PRICE_SNAPSHOT ");
        (void)gs_arena_append_cstr(&g_out, fail==0 ? "PASS" : "FAIL");
        (void)gs_arena_append_cstr(&g_out, " parity=");
        (void)gs_arena_append_i64_dec(&g_out, parity);
        (void)gs_arena_append_cstr(&g_out, "/32 guards=");
        (void)gs_arena_append_i64_dec(&g_out, gp);
        (void)gs_arena_append_cstr(&g_out, "/16 total=");
        (void)gs_arena_append_i64_dec(&g_out, total);
        (void)gs_arena_append_cstr(&g_out, " failed=");
        (void)gs_arena_append_i64_dec(&g_out, fail);
        (void)gs_arena_append_u8(&g_out, '\n');
    }
    (void)gs_sys_write_all(1, g_out.base, g_out.pos);
    return fail == 0 ? 0 : 1;
}

__asm__(".text\n.global _start\n_start:\n mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %rax, %rdi\n call gs_sys_exit_group\n");
