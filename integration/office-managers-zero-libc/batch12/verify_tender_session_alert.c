/*
 * verify_tender_session_alert.c — Standalone Zero-Libc ELF64 Policy Verifier
 * Replaces integration/office-managers/verify-tender-session-alert.mjs (8,196 B)
 * Mirrors integration/office-managers/tender-session-alert.gs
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

static int valid_alert(i64 rv, i64 okf, i64 sc) {
    return rv >= 0 && rv <= 1 && okf >= 0 && okf <= 1 && sc >= 0 && sc <= 8;
}
static int is_auth_lost(i64 sc) { return sc == 2 || sc == 3; }

static i64 alert_decision(i64 rv, i64 okf, i64 sc) {
    if (!valid_alert(rv, okf, sc)) return -1;
    if (rv == 0) return 2;
    return (okf == 1 && sc == 1) ? 0 : 1;
}
static i64 alert_severity(i64 rv, i64 okf, i64 sc) {
    if (!valid_alert(rv, okf, sc)) return -1;
    if (rv == 0) return 1;
    if (okf == 1 && sc == 1) return 0;
    return is_auth_lost(sc) ? 2 : 1;
}
static i64 alert_retry(i64 rv, i64 okf, i64 sc) {
    if (!valid_alert(rv, okf, sc)) return -1;
    if (rv == 0) return 60;
    if (okf == 1 && sc == 1) return 0;
    return is_auth_lost(sc) ? 20 : 60;
}
static i64 alert_flags(i64 rv, i64 okf, i64 sc) {
    if (!valid_alert(rv, okf, sc)) return -1;
    if (rv == 0) return 17;
    if (okf == 1 && sc == 1) return 0;
    return is_auth_lost(sc) ? 15 : 17;
}

static int run_guards(i64 *gp, i64 *gf) {
    if (alert_decision(2, 0, 0) == -1) (*gp)++; else (*gf)++;
    if (alert_severity(1, 2, 0) == -1) (*gp)++; else (*gf)++;
    if (alert_retry(1, 0, 9) == -1) (*gp)++; else (*gf)++;
    if (alert_flags(1, 0, -1) == -1) (*gp)++; else (*gf)++;
    /* Law: invalid report always UNAVAILABLE (dec=2, sev=1, retry=60, flags=17) */
    int l1 = 1;
    for (i64 o = 0; o <= 1; o++) {
        for (i64 s = 0; s <= 8; s++) {
            if (alert_decision(0, o, s) != 2 || alert_severity(0, o, s) != 1 ||
                alert_retry(0, o, s) != 60 || alert_flags(0, o, s) != 17) l1 = 0;
        }
    }
    if (l1) (*gp)++; else (*gf)++;
    /* Law: unavailable statuses never escalate to owner (bit 4 clear) */
    int l2 = 1;
    for (i64 s = 4; s <= 8; s++) {
        if ((alert_flags(1, 0, s) & 4) != 0) l2 = 0;
    }
    if (l2) (*gp)++; else (*gf)++;
    return (*gf == 0);
}

static int run_suite(i64 *pp, i64 *gp, i64 *pf) {
    /* healthy */
    if (alert_decision(1, 1, 1) == 0 && alert_severity(1, 1, 1) == 0 && alert_retry(1, 1, 1) == 0 && alert_flags(1, 1, 1) == 0) (*pp)++; else (*pf)++;
    /* ok=0 with AUTHENTICATED => degraded/unavailable */
    if (alert_decision(1, 0, 1) == 1 && alert_severity(1, 0, 1) == 1 && alert_retry(1, 0, 1) == 60 && alert_flags(1, 0, 1) == 17) (*pp)++; else (*pf)++;
    /* auth_lost_suspected (2) */
    if (alert_decision(1, 0, 2) == 1 && alert_severity(1, 0, 2) == 2 && alert_retry(1, 0, 2) == 20 && alert_flags(1, 0, 2) == 15) (*pp)++; else (*pf)++;
    if (alert_decision(1, 1, 2) == 1 && alert_severity(1, 1, 2) == 2 && alert_retry(1, 1, 2) == 20 && alert_flags(1, 1, 2) == 15) (*pp)++; else (*pf)++;
    /* signed_out (3) */
    if (alert_decision(1, 0, 3) == 1 && alert_severity(1, 0, 3) == 2 && alert_retry(1, 0, 3) == 20 && alert_flags(1, 0, 3) == 15) (*pp)++; else (*pf)++;
    /* unavailable codes 0, 4..8 */
    if (alert_decision(1, 0, 0) == 1 && alert_flags(1, 0, 0) == 17) (*pp)++; else (*pf)++;
    if (alert_decision(1, 0, 4) == 1 && alert_flags(1, 0, 4) == 17) (*pp)++; else (*pf)++;
    if (alert_decision(1, 0, 5) == 1 && alert_flags(1, 0, 5) == 17) (*pp)++; else (*pf)++;
    if (alert_decision(1, 0, 6) == 1 && alert_flags(1, 0, 6) == 17) (*pp)++; else (*pf)++;
    if (alert_decision(1, 0, 7) == 1 && alert_flags(1, 0, 7) == 17) (*pp)++; else (*pf)++;
    if (alert_decision(1, 0, 8) == 1 && alert_flags(1, 0, 8) == 17) (*pp)++; else (*pf)++;

    i64 gf = 0;
    run_guards(gp, &gf);
    *pf += gf;
    return (*pf == 0);
}

i64 gs_main(i64 argc, char **argv) {
    if (argc >= 3 && str_eq(argv[1], "--eval")) {
        const char *mode = argv[2];
        i64 v[3]; for (int i = 0; i < 3; i++) { v[i] = 0; }
        i64 n = argc - 3;
        for (i64 i = 0; i < n && i < 3; i++) {
            if (!parse_i64(argv[3 + i], &v[i])) { write_cstr(2, "ERR_PARSE\n"); return 2; }
        }
        i64 res = -99;
        if (str_eq(mode, "decision")) res = (n < 3) ? -1 : alert_decision(v[0], v[1], v[2]);
        else if (str_eq(mode, "severity")) res = (n < 3) ? -1 : alert_severity(v[0], v[1], v[2]);
        else if (str_eq(mode, "retry")) res = (n < 3) ? -1 : alert_retry(v[0], v[1], v[2]);
        else if (str_eq(mode, "flags")) res = (n < 3) ? -1 : alert_flags(v[0], v[1], v[2]);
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
        const char *tag = "tender-session-alert-v1";
        u8 digest[32], hex[65];
        gs_sha256((const u8 *)tag, gs_cstr_len(tag), digest);
        gs_hex_encode(digest, 32, hex);
        hex[64] = 0;
        gs_arena_init(&g_out, g_out_buf, sizeof(g_out_buf));
        gs_arena_init(&g_jscratch, g_jscratch_buf, sizeof(g_jscratch_buf));
        (void)gs_arena_append_u8(&g_out, '{');
        (void)gs_json_emit_kv_str(&g_out, (const u8 *)"module", 6, (const u8 *)"tender-session-alert", 20);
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
    (void)gs_arena_append_cstr(&g_out, ok ? "OM_VERIFY_TENDER_SESSION_ALERT PASS parity=" : "OM_VERIFY_TENDER_SESSION_ALERT FAIL parity=");
    (void)gs_arena_append_i64_dec(&g_out, pp); (void)gs_arena_append_cstr(&g_out, "/11 guards=");
    (void)gs_arena_append_i64_dec(&g_out, gp); (void)gs_arena_append_cstr(&g_out, "/6 total=");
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
