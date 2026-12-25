/*
 * test_gs_rt_p6.c — Zero-libc test suite for Phase 6 runtime stdlib primitives
 * Tests: gs_ct_eq, gs_hmac_sha256 (RFC 4231 TC2 + long key + fail-closed >4096),
 *        gs_json_emit_kv_bool, gs_json_emit_kv_null (validated by gs_json_validate_strict),
 *        gs_sys_getsockname, gs_sys_getsockopt (SO_ERROR on loopback TCP socket).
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

extern i64 gs_ct_eq(const u8 *a, const u8 *b, u64 len);
extern void gs_hmac_sha256(const u8 *key, u64 key_len, const u8 *msg, u64 msg_len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

extern void gs_arena_init(Arena *a, u8 *base, u64 cap);
extern i64 gs_arena_append_cstr(Arena *a, const char *s);
extern i64 gs_arena_append_u8(Arena *a, u8 ch);
extern i64 gs_arena_append_u64_dec(Arena *a, u64 val);
extern i64 gs_mem_eq(const u8 *a, const u8 *b, u64 len);
extern u64 gs_cstr_len(const char *s);

extern i64 gs_json_emit_kv_bool(Arena *a, const u8 *k, u64 klen, i64 val);
extern i64 gs_json_emit_kv_null(Arena *a, const u8 *k, u64 klen);
extern i64 gs_json_validate_strict(const u8 *buf, u64 len, Arena *scratch);

extern i64 gs_sys_socket(i64 domain, i64 type, i64 protocol);
extern i64 gs_sys_bind(i64 fd, const void *addr, u64 addrlen);
extern i64 gs_sys_getsockname(i64 fd, void *addr, u32 *addrlen);
extern i64 gs_sys_getsockopt(i64 fd, i64 level, i64 optname, void *optval, u32 *optlen);
extern i64 gs_sys_close(i64 fd);
extern i64 gs_sys_write_all(i64 fd, const void *buf, u64 len);
extern void gs_sys_exit_group(i64 status) __attribute__((noreturn));

static int g_pass = 0;
static int g_fail = 0;

static void check(int cond, const char *name) {
    if (cond) {
        g_pass++;
    } else {
        g_fail++;
        static const char p[] = "FAIL: ";
        gs_sys_write_all(2, p, sizeof(p) - 1);
        gs_sys_write_all(2, name, gs_cstr_len(name));
        gs_sys_write_all(2, "\n", 1);
    }
}

void test_p6_main(void) {
    /* 1. Constant-time compare */
    check(gs_ct_eq((const u8 *)"abcd", (const u8 *)"abcd", 4) == 1, "ct_eq_same");
    check(gs_ct_eq((const u8 *)"abcd", (const u8 *)"abce", 4) == 0, "ct_eq_diff_last");
    check(gs_ct_eq((const u8 *)"abcd", (const u8 *)"xbcd", 4) == 0, "ct_eq_diff_first");
    check(gs_ct_eq((const u8 *)"", (const u8 *)"", 0) == 1, "ct_eq_empty");

    /* 2. HMAC-SHA-256 RFC 4231 Test Case 2 */
    static const u8 key[] = "Jefe";
    static const u8 msg[] = "what do ya want for nothing?";
    static const char expected[] = "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843";
    u8 mac[32];
    u8 hex[64];
    gs_hmac_sha256(key, 4, msg, 28, mac);
    gs_hex_encode(mac, 32, hex);
    check(gs_ct_eq(hex, (const u8 *)expected, 64) == 1, "hmac_rfc4231_tc2");

    /* Long key (>64 bytes) */
    u8 lkey[131];
    for (int i = 0; i < 131; i++) lkey[i] = 0xAA;
    u8 lmac[32];
    gs_hmac_sha256(lkey, 131, (const u8 *)"Test Using Larger Than Block-Size Key - Hash Key First", 54, lmac);
    u8 lhex[64];
    gs_hex_encode(lmac, 32, lhex);
    static const char lexp[] = "60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54";
    check(gs_ct_eq(lhex, (const u8 *)lexp, 64) == 1, "hmac_rfc4231_tc6");

    /* Fail-closed msg_len > 4096 zeroes out[32] */
    u8 zmac[32];
    for (int i = 0; i < 32; i++) zmac[i] = 0xFF;
    gs_hmac_sha256(key, 4, msg, 4097, zmac);
    int all_zero = 1;
    for (int i = 0; i < 32; i++) if (zmac[i] != 0) all_zero = 0;
    check(all_zero, "hmac_fail_closed_gt4096");

    /* 3. JSON bool & null emitters + strict RFC 8259 validation */
    u8 jbuf[256], jscr[512];
    Arena ja, js;
    gs_arena_init(&ja, jbuf, sizeof(jbuf));
    gs_arena_init(&js, jscr, sizeof(jscr));
    gs_arena_append_u8(&ja, '{');
    check(gs_json_emit_kv_bool(&ja, (const u8 *)"ok", 2, 1) == 0, "json_bool_true_rc");
    gs_arena_append_u8(&ja, ',');
    check(gs_json_emit_kv_bool(&ja, (const u8 *)"bad", 3, 0) == 0, "json_bool_false_rc");
    gs_arena_append_u8(&ja, ',');
    check(gs_json_emit_kv_null(&ja, (const u8 *)"err", 3) == 0, "json_null_rc");
    gs_arena_append_u8(&ja, '}');
    static const char jexp[] = "{\"ok\":true,\"bad\":false,\"err\":null}";
    check(ja.pos == gs_cstr_len(jexp) && gs_mem_eq(jbuf, (const u8 *)jexp, ja.pos) == 1, "json_bool_null_exact");
    check(gs_json_validate_strict(jbuf, ja.pos, &js) == 0, "json_bool_null_strict");

    /* 4. getsockname + getsockopt (SO_ERROR) on ephemeral loopback socket */
    i64 sfd = gs_sys_socket(2 /*AF_INET*/, 1 | 0x80000 /*SOCK_STREAM|SOCK_CLOEXEC*/, 0);
    check(sfd >= 0, "socket_af_inet");
    if (sfd >= 0) {
        u8 sa[16];
        for (int i = 0; i < 16; i++) sa[i] = 0;
        sa[0] = 2; /* AF_INET */
        sa[4] = 127; sa[5] = 0; sa[6] = 0; sa[7] = 1;
        check(gs_sys_bind(sfd, sa, 16) == 0, "bind_ephemeral");
        u8 out_sa[16];
        u32 alen = 16;
        check(gs_sys_getsockname(sfd, out_sa, &alen) == 0, "getsockname_ok");
        u16 port_be = (u16)(((u16)out_sa[2] << 8) | (u16)out_sa[3]);
        check(port_be > 0, "getsockname_port_nonzero");
        int so_err = -1;
        u32 olen = 4;
        check(gs_sys_getsockopt(sfd, 1 /*SOL_SOCKET*/, 4 /*SO_ERROR*/, &so_err, &olen) == 0 && so_err == 0, "getsockopt_so_error_0");
        gs_sys_close(sfd);
    }

    u8 obuf[128];
    Arena oa;
    gs_arena_init(&oa, obuf, sizeof(obuf));
    gs_arena_append_cstr(&oa, g_fail == 0 ? "GS_RT_P6_SELFTEST=PASS " : "GS_RT_P6_SELFTEST=FAIL ");
    gs_arena_append_u64_dec(&oa, (u64)g_pass);
    gs_arena_append_cstr(&oa, "/");
    gs_arena_append_u64_dec(&oa, (u64)(g_pass + g_fail));
    gs_arena_append_u8(&oa, '\n');
    gs_sys_write_all(1, oa.base, oa.pos);
    gs_sys_exit_group(g_fail == 0 ? 0 : 1);
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  and $-16, %rsp\n"
    "  call test_p6_main\n"
    "  mov $231, %eax\n"
    "  xor %edi, %edi\n"
    "  syscall\n"
);
