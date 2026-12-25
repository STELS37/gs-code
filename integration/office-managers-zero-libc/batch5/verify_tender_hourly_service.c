/*
 * verify_tender_hourly_service.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-tender-hourly-service.mjs (13,971 B)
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

static inline i64 clamp_i64(i64 v, i64 lo, i64 hi) { return v < lo ? lo : (v > hi ? hi : v); }

static i64 hourly_validate_status_vec(const i64 *r, i64 n) {
    if (n < 26) return -1;
    i64 days=r[0], avail=r[1], active=r[2], driver_h=r[3];
    i64 phys_w=r[4], phys_s=r[5], paid_w=r[6], paid_s=r[7];
    i64 diesel_p=r[8], diesel_w=r[9], diesel_s=r[10], driver_p=r[11];
    i64 maint_w=r[12], maint_s=r[13], truck_p=r[14], admin_p=r[15], mob_p=r[16];
    i64 fin_days=r[17], fin_bp=r[18], risk_bp=r[19], tgt_bp=r[20], min_bp=r[21];
    i64 vat_bp=r[22], guar=r[23], has_refs=r[24], guar_ok=r[25];
    if (days<=0 || avail<=0 || active<=0 || driver_h<=0 || diesel_p<=0 || driver_p<=0
        || phys_w<0 || phys_s<0 || paid_w<0 || paid_s<0
        || diesel_w<0 || diesel_s<0 || maint_w<0 || maint_s<0
        || truck_p<0 || admin_p<0 || mob_p<0 || fin_days<0
        || fin_bp<0 || risk_bp<0 || tgt_bp<0 || min_bp<0 || vat_bp<0 || guar<0) return 2;
    if (days > 366 || active > avail) return 1;
    if (phys_w + phys_s > active * 2400 || paid_w + paid_s > avail * 2400) return 3;
    if (phys_w + phys_s > driver_h) return 4;
    if (guar > paid_w + paid_s) return 5;
    if (fin_bp > 20000 || risk_bp > 20000 || vat_bp > 10000 || tgt_bp >= 10000 || min_bp >= 10000) return 6;
    if (min_bp > tgt_bp) return 7;
    if (has_refs != 1) return 8;
    if (guar_ok != 1) return 9;
    return 0;
}

static i64 hourly_daily_direct_cost_vec(const i64 *r, i64 n) {
    if (hourly_validate_status_vec(r, n) != 0) return -1;
    i64 days     = clamp_i64(r[0], 1, 366);
    i64 avail    = clamp_i64(r[1], 1, 1000);
    i64 driver_h = clamp_i64(r[3], 1, 2400000);
    i64 phys_w   = clamp_i64(r[4], 0, 2400000);
    i64 phys_s   = clamp_i64(r[5], 0, 2400000);
    i64 diesel_p = clamp_i64(r[8], 1, 1000000);
    i64 diesel_w = clamp_i64(r[9], 0, 100000);
    i64 diesel_s = clamp_i64(r[10], 0, 100000);
    i64 driver_p = clamp_i64(r[11], 1, 10000000);
    i64 maint_w  = clamp_i64(r[12], 0, 1000000);
    i64 maint_s  = clamp_i64(r[13], 0, 1000000);
    i64 truck_p  = clamp_i64(r[14], 0, 10000000);
    i64 admin_p  = clamp_i64(r[15], 0, 100000000);
    i64 mob_p    = clamp_i64(r[16], 0, 100000000);
    i64 diesel_liters_x10000 = phys_w * diesel_w + phys_s * diesel_s;
    i64 diesel_cost = (diesel_liters_x10000 * diesel_p) / 10000L;
    i64 maint_cost  = phys_w * maint_w + phys_s * maint_s;
    i64 driver_cost = (driver_h * driver_p) / 100L;
    i64 fixed_cost  = (avail * truck_p + admin_p) * 100L + (mob_p * 100L) / days;
    return diesel_cost + maint_cost + driver_cost + fixed_cost;
}

static i64 hourly_mode_ask_vec(const i64 *r, i64 n, int mode) {
    if (hourly_validate_status_vec(r, n) != 0) return -1;
    i64 days     = clamp_i64(r[0], 1, 366);
    i64 avail    = clamp_i64(r[1], 1, 1000);
    i64 driver_h = clamp_i64(r[3], 1, 2400000);
    i64 phys_w   = clamp_i64(r[4], 0, 2400000);
    i64 phys_s   = clamp_i64(r[5], 0, 2400000);
    i64 paid_w   = clamp_i64(r[6], 0, 2400000);
    i64 paid_s   = clamp_i64(r[7], 0, 2400000);
    i64 paid_total = paid_w + paid_s;
    i64 payable = (mode == 0) ? paid_w : paid_s;
    if (payable == 0 || paid_total == 0) return 0;
    i64 diesel_p = clamp_i64(r[8], 1, 1000000);
    i64 diesel_w = clamp_i64(r[9], 0, 100000);
    i64 diesel_s = clamp_i64(r[10], 0, 100000);
    i64 driver_p = clamp_i64(r[11], 1, 10000000);
    i64 maint_w  = clamp_i64(r[12], 0, 1000000);
    i64 maint_s  = clamp_i64(r[13], 0, 1000000);
    i64 truck_p  = clamp_i64(r[14], 0, 10000000);
    i64 admin_p  = clamp_i64(r[15], 0, 100000000);
    i64 mob_p    = clamp_i64(r[16], 0, 100000000);
    i64 fin_days = clamp_i64(r[17], 0, 3660);
    i64 fin_bp   = clamp_i64(r[18], 0, 20000);
    i64 risk_bp  = clamp_i64(r[19], 0, 20000);
    i64 tgt_bp   = clamp_i64(r[20], 0, 9999);
    i64 shared_daily = (driver_h * driver_p) / 100L + (avail * truck_p + admin_p) * 100L + (mob_p * 100L) / days;
    int alloc_w = (mode == 0 || paid_w == 0) ? 1 : 0;
    int alloc_s = (mode == 1 || paid_s == 0) ? 1 : 0;
    i64 mode_diesel_x10000 = (alloc_w ? phys_w * diesel_w : 0) + (alloc_s ? phys_s * diesel_s : 0);
    i64 mode_diesel = (mode_diesel_x10000 * diesel_p) / 10000L;
    i64 mode_maint = (alloc_w ? phys_w * maint_w : 0) + (alloc_s ? phys_s * maint_s : 0);
    i64 direct_hr = clamp_i64((shared_daily * 100L) / paid_total + ((mode_diesel + mode_maint) * 100L) / payable, 0, 100000000L);
    i64 finance_hr = (direct_hr * fin_bp * fin_days) / 3650000L;
    i64 economic_hr = direct_hr + finance_hr;
    return (economic_hr * (10000L + risk_bp)) / (10000L - tgt_bp);
}

static int run_guards(i64 *gp, i64 *gf) {
    i64 short_v[4] = { 30, 2, 2, 2400 };
    i64 base[26] = {30,2,2,2400,1600,400,1600,400,6500,2000,500,80000,450,100,12000,3500,90000,30,1800,500,1500,800,2000,1000,1,1};
    i64 t[26];
    if (hourly_validate_status_vec(short_v, 4) == -1) (*gp)++; else (*gf)++;
    for (int i=0;i<26;i++) { t[i]=base[i]; }
    t[0]=367;
    if (hourly_validate_status_vec(t, 26) == 1) (*gp)++; else (*gf)++;
    for (int i=0;i<26;i++) { t[i]=base[i]; }
    t[8]=0;
    if (hourly_validate_status_vec(t, 26) == 2) (*gp)++; else (*gf)++;
    for (int i=0;i<26;i++) { t[i]=base[i]; }
    t[4]=5000;
    if (hourly_validate_status_vec(t, 26) == 3) (*gp)++; else (*gf)++;
    for (int i=0;i<26;i++) { t[i]=base[i]; }
    t[3]=1000;
    if (hourly_validate_status_vec(t, 26) == 4) (*gp)++; else (*gf)++;
    for (int i=0;i<26;i++) { t[i]=base[i]; }
    t[23]=3000;
    if (hourly_validate_status_vec(t, 26) == 5) (*gp)++; else (*gf)++;
    for (int i=0;i<26;i++) { t[i]=base[i]; }
    t[20]=10000;
    if (hourly_validate_status_vec(t, 26) == 6) (*gp)++; else (*gf)++;
    for (int i=0;i<26;i++) { t[i]=base[i]; }
    t[21]=2000;
    if (hourly_validate_status_vec(t, 26) == 7) (*gp)++; else (*gf)++;
    for (int i=0;i<26;i++) { t[i]=base[i]; }
    t[24]=0;
    if (hourly_validate_status_vec(t, 26) == 8) (*gp)++; else (*gf)++;
    for (int i=0;i<26;i++) { t[i]=base[i]; }
    t[25]=0;
    if (hourly_validate_status_vec(t, 26) == 9) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *cp, i64 *gp, i64 *pf) {
    i64 cases[7][26] = {
        {30,2,2,2400,1600,400,1600,400,6500,2000,500,80000,450,100,12000,3500,90000,30,1800,500,1500,800,2000,1000,1,1},
        {20,1,1,1200,800,200,800,0,7000,2500,600,90000,500,120,15000,2000,40000,0,0,0,1000,500,2000,0,1,1},
        {10,3,2,2000,500,1000,0,1000,6000,1800,400,75000,400,80,10000,4000,50000,45,2200,300,1200,600,2000,500,1,1},
        {30,1,1,1000,400,200,0,0,6500,2000,500,80000,400,100,10000,2500,30000,15,1500,500,1500,500,2000,0,1,1},
        {25,4,4,4000,2000,1000,2000,1000,6800,1500,500,85000,300,100,11000,5000,125000,60,2000,800,2000,1000,2000,1500,1,1},
        {1,1,1,800,800,0,800,0,5000,2000,0,100000,500,0,8000,2000,0,0,0,0,0,0,0,0,1,1},
        {366,10,8,12000,8000,2000,8000,2000,6200,2200,400,95000,550,120,14000,8000,366000,30,1600,400,1800,1000,2000,5000,1,1},
    };
    for (int i = 0; i < 7; i++) {
        i64 st = hourly_validate_status_vec(cases[i], 26);
        i64 dc = hourly_daily_direct_cost_vec(cases[i], 26);
        i64 wk = hourly_mode_ask_vec(cases[i], 26, 0);
        i64 wt = hourly_mode_ask_vec(cases[i], 26, 1);
        int ok_i = (st == 0 && dc > 0);
        if (cases[i][6] == 0) ok_i = ok_i && (wk == 0); else ok_i = ok_i && (wk > 0);
        if (cases[i][7] == 0) ok_i = ok_i && (wt == 0); else ok_i = ok_i && (wt > 0);
        if (ok_i) (*cp)++; else (*pf)++;
    }
    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[26]; for (int i = 0; i < 26; i++) v[i] = 0;
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 26; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "status")) res = hourly_validate_status_vec(v, n);
        else if (str_eq(mode, "daily")) res = hourly_daily_direct_cost_vec(v, n);
        else if (str_eq(mode, "work")) res = hourly_mode_ask_vec(v, n, 0);
        else if (str_eq(mode, "wait")) res = hourly_mode_ask_vec(v, n, 1);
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

    i64 cp = 0, gp = 0, pf = 0;
    int ok = run_suite(&cp, &gp, &pf);
    i64 total = cp + gp;

    if (argc == 2 && str_eq(argv[1], "--json")) {
        const char *tag = "tender-hourly-service-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"tender-hourly-service", 21);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"status", 6, ok ? (const u8 *)"PASS" : (const u8 *)"FAIL", 4);
        (void)gs_arena_append_u8(&g_out, ',');
        (void)gs_json_emit_kv_i64(&g_out, (const u8 *)"cases_passed", 12, cp);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_TENDER_HOURLY_SERVICE PASS cases=" : "OM_VERIFY_TENDER_HOURLY_SERVICE FAIL cases=");
    (void)gs_arena_append_i64_dec(&g_out, cp); (void)gs_arena_append_cstr(&g_out, "/7 guards=");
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
