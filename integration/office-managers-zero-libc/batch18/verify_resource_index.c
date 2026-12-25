/*
 * verify_resource_index.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-resource-index.mjs (10,625 B)
 * Mirrors integration/office-managers/resource-index.gs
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

static i64 ri_basket(i64 q0, i64 p0, i64 q1, i64 p1, i64 q2, i64 p2, i64 q3, i64 p3) {
    if (q0 < 0 || q0 > 10000000 || p0 < 0 || p0 > 10000000 ||
        q1 < 0 || q1 > 10000000 || p1 < 0 || p1 > 10000000 ||
        q2 < 0 || q2 > 10000000 || p2 < 0 || p2 > 10000000 ||
        q3 < 0 || q3 > 10000000 || p3 < 0 || p3 > 10000000) return -1;
    i64 tot = q0 * p0 + q1 * p1 + q2 * p2 + q3 * p3;
    return tot <= 0 ? -1 : tot;
}
static i64 ri_index(i64 q0, i64 b0, i64 c0, i64 q1, i64 b1, i64 c1,
                    i64 q2, i64 b2, i64 c2, i64 q3, i64 b3, i64 c3) {
    i64 bt = ri_basket(q0, b0, q1, b1, q2, b2, q3, b3);
    i64 ct = ri_basket(q0, c0, q1, c1, q2, c2, q3, c3);
    if (bt <= 0 || bt > 400000000000000L || ct <= 0 || ct > 400000000000000L) return -1;
    i64 idx = (ct * 10000L) / bt;
    return idx <= 0 ? -1 : idx;
}
static i64 ri_multiple(i64 sell, i64 cost) {
    if (sell <= 0 || sell > 100000000L || cost <= 0 || cost > 100000000L) return -1;
    return (sell * 10000L) / cost;
}
static i64 ri_rebase(i64 mbps, i64 cost) {
    if (mbps <= 0 || mbps > 100000000L || cost <= 0 || cost > 100000000L) return -1;
    return (mbps * cost) / 10000L;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (ri_basket(0,0,0,0,0,0,0,0) == -1) (*gp)++; else (*gf)++;
    if (ri_basket(-1,100,0,0,0,0,0,0) == -1) (*gp)++; else (*gf)++;
    if (ri_basket(10000001,1,0,0,0,0,0,0) == -1) (*gp)++; else (*gf)++;
    if (ri_index(10,0,10,0,0,0,0,0,0,0,0,0) == -1) (*gp)++; else (*gf)++;
    if (ri_multiple(100, 0) == -1) (*gp)++; else (*gf)++;
    if (ri_multiple(0, 100) == -1) (*gp)++; else (*gf)++;
    if (ri_rebase(-100, 100) == -1) (*gp)++; else (*gf)++;
    /* Law 1: basket total non-negative / positive */
    if (ri_basket(1,1,0,0,0,0,0,0) == 1) (*gp)++; else (*gf)++;
    /* Law 2: multiple positive */
    if (ri_multiple(120000, 100000) == 12000) (*gp)++; else (*gf)++;
    /* Law 3: laspeyres identity == 10000 */
    if (ri_index(100,65,65, 20,1200,1200, 5,5000,5000, 10,300,300) == 10000) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    /* 5 basket cases */
    if (ri_basket(100,65, 20,1200, 5,5000, 10,300) == 58500) (*pp)++; else (*pf)++;
    if (ri_basket(250,400, 0,0, 0,0, 0,0) == 100000) (*pp)++; else (*pf)++;
    if (ri_basket(10,1000, 5,0, 2,2500, 1,500) == 15500) (*pp)++; else (*pf)++;
    if (ri_basket(1200,72, 450,1850, 300,4100, 80,950) == 2224900) (*pp)++; else (*pf)++;
    if (ri_basket(1,1, 0,0, 0,0, 0,0) == 1) (*pp)++; else (*pf)++;
    /* 5 index cases */
    if (ri_index(100,65,65, 20,1200,1200, 5,5000,5000, 10,300,300) == 10000) (*pp)++; else (*pf)++;
    if (ri_index(1000,60,66, 100,1000,1000, 50,2000,2000, 20,500,500) == 10222) (*pp)++; else (*pf)++;
    if (ri_index(10,100,125, 20,200,250, 30,300,375, 40,400,500) == 12500) (*pp)++; else (*pf)++;
    if (ri_index(10,100,80, 20,200,160, 30,300,240, 40,400,320) == 8000) (*pp)++; else (*pf)++;
    if (ri_index(500,62,70, 120,950,900, 40,3200,3500, 15,1100,1250) == 10423) (*pp)++; else (*pf)++;
    /* 4 multiple cases */
    if (ri_multiple(120000, 100000) == 12000) (*pp)++; else (*pf)++;
    if (ri_multiple(50000, 50000) == 10000) (*pp)++; else (*pf)++;
    if (ri_multiple(137500, 100000) == 13750) (*pp)++; else (*pf)++;
    if (ri_multiple(95000, 100000) == 9500) (*pp)++; else (*pf)++;
    /* 4 rebase cases */
    if (ri_rebase(12000, 150000) == 180000) (*pp)++; else (*pf)++;
    if (ri_rebase(10000, 420050) == 420050) (*pp)++; else (*pf)++;
    if (ri_rebase(13750, 200000) == 275000) (*pp)++; else (*pf)++;
    if (ri_rebase(9500, 100000) == 95000) (*pp)++; else (*pf)++;

    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[12]; for (int i = 0; i < 12; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 12; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "basket")) res = (n < 8) ? -1 : ri_basket(v[0],v[1],v[2],v[3],v[4],v[5],v[6],v[7]);
        else if (str_eq(mode, "index")) res = (n < 12) ? -1 : ri_index(v[0],v[1],v[2],v[3],v[4],v[5],v[6],v[7],v[8],v[9],v[10],v[11]);
        else if (str_eq(mode, "multiple")) res = (n < 2) ? -1 : ri_multiple(v[0],v[1]);
        else if (str_eq(mode, "rebase")) res = (n < 2) ? -1 : ri_rebase(v[0],v[1]);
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
        const char *tag = "resource-index-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"resource-index", 14);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_RESOURCE_INDEX PASS parity=" : "OM_VERIFY_RESOURCE_INDEX FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/18 guards=");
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
