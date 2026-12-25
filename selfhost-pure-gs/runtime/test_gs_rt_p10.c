/* Zero-libc Phase 10 stdlib selftest (pure SysV AMD64 freestanding) */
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
extern int64_t gs_fmt_rfc3339_utc(int64_t epoch_sec, uint8_t *out, uint64_t cap);
extern int64_t gs_parse_rfc3339_utc(const uint8_t *s, uint64_t len, int64_t *out_epoch_sec);
extern void gs_hex_encode(const uint8_t *src, uint64_t len, uint8_t *dst);
extern int64_t gs_hex_decode(const uint8_t *src, uint64_t len, uint8_t *dst);

static uint64_t g_pass = 0, g_fail = 0;

static int eq20(const uint8_t *a, const char *b) {
    for (int i = 0; i < 20; i++) {
        if (a[i] != (uint8_t)b[i]) return 0;
    }
    return 1;
}

static int eq_n(const uint8_t *a, const char *b, uint64_t n) {
    for (uint64_t i = 0; i < n; i++) {
        if (a[i] != (uint8_t)b[i]) return 0;
    }
    return 1;
}

static void chk(int cond) {
    if (cond) g_pass++; else g_fail++;
}

static void run_tests(void) {
    uint8_t buf[32];
    int64_t ts = 0;

    /* 1. RFC 3339 UTC formatting & round-trip */
    /* Unix epoch */
    chk(gs_fmt_rfc3339_utc(0, buf, sizeof(buf)) == 20);
    chk(eq20(buf, "1970-01-01T00:00:00Z"));
    chk(gs_parse_rfc3339_utc(buf, 20, &ts) == 0 && ts == 0);

    /* Leap day 2000-02-29T12:34:56Z (951827696) */
    chk(gs_fmt_rfc3339_utc(951827696LL, buf, sizeof(buf)) == 20);
    chk(eq20(buf, "2000-02-29T12:34:56Z"));
    chk(gs_parse_rfc3339_utc(buf, 20, &ts) == 0 && ts == 951827696LL);

    /* Modern date 2026-12-25T17:00:00Z (1798218000) */
    chk(gs_fmt_rfc3339_utc(1798218000LL, buf, sizeof(buf)) == 20);
    chk(eq20(buf, "2026-12-25T17:00:00Z"));
    chk(gs_parse_rfc3339_utc(buf, 20, &ts) == 0 && ts == 1798218000LL);

    /* Negative epoch: 1969-12-31T23:59:59Z (-1) */
    chk(gs_fmt_rfc3339_utc(-1LL, buf, sizeof(buf)) == 20);
    chk(eq20(buf, "1969-12-31T23:59:59Z"));
    chk(gs_parse_rfc3339_utc(buf, 20, &ts) == 0 && ts == -1LL);

    /* Far boundary: 9999-12-31T23:59:59Z (253402300799) */
    chk(gs_fmt_rfc3339_utc(253402300799LL, buf, sizeof(buf)) == 20);
    chk(eq20(buf, "9999-12-31T23:59:59Z"));
    chk(gs_parse_rfc3339_utc(buf, 20, &ts) == 0 && ts == 253402300799LL);

    /* Year 0000 boundary: 0000-01-01T00:00:00Z (-62167219200) */
    chk(gs_fmt_rfc3339_utc(-62167219200LL, buf, sizeof(buf)) == 20);
    chk(eq20(buf, "0000-01-01T00:00:00Z"));
    chk(gs_parse_rfc3339_utc(buf, 20, &ts) == 0 && ts == -62167219200LL);

    /* Bounds & range errors */
    chk(gs_fmt_rfc3339_utc(0, buf, 19) == -5);
    chk(gs_fmt_rfc3339_utc(253402300800LL, buf, sizeof(buf)) == -1);
    chk(gs_fmt_rfc3339_utc(-62167219201LL, buf, sizeof(buf)) == -1);

    /* Strict RFC 3339 negative tests */
    chk(gs_parse_rfc3339_utc((const uint8_t *)"2026-12-25T17:00:00", 19, &ts) == -1);
    chk(gs_parse_rfc3339_utc((const uint8_t *)"2026-12-25 17:00:00Z", 20, &ts) == -1);
    chk(gs_parse_rfc3339_utc((const uint8_t *)"2026-13-01T00:00:00Z", 20, &ts) == -1);
    chk(gs_parse_rfc3339_utc((const uint8_t *)"1900-02-29T00:00:00Z", 20, &ts) == -1);
    chk(gs_parse_rfc3339_utc((const uint8_t *)"2026-04-31T00:00:00Z", 20, &ts) == -1);
    chk(gs_parse_rfc3339_utc((const uint8_t *)"2026-01-01T24:00:00Z", 20, &ts) == -1);
    chk(gs_parse_rfc3339_utc((const uint8_t *)"2026-01-01T00:60:00Z", 20, &ts) == -1);
    chk(gs_parse_rfc3339_utc((const uint8_t *)"2026-01-01T00:00:60Z", 20, &ts) == -1);

    /* 2. Lowercase hex encode & strict hex decode */
    const uint8_t raw[] = { 0x00, 0x0f, 0xab, 0xcd, 0xef, 0x55 };
    uint8_t hex[12];
    uint8_t dec[6];
    gs_hex_encode(raw, sizeof(raw), hex);
    chk(eq_n(hex, "000fabcdef55", 12));
    chk(gs_hex_decode(hex, 12, dec) == 6);
    int hok = 1;
    for (uint64_t i = 0; i < 6; i++) {
        if (dec[i] != raw[i]) hok = 0;
    }
    chk(hok);
    /* uppercase decode + empty + negative odd/non-hex */
    chk(gs_hex_decode((const uint8_t *)"DEADBEEF", 8, dec) == 4 &&
        dec[0] == 0xde && dec[1] == 0xad && dec[2] == 0xbe && dec[3] == 0xef);
    chk(gs_hex_decode((const uint8_t *)"", 0, dec) == 0);
    chk(gs_hex_decode((const uint8_t *)"abc", 3, dec) == -1);
    chk(gs_hex_decode((const uint8_t *)"0g", 2, dec) == -1);
    chk(gs_hex_decode((const uint8_t *)"zz", 2, dec) == -1);

    /* emit summary */
    uint8_t obuf[128];
    Arena o;
    gs_arena_init(&o, obuf, sizeof(obuf));
    gs_arena_append_cstr(&o, g_fail == 0 ? "GS_RT_P10_SELFTEST=PASS " : "GS_RT_P10_SELFTEST=FAIL ");
    gs_arena_append_u64_dec(&o, g_pass);
    gs_arena_append_cstr(&o, "/");
    gs_arena_append_u64_dec(&o, g_pass + g_fail);
    gs_arena_append_cstr(&o, "\n");
    gs_sys_write(1, o.base, o.pos);
    gs_sys_exit_group(g_fail == 0 ? 0 : 1);
}

void _start(void) {
    run_tests();
}
