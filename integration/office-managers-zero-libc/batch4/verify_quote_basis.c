/*
 * verify_quote_basis.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-quote-basis.mjs (15,879 B)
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
static inline int dim_ok(i64 v)  { return v >= 1 && v <= 1000000L; }

static i64 cycles_vec(const i64 *v, i64 n) {
    return (n < 2 || !dim_ok(v[0]) || !dim_ok(v[1])) ? -1 : (v[0] / v[1]);
}
static i64 tonnes_vec(const i64 *v, i64 n) {
    return (n < 3 || !dim_ok(v[0]) || !dim_ok(v[1]) || !dim_ok(v[2])) ? -1 : (v[0] / v[1]) * v[2];
}
static i64 cost_trip_vec(const i64 *v, i64 n) {
    return (n < 2 || v[0] < 1 || v[0] > 1000000000L || v[1] < 1 || v[1] > 100000L) ? -1 : (v[0] * v[1]) / 100L;
}
static i64 cost_tonne_vec(const i64 *v, i64 n) {
    return (n < 3 || v[0] < 1 || v[0] > 1000000000L || v[1] < 1 || v[1] > 100000L || !dim_ok(v[2])) ? -1 : (v[0] * v[1]) / v[2];
}
static int act_valid(const i64 *v) {
    for (int i = 0; i < 10; i++) if (!bool_ok(v[i])) return 0;
    return v[3] == 1 || v[4] == 0;
}
static i64 action_kind_vec(const i64 *v, i64 n) {
    if (n < 10 || !act_valid(v)) return -1;
    if (v[0] || v[1]) return 1;
    if (v[2]) return 2;
    if (v[3] && !v[4]) return 3;
    if (v[3] && v[4]) return (!v[5] || !v[6] || !v[7] || !v[8]) ? 4 : 5;
    return v[9] ? 3 : 0;
}
static i64 action_topic_vec(const i64 *v, i64 n) {
    if (n < 10 || !act_valid(v)) return -1;
    if (v[0] || v[1] || v[2] || (v[3] && !v[4])) return 0;
    if (v[3] && v[4]) {
        if (!v[5]) return 2;
        if (!v[6]) return 3;
        if (!v[7]) return 4;
        if (!v[8]) return 5;
        return 0;
    }
    return v[9] ? 0 : 1;
}
static i64 drivers_vec(const i64 *v, i64 n) {
    if (n < 7) return -1;
    for (int i = 0; i < 7; i++) if (!bool_ok(v[i])) return -1;
    if (v[0] == 0 && v[1] == 1) return -1;
    return (!v[0] ? 1 : 0) + (!v[2] ? 2 : 0) + (!v[3] ? 4 : 0)
        + ((v[1] && !v[4]) ? 8 : 0) + ((v[1] && !v[5]) ? 16 : 0) + (!v[6] ? 32 : 0);
}

static int run_guards(i64 *gp, i64 *gf) {
    i64 s1[1] = { 1 };
    i64 z2[2] = { 0, 100 };
    i64 ov[2] = { 1000000001L, 100 };
    i64 bad_act[10] = { 0,0,0,0,1,1,1,1,1,0 }; /* confirmed without present */
    i64 bad_drv[7]  = { 0,1,1,1,1,1,1 };       /* per-tonne without unit */
    if (cycles_vec(s1, 1) == -1) (*gp)++; else (*gf)++;
    if (cycles_vec(z2, 2) == -1) (*gp)++; else (*gf)++;
    if (tonnes_vec(s1, 1) == -1) (*gp)++; else (*gf)++;
    if (cost_trip_vec(ov, 2) == -1) (*gp)++; else (*gf)++;
    if (cost_tonne_vec(s1, 1) == -1) (*gp)++; else (*gf)++;
    if (action_kind_vec(bad_act, 10) == -1) (*gp)++; else (*gf)++;
    if (action_topic_vec(bad_act, 10) == -1) (*gp)++; else (*gf)++;
    if (drivers_vec(bad_drv, 7) == -1) (*gp)++; else (*gf)++;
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
        if (str_eq(argv[2], "cycles"))     { write_i64_line(1, cycles_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "tonnes"))     { write_i64_line(1, tonnes_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "cost_trip"))  { write_i64_line(1, cost_trip_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "cost_tonne")) { write_i64_line(1, cost_tonne_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "kind"))       { write_i64_line(1, action_kind_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "topic"))      { write_i64_line(1, action_topic_vec(vals, n)); return 0; }
        if (str_eq(argv[2], "drivers"))    { write_i64_line(1, drivers_vec(vals, n)); return 0; }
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

    static const i64 MATH[4][6] = {
        { 1200, 250, 2500, 4, 10000, 1200 },
        { 1000, 300, 2000, 3,  6000, 1000 },
        {  800, 400, 3000, 2,  6000,  800 },
        {  500, 600, 2000, 0,     0,  500 },
    };
    static const i64 COST[3][5] = {
        { 350000, 200, 2500,  700000, 28000 },
        { 400000, 150, 2000,  600000, 30000 },
        { 275000, 250, 2500,  687500, 27500 },
    };
    static const i64 ACT[8][12] = {
        {0,0,0,0,0,0,0,0,0,0, 0, 1},
        {1,0,0,0,0,0,0,0,0,0, 1, 0},
        {0,0,1,0,0,0,0,0,0,0, 2, 0},
        {0,0,0,1,0,0,0,0,0,0, 3, 0},
        {0,0,0,1,1,0,1,1,1,0, 4, 2},
        {0,0,0,1,1,1,0,1,1,0, 4, 3},
        {0,0,0,1,1,1,1,1,0,0, 4, 5},
        {0,0,0,1,1,1,1,1,1,0, 5, 0},
    };
    static const i64 DRV[4][8] = {
        {1,1,1,1,1,1,1,  0},
        {1,1,1,1,0,0,1, 24},
        {0,0,0,0,0,0,0, 39},
        {1,0,1,1,0,0,1,  0},
    };

    i64 mp=0, cp=0, ap=0, dp=0, gp=0, fail=0;
    for (int i=0;i<4;i++) {
        i64 cy = cycles_vec(MATH[i], 2), tn = tonnes_vec(MATH[i], 3);
        if (cy == MATH[i][3] && tn == MATH[i][4]) mp++; else fail++;
    }
    for (int i=0;i<3;i++) {
        i64 ctr = cost_trip_vec(COST[i], 2), cto = cost_tonne_vec(COST[i], 3);
        if (ctr == COST[i][3] && cto == COST[i][4]) cp++; else fail++;
    }
    for (int i=0;i<8;i++) {
        if (action_kind_vec(ACT[i], 10) == ACT[i][10] && action_topic_vec(ACT[i], 10) == ACT[i][11]) ap++; else fail++;
    }
    for (int i=0;i<4;i++) { if (drivers_vec(DRV[i], 7) == DRV[i][7]) dp++; else fail++; }
    (void)run_guards(&gp, &fail);

    i64 parity = mp+cp+ap+dp, total = parity+gp;
    static const char SIG[] = "quote-basis-zero-libc-v1:math4:cost3:act8:drv4:guards8";
    u8 digest[32], hex[65];
    gs_sha256((const u8 *)SIG, gs_cstr_len(SIG), digest);
    gs_hex_encode(digest, 32, hex); hex[64] = 0;

    gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
    gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
    if (argc >= 2 && str_eq(argv[1], "--json")) {
        (void)gs_arena_append_u8(&g_out, '{');
        emit_kv_str(&g_out, "module", "quote-basis", 1);
        emit_kv_str(&g_out, "status", fail==0 ? "PASS" : "FAIL", 1);
        emit_kv_i64(&g_out, "math_passed", mp, 1);
        emit_kv_i64(&g_out, "cost_passed", cp, 1);
        emit_kv_i64(&g_out, "action_passed", ap, 1);
        emit_kv_i64(&g_out, "drivers_passed", dp, 1);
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
        (void)gs_arena_append_cstr(&g_out, "OM_VERIFY_QUOTE_BASIS ");
        (void)gs_arena_append_cstr(&g_out, fail==0 ? "PASS" : "FAIL");
        (void)gs_arena_append_cstr(&g_out, " parity=");
        (void)gs_arena_append_i64_dec(&g_out, parity);
        (void)gs_arena_append_cstr(&g_out, "/19 guards=");
        (void)gs_arena_append_i64_dec(&g_out, gp);
        (void)gs_arena_append_cstr(&g_out, "/8 total=");
        (void)gs_arena_append_i64_dec(&g_out, total);
        (void)gs_arena_append_cstr(&g_out, " failed=");
        (void)gs_arena_append_i64_dec(&g_out, fail);
        (void)gs_arena_append_u8(&g_out, '\n');
    }
    (void)gs_sys_write_all(1, g_out.base, g_out.pos);
    return fail == 0 ? 0 : 1;
}

__asm__(".text\n.global _start\n_start:\n mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %rax, %rdi\n call gs_sys_exit_group\n");
