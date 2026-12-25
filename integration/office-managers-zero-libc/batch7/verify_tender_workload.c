/*
 * verify_tender_workload.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-tender-workload.mjs (12,860 B)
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

static inline int wl_is_leap(i64 y) { return ((y % 4 == 0 && y % 100 != 0) || (y % 400 == 0)); }
static i64 wl_month_days(i64 y, i64 m) {
    if (m == 2) return wl_is_leap(y) ? 29 : 28;
    if (m == 4 || m == 6 || m == 9 || m == 11) return 30;
    return (m >= 1 && m <= 12) ? 31 : 0;
}
static int wl_valid_date(i64 ymd) {
    if (ymd < 10101 || ymd > 99991231) return 0;
    i64 y = ymd / 10000, m = (ymd / 100) % 100, d = ymd % 100;
    return y >= 1 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= wl_month_days(y, m);
}
static i64 wl_after_months(i64 ymd, i64 months) {
    if (!wl_valid_date(ymd) || months < 0 || months > 1200) return -1;
    i64 y = ymd / 10000, m = (ymd / 100) % 100, d = ymd % 100;
    i64 total = y * 12 + (m - 1) + months;
    i64 ny = total / 12, nm = (total % 12) + 1;
    i64 maxd = wl_month_days(ny, nm);
    i64 nd = d <= maxd ? d : maxd;
    return ny > 9999 ? -1 : ny * 10000 + nm * 100 + nd;
}
static i64 wl_add_one_day(i64 ymd) {
    i64 y = ymd / 10000, m = (ymd / 100) % 100, d = ymd % 100;
    i64 maxd = wl_month_days(y, m);
    if (d < maxd) return y * 10000 + m * 100 + (d + 1);
    if (m < 12) return y * 10000 + (m + 1) * 100 + 1;
    return (y + 1) * 10000 + 101;
}
static i64 wl_validate_vec(const i64 *r, i64 n) {
    if (n < 10) return -1;
    i64 hv=r[0], tod=r[1], mm=r[2], st=r[3], en=r[4], sm=r[5], sch=r[6], minw=r[7], fl=r[8], sok=r[9];
    if (hv != 0 && hv != 1) return -1;
    if (mm < 1 || mm > 120 || !wl_valid_date(tod)) return 1;
    if (hv == 0) return 0;
    if ((st == 0 && en != 0) || (st != 0 && en == 0)) return 2;
    if (st != 0 && (!wl_valid_date(st) || !wl_valid_date(en))) return 3;
    if (st != 0 && (sm != 0 || en < st)) return 4;
    if (sm != 0 && (sm < 1 || sm > 120)) return 5;
    if (sch < 0 || sch > 5) return 6;
    if (minw < 0 || minw > 2) return 7;
    if (fl != 0 && (fl < 1 || fl > 10000)) return 8;
    if (sok != 1) return 9;
    return 0;
}
static i64 wl_meets_vec(const i64 *r, i64 n) {
    if (wl_validate_vec(r, n) != 0) return -1;
    if (r[0] == 0) return 2;
    if (r[3] != 0) {
        i64 rem_start = r[3] >= r[1] ? r[3] : r[1];
        i64 end_p1 = wl_add_one_day(r[4]);
        i64 target = wl_after_months(rem_start, r[2]);
        return (r[4] >= rem_start && target > 0 && end_p1 >= target) ? 1 : 0;
    }
    if (r[5] != 0) return r[5] >= r[2] ? 1 : 0;
    return 2;
}
static i64 wl_tier_vec(const i64 *r, i64 n) {
    if (wl_validate_vec(r, n) != 0) return -1;
    if (r[0] == 0) return 3;
    i64 meets = wl_meets_vec(r, n);
    int regular = (r[6] == 0 || r[6] == 1 || r[6] == 2);
    if (meets == 0 || r[6] == 4) return 4;
    if (meets == 1 && regular) return r[7] == 0 ? 0 : 1;
    if (meets == 1) return 2;
    return 3;
}

static int run_guards(i64 *gp, i64 *gf) {
    i64 s4[4] = { 1, 20261223, 6, 0 };
    i64 base[10] = { 1, 20261223, 6, 20270101, 20270630, 0, 0, 0, 5, 1 };
    i64 t[10];
    if (wl_validate_vec(s4, 4) == -1) (*gp)++; else (*gf)++;
    if (wl_after_months(20260229, 1) == -1) (*gp)++; else (*gf)++;
    for (int i=0;i<10;i++) { t[i]=base[i]; } t[2]=0;
    if (wl_validate_vec(t, 10) == 1) (*gp)++; else (*gf)++;
    for (int i=0;i<10;i++) { t[i]=base[i]; } t[4]=0;
    if (wl_validate_vec(t, 10) == 2) (*gp)++; else (*gf)++;
    for (int i=0;i<10;i++) { t[i]=base[i]; } t[3]=20260230;
    if (wl_validate_vec(t, 10) == 3) (*gp)++; else (*gf)++;
    for (int i=0;i<10;i++) { t[i]=base[i]; } t[5]=6;
    if (wl_validate_vec(t, 10) == 4) (*gp)++; else (*gf)++;
    for (int i=0;i<10;i++) { t[i]=base[i]; } t[3]=0; t[4]=0; t[5]=121;
    if (wl_validate_vec(t, 10) == 5) (*gp)++; else (*gf)++;
    for (int i=0;i<10;i++) { t[i]=base[i]; } t[6]=6;
    if (wl_validate_vec(t, 10) == 6) (*gp)++; else (*gf)++;
    for (int i=0;i<10;i++) { t[i]=base[i]; } t[7]=3;
    if (wl_validate_vec(t, 10) == 7) (*gp)++; else (*gf)++;
    for (int i=0;i<10;i++) { t[i]=base[i]; } t[8]=10001;
    if (wl_validate_vec(t, 10) == 8) (*gp)++; else (*gf)++;
    for (int i=0;i<10;i++) { t[i]=base[i]; } t[9]=0;
    if (wl_validate_vec(t, 10) == 9) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *dp, i64 *cp, i64 *gp, i64 *pf) {
    struct { i64 ymd, m, exp; } dcases[] = {
        { 20240131, 1, 20240229 }, { 20250131, 1, 20250228 },
        { 20261223, 6, 20270623 }, { 20261231, 12, 20271231 },
    };
    for (u64 i=0; i<sizeof(dcases)/sizeof(dcases[0]); i++) {
        if (wl_after_months(dcases[i].ymd, dcases[i].m) == dcases[i].exp) (*dp)++; else (*pf)++;
    }
    struct { i64 v[10]; i64 em; i64 et; } cases[] = {
        { { 1,20261223,6,20270101,20270630,0,0,0,5,1 }, 1, 0 },
        { { 1,20261223,6,20270101,20270630,0,1,1,5,1 }, 1, 1 },
        { { 1,20261223,6,20270101,20270630,0,3,0,5,1 }, 1, 2 },
        { { 0,20261223,6,0,0,0,0,0,0,0 }, 2, 3 },
        { { 1,20261223,6,0,0,0,0,0,5,1 }, 2, 3 },
        { { 1,20261223,6,20270101,20270331,0,0,0,5,1 }, 0, 4 },
        { { 1,20261223,6,0,0,12,4,0,5,1 }, 1, 4 },
        { { 1,20261223,6,0,0,6,2,2,0,1 }, 1, 1 },
    };
    for (u64 i=0; i<sizeof(cases)/sizeof(cases[0]); i++) {
        if (wl_validate_vec(cases[i].v, 10) == 0
            && wl_meets_vec(cases[i].v, 10) == cases[i].em
            && wl_tier_vec(cases[i].v, 10) == cases[i].et) (*cp)++; else (*pf)++;
    }
    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[10]; for (int i=0;i<10;i++) { v[i]=0; }
        i64 n = argc - 3;
        for (i64 i=0; i<n && i<10; i++) {
            if (!parse_i64(argv[3+i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "after") && n >= 2) res = wl_after_months(v[0], v[1]);
        else if (str_eq(mode, "validate")) res = wl_validate_vec(v, n);
        else if (str_eq(mode, "meets")) res = wl_meets_vec(v, n);
        else if (str_eq(mode, "tier")) res = wl_tier_vec(v, n);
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
    i64 dp = 0, cp = 0, gp = 0, pf = 0;
    int ok = run_suite(&dp, &cp, &gp, &pf);
    i64 parity = dp + cp;
    i64 total = parity + gp;
    if (argc == 2 && str_eq(argv[1], "--json")) {
        const char *tag = "tender-workload-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"tender-workload", 15);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"status", 6, ok ? (const u8 *)"PASS" : (const u8 *)"FAIL", 4);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"date_passed", 11, dp);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"cases_passed", 12, cp);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_TENDER_WORKLOAD PASS parity=" : "OM_VERIFY_TENDER_WORKLOAD FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, parity); (void)gs_arena_append_cstr(&g_out, "/12 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/11 total=");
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
