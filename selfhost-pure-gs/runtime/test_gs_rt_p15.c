/* Zero-libc Phase 15 stdlib selftest (pure SysV AMD64 freestanding) */
typedef unsigned char uint8_t;
typedef long int64_t;
typedef unsigned long uint64_t;

typedef struct {
    uint8_t *base;
    uint64_t cap;
    uint64_t pos;
} Arena;

extern void gs_arena_init(Arena *a, uint8_t *buf, uint64_t cap);
extern int64_t gs_arena_append_cstr(Arena *a, const char *s);
extern int64_t gs_arena_append_u64_dec(Arena *a, uint64_t v);
extern int64_t gs_sys_write(int64_t fd, const void *buf, uint64_t len);
extern void gs_sys_exit_group(int64_t code) __attribute__((noreturn));

/* Existing exports verified from gs_rt_crypto.s */
extern void gs_hex_encode(const uint8_t *src, uint64_t len, uint8_t *dst);
extern int64_t gs_hex_decode(const uint8_t *src, uint64_t len, uint8_t *dst);

/* New exports from gs_rt_id.s */
extern int64_t gs_uuid_parse(const uint8_t *src, uint64_t len, uint8_t out[16]);
extern int64_t gs_uuid_format(const uint8_t in[16], uint8_t *dst, uint64_t cap);
extern int64_t gs_ipv4_parse(const uint8_t *src, uint64_t len, uint8_t out[4]);
extern int64_t gs_ipv4_format(const uint8_t in[4], uint8_t *dst, uint64_t cap);

static uint64_t g_pass = 0, g_fail = 0;

static int eq_n(const uint8_t *a, uint64_t n, const char *b) {
    uint64_t i = 0;
    while (b[i]) i++;
    if (i != n) return 0;
    for (uint64_t j = 0; j < n; j++) {
        if (a[j] != (uint8_t)b[j]) return 0;
    }
    return 1;
}

static void chk(int cond) {
    if (cond) g_pass++; else g_fail++;
}

static void run_tests(void) {
    /* 1. Verify existing gs_hex_encode / gs_hex_decode from gs_rt_crypto.s */
    uint8_t raw[4] = { 0xde, 0xad, 0xbe, 0xef };
    uint8_t hex[16];
    uint8_t dec[16];
    gs_hex_encode(raw, 4, hex);
    chk(eq_n(hex, 8, "deadbeef"));
    chk(gs_hex_decode(hex, 8, dec) == 4);
    chk(dec[0] == 0xde && dec[1] == 0xad && dec[2] == 0xbe && dec[3] == 0xef);
    /* uppercase hex accepted */
    chk(gs_hex_decode((const uint8_t *)"01A9Ff", 6, dec) == 3);
    chk(dec[0] == 0x01 && dec[1] == 0xa9 && dec[2] == 0xff);
    /* odd length & invalid char rejected */
    chk(gs_hex_decode((const uint8_t *)"abc", 3, dec) == -1);
    chk(gs_hex_decode((const uint8_t *)"zz", 2, dec) == -1);

    /* 2. gs_uuid_parse & gs_uuid_format (RFC 4122 lowercase 36 chars) */
    uint8_t u[16];
    uint8_t uf[40];
    const char *u_lo = "550e8400-e29b-41d4-a716-446655440000";
    const char *u_hi = "550E8400-E29B-41D4-A716-446655440000";
    chk(gs_uuid_parse((const uint8_t *)u_lo, 36, u) == 16);
    chk(u[0] == 0x55 && u[3] == 0x00 && u[4] == 0xe2 && u[6] == 0x41 && u[15] == 0x00);
    chk(gs_uuid_format(u, uf, sizeof(uf)) == 36);
    chk(eq_n(uf, 36, u_lo));

    /* uppercase input parses identically and formats lowercase */
    uint8_t u2[16];
    chk(gs_uuid_parse((const uint8_t *)u_hi, 36, u2) == 16);
    chk(gs_uuid_format(u2, uf, 36) == 36);
    chk(eq_n(uf, 36, u_lo));

    /* nil UUID & all-ff UUID */
    const char *u_nil = "00000000-0000-0000-0000-000000000000";
    chk(gs_uuid_parse((const uint8_t *)u_nil, 36, u) == 16);
    chk(gs_uuid_format(u, uf, 36) == 36 && eq_n(uf, 36, u_nil));

    const char *u_max = "ffffffff-ffff-ffff-ffff-ffffffffffff";
    chk(gs_uuid_parse((const uint8_t *)u_max, 36, u) == 16);
    chk(gs_uuid_format(u, uf, 36) == 36 && eq_n(uf, 36, u_max));

    /* UUID negative cases */
    chk(gs_uuid_parse((const uint8_t *)0, 36, u) == -1);
    chk(gs_uuid_parse((const uint8_t *)u_lo, 36, (uint8_t *)0) == -1);
    chk(gs_uuid_parse((const uint8_t *)u_lo, 35, u) == -1);
    chk(gs_uuid_parse((const uint8_t *)u_lo, 37, u) == -1);
    chk(gs_uuid_parse((const uint8_t *)"550e8400xe29b-41d4-a716-446655440000", 36, u) == -1);
    chk(gs_uuid_parse((const uint8_t *)"550e8400-e29b-41d4-a716-44665544000g", 36, u) == -1);
    chk(gs_uuid_format((const uint8_t *)0, uf, 36) == -1);
    chk(gs_uuid_format(u, (uint8_t *)0, 36) == -1);
    chk(gs_uuid_format(u, uf, 35) == -5);

    /* 3. gs_ipv4_parse & gs_ipv4_format */
    uint8_t ip[4];
    uint8_t ipf[20];
    chk(gs_ipv4_parse((const uint8_t *)"0.0.0.0", 7, ip) == 4);
    chk(ip[0] == 0 && ip[1] == 0 && ip[2] == 0 && ip[3] == 0);
    chk(gs_ipv4_format(ip, ipf, sizeof(ipf)) == 7 && eq_n(ipf, 7, "0.0.0.0"));

    chk(gs_ipv4_parse((const uint8_t *)"127.0.0.1", 9, ip) == 4);
    chk(ip[0] == 127 && ip[1] == 0 && ip[2] == 0 && ip[3] == 1);
    chk(gs_ipv4_format(ip, ipf, 9) == 9 && eq_n(ipf, 9, "127.0.0.1"));

    chk(gs_ipv4_parse((const uint8_t *)"255.255.255.255", 15, ip) == 4);
    chk(ip[0] == 255 && ip[1] == 255 && ip[2] == 255 && ip[3] == 255);
    chk(gs_ipv4_format(ip, ipf, 15) == 15 && eq_n(ipf, 15, "255.255.255.255"));

    chk(gs_ipv4_parse((const uint8_t *)"10.66.1.2", 9, ip) == 4);
    chk(gs_ipv4_format(ip, ipf, 9) == 9 && eq_n(ipf, 9, "10.66.1.2"));

    /* IPv4 negative cases: NULL, empty, leading zeros, overflow, dots, junk */
    chk(gs_ipv4_parse((const uint8_t *)0, 7, ip) == -1);
    chk(gs_ipv4_parse((const uint8_t *)"1.2.3.4", 7, (uint8_t *)0) == -1);
    chk(gs_ipv4_parse((const uint8_t *)"", 0, ip) == -1);
    chk(gs_ipv4_parse((const uint8_t *)"01.2.3.4", 8, ip) == -1);
    chk(gs_ipv4_parse((const uint8_t *)"1.02.3.4", 8, ip) == -1);
    chk(gs_ipv4_parse((const uint8_t *)"1.2.3.00", 8, ip) == -1);
    chk(gs_ipv4_parse((const uint8_t *)"256.0.0.1", 9, ip) == -1);
    chk(gs_ipv4_parse((const uint8_t *)"1.2.3.999", 9, ip) == -1);
    chk(gs_ipv4_parse((const uint8_t *)"1.2.3", 5, ip) == -1);
    chk(gs_ipv4_parse((const uint8_t *)"1.2.3.4.5", 9, ip) == -1);
    chk(gs_ipv4_parse((const uint8_t *)"1.2.3.4 ", 8, ip) == -1);
    chk(gs_ipv4_parse((const uint8_t *)"1.2.3.4.", 8, ip) == -1);
    chk(gs_ipv4_parse((const uint8_t *)".1.2.3.4", 8, ip) == -1);
    chk(gs_ipv4_parse((const uint8_t *)"1..2.3.4", 8, ip) == -1);
    chk(gs_ipv4_parse((const uint8_t *)"1.2.a.4", 7, ip) == -1);

    /* IPv4 format overflow & NULL guards */
    chk(gs_ipv4_format((const uint8_t *)0, ipf, 15) == -1);
    chk(gs_ipv4_format(ip, (uint8_t *)0, 15) == -1);
    uint8_t ip_10[4] = { 10, 66, 1, 2 };
    chk(gs_ipv4_format(ip_10, ipf, 8) == -5);   /* 10.66.1.2 needs 9 bytes */
    uint8_t ip_max[4] = { 255, 255, 255, 255 };
    chk(gs_ipv4_format(ip_max, ipf, 14) == -5);
}

void _start(void) {
    run_tests();
    uint8_t ob[128];
    Arena out;
    gs_arena_init(&out, ob, sizeof(ob));
    gs_arena_append_cstr(&out, "GS_RT_P15_SELFTEST=");
    gs_arena_append_cstr(&out, g_fail == 0 ? "PASS " : "FAIL ");
    gs_arena_append_u64_dec(&out, g_pass);
    gs_arena_append_cstr(&out, "/");
    gs_arena_append_u64_dec(&out, g_pass + g_fail);
    gs_arena_append_cstr(&out, "\n");
    gs_sys_write(1, out.base, out.pos);
    gs_sys_exit_group(g_fail == 0 ? 0 : 1);
}
