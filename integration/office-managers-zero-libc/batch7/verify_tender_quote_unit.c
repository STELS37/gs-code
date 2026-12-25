/*
 * verify_tender_quote_unit.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-tender-quote-unit.mjs (12,737 B)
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

static i64 qu_check(i64 u, i64 r, i64 p, i64 ep, i64 km) {
    if (u != 0 && u != 1 && u != 2) return -1;
    if (p <= 0 || p > 1000000L) return -2;
    if (ep != 0 && ep != p) return -3;
    if (r < 0 || r > 10000000L) return -4;
    if (u == 2) return (km <= 0 || km > 1000000L) ? -5 : 0;
    return (km != 0) ? -6 : 0;
}
static i64 qu_rate_x100(i64 u, i64 r, i64 p, i64 ep, i64 km) {
    i64 st = qu_check(u, r, p, ep, km);
    if (st != 0) return st;
    if (u == 0) return r * 100L;
    if (u == 1) return r * p;
    return (r * 10000L) / km;
}
static i64 qu_implied_t_x100(i64 u, i64 q, i64 p, i64 km) {
    if (u != 0 && u != 1 && u != 2) return -1;
    if (p <= 0 || p > 1000000L) return -2;
    if (q < 0 || q > 10000000L) return -4;
    if (u == 2) return (km <= 0 || km > 1000000L) ? -5 : (q * 100L) / km;
    if (km != 0) return -6;
    return u == 0 ? q : (q * p) / 100L;
}
static i64 clr_check(i64 u, i64 r, i64 rp, i64 pt, i64 at, i64 ap, i64 pkm, i64 akm) {
    if (u != 0 && u != 1 && u != 2) return 1;
    if (rp <= 0 || rp > 10000 || ap <= 0 || ap > 10000) return 2;
    if (r < 0 || r > 1000000L) return 3;
    if (pt < 0 || pt > 100000 || at < 0 || at > 100000) return 4;
    if (u == 2) return (pkm <= 0 || pkm > 50000 || akm <= 0 || akm > 50000) ? 5 : 0;
    return (pkm != 0 || akm != 0) ? 6 : 0;
}
static i64 clr_delta_x100(i64 u, i64 r, i64 rp, i64 pt, i64 at, i64 ap, i64 pkm, i64 akm) {
    if (clr_check(u, r, rp, pt, at, ap, pkm, akm) != 0) return 0;
    i64 pt_x100 = (pt * rp) / 100L;
    i64 at_x100 = (at * ap) / 100L;
    if (u == 0) return r * (at_x100 - pt_x100);
    if (u == 1) return ((r * rp) * (at - pt)) / 100L;
    return ((r * at_x100) * akm) / pkm - r * pt_x100;
}
static i64 hourly_q_val_x100(i64 mode, i64 bill, i64 rx100, i64 hx100) {
    if (mode != 0 && mode != 1) return -1;
    if (bill != 1) return -2;
    if (rx100 < 0 || rx100 > 100000000L) return -3;
    if (hx100 < 0 || hx100 > 1000000L) return -4;
    return (rx100 * hx100) / 100L;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (qu_rate_x100(3, 500, 2500, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (qu_rate_x100(0, 500, 0, 0, 0) == -2) (*gp)++; else (*gf)++;
    if (qu_rate_x100(0, 500, 2500, 2600, 0) == -3) (*gp)++; else (*gf)++;
    if (qu_rate_x100(0, -1, 2500, 0, 0) == -4) (*gp)++; else (*gf)++;
    if (qu_rate_x100(2, 500, 2500, 0, 0) == -5) (*gp)++; else (*gf)++;
    if (qu_rate_x100(0, 500, 2500, 0, 1000) == -6) (*gp)++; else (*gf)++;
    if (clr_check(2, 500, 2500, 100, 100, 2500, 0, 1000) == 5) (*gp)++; else (*gf)++;
    if (clr_check(1, 500, 2500, 100, 100, 2500, 100, 0) == 6) (*gp)++; else (*gf)++;
    if (hourly_q_val_x100(2, 1, 10000, 500) == -1) (*gp)++; else (*gf)++;
    if (hourly_q_val_x100(0, 0, 10000, 500) == -2) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *rp, i64 *ip, i64 *dp, i64 *hp, i64 *gp, i64 *pf) {
    /* rate x100 */
    if (qu_rate_x100(0, 500, 2500, 2500, 0) == 50000L) (*rp)++; else (*pf)++;
    if (qu_rate_x100(1, 500, 2500, 0, 0) == 1250000L) (*rp)++; else (*pf)++;
    if (qu_rate_x100(2, 500, 2500, 0, 10000) == 500L) (*rp)++; else (*pf)++;
    if (qu_rate_x100(2, 1000, 2000, 0, 4000) == 2500L) (*rp)++; else (*pf)++;
    /* implied tonnes x100 */
    if (qu_implied_t_x100(0, 10000, 2500, 0) == 10000L) (*ip)++; else (*pf)++;
    if (qu_implied_t_x100(1, 400, 2500, 0) == 10000L) (*ip)++; else (*pf)++;
    if (qu_implied_t_x100(2, 1000000L, 2500, 10000) == 10000L) (*ip)++; else (*pf)++;
    /* revenue delta x100 */
    if (clr_delta_x100(0, 500, 2500, 1000, 1000, 2000, 0, 0) == -2500000L) (*dp)++; else (*pf)++;
    if (clr_delta_x100(1, 500, 2500, 1000, 1200, 2000, 0, 0) == 2500000L) (*dp)++; else (*pf)++;
    if (clr_delta_x100(2, 500, 2500, 1000, 1000, 2500, 10000, 12000) == 2500000L) (*dp)++; else (*pf)++;
    /* hourly quote value x100 */
    if (hourly_q_val_x100(0, 1, 250000L, 1600L) == 4000000L) (*hp)++; else (*pf)++;
    if (hourly_q_val_x100(1, 1, 150000L, 400L) == 600000L) (*hp)++; else (*pf)++;

    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[8]; for (int i=0;i<8;i++) { v[i]=0; }
        i64 n = argc - 3;
        for (i64 i=0; i<n && i<8; i++) {
            if (!parse_i64(argv[3+i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "rate") && n >= 5) res = qu_rate_x100(v[0], v[1], v[2], v[3], v[4]);
        else if (str_eq(mode, "implied") && n >= 4) res = qu_implied_t_x100(v[0], v[1], v[2], v[3]);
        else if (str_eq(mode, "clr_check") && n >= 8) res = clr_check(v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7]);
        else if (str_eq(mode, "clr_delta") && n >= 8) res = clr_delta_x100(v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7]);
        else if (str_eq(mode, "hourly") && n >= 4) res = hourly_q_val_x100(v[0], v[1], v[2], v[3]);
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
    i64 rp = 0, ip = 0, dp = 0, hp = 0, gp = 0, pf = 0;
    int ok = run_suite(&rp, &ip, &dp, &hp, &gp, &pf);
    i64 parity = rp + ip + dp + hp;
    i64 total = parity + gp;
    if (argc == 2 && str_eq(argv[1], "--json")) {
        const char *tag = "tender-quote-unit-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"tender-quote-unit", 17);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"status", 6, ok ? (const u8 *)"PASS" : (const u8 *)"FAIL", 4);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"rate_passed", 11, rp);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"implied_passed", 14, ip);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"delta_passed", 12, dp);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"hourly_passed", 13, hp);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"parity_passed", 13, parity);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_TENDER_QUOTE_UNIT PASS parity=" : "OM_VERIFY_TENDER_QUOTE_UNIT FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, parity); (void)gs_arena_append_cstr(&g_out, "/12 guards=");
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
