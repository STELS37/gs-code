/* Phase 55 zero-libc ELF64 core harness for test/native-postgres.test.mjs
 * Models PostgreSQL v3 wire protocol encoding (Sync/Flush/Terminate/CopyDone/Startup/
 * native_postgres_sum Parse/Bind/Execute/Sync with signed big-endian int32 params),
 * streaming frame receiver framing & overflow rejection, and metadata bounds checks.
 * No libc, no __uint128_t division, deterministic static link.
 */
#include <stdint.h>

extern void gs_sys_exit_group(int code);
extern long gs_sys_write(int fd, const void *buf, uint64_t len);

__asm__(
    ".text\n"
    ".globl _start\n"
    ".type _start, @function\n"
    "_start:\n"
    "  xor %rbp, %rbp\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %rax, %rdi\n"
    "  mov $231, %rax\n"
    "  syscall\n"
    "  hlt\n"
);

static uint64_t str_len(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int str_eq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++;
        b++;
    }
    return *a == *b;
}

static void write_str(const char *s) {
    (void)gs_sys_write(1, s, str_len(s));
}

static void write_u64(uint64_t v) {
    char buf[32];
    int i = 0;
    if (v == 0) {
        buf[i++] = '0';
    } else {
        char tmp[32];
        int j = 0;
        while (v > 0) {
            tmp[j++] = (char)('0' + (v % 10ULL));
            v /= 10ULL;
        }
        while (j > 0) buf[i++] = tmp[--j];
    }
    (void)gs_sys_write(1, buf, (uint64_t)i);
}

static void write_i64(int64_t v) {
    if (v < 0) {
        write_str("-");
        uint64_t u = (uint64_t)(-(v + 1)) + 1ULL;
        write_u64(u);
    } else {
        write_u64((uint64_t)v);
    }
}

static void write_hex_bytes(const uint8_t *buf, uint32_t len) {
    static const char hex[] = "0123456789abcdef";
    char out[256];
    uint32_t pos = 0;
    for (uint32_t i = 0; i < len; i++) {
        out[pos++] = hex[(buf[i] >> 4) & 0xFU];
        out[pos++] = hex[buf[i] & 0xFU];
        if (pos == 256) {
            (void)gs_sys_write(1, out, pos);
            pos = 0;
        }
    }
    if (pos > 0) (void)gs_sys_write(1, out, pos);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') {
        neg = 1;
        s++;
    }
    if (!*s) return 0;
    uint64_t u = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        u = u * 10ULL + (uint64_t)(*s - '0');
        s++;
    }
    *out = neg ? -(int64_t)u : (int64_t)u;
    return 1;
}

static uint32_t put_u16be(uint8_t *buf, uint32_t pos, uint16_t v) {
    buf[pos++] = (uint8_t)((v >> 8) & 0xFFU);
    buf[pos++] = (uint8_t)(v & 0xFFU);
    return pos;
}

static uint32_t put_u32be(uint8_t *buf, uint32_t pos, uint32_t v) {
    buf[pos++] = (uint8_t)((v >> 24) & 0xFFU);
    buf[pos++] = (uint8_t)((v >> 16) & 0xFFU);
    buf[pos++] = (uint8_t)((v >> 8) & 0xFFU);
    buf[pos++] = (uint8_t)(v & 0xFFU);
    return pos;
}

static uint32_t put_cstr(uint8_t *buf, uint32_t pos, const char *s) {
    while (*s) buf[pos++] = (uint8_t)(*s++);
    buf[pos++] = 0;
    return pos;
}

static uint32_t encode_simple_tag(uint8_t *buf, uint8_t tag) {
    buf[0] = tag;
    return put_u32be(buf, 1, 4U);
}

/* Encodes native_postgres_sum phases 0..3 matching test/native-postgres.test.mjs:
 * 0: Parse  ("", "SELECT $1::int4 + $2::int4", 2, [23, 23])
 * 1: Bind   ("", "", [1], [1], 2, [4, a_be32, 4, b_be32], [1], [1])
 * 2: Execute("", 0)
 * 3: Sync   ()
 */
static uint32_t encode_pg_sum(uint8_t *buf, int64_t phase, int32_t a, int32_t b) {
    uint32_t p = 0;
    if (phase == 0) {
        buf[p++] = 'P';
        p = put_u32be(buf, p, 0); /* patched below */
        p = put_cstr(buf, p, "");
        p = put_cstr(buf, p, "SELECT $1::int4 + $2::int4");
        p = put_u16be(buf, p, 2);
        p = put_u32be(buf, p, 23);
        p = put_u32be(buf, p, 23);
        (void)put_u32be(buf, 1, p - 1);
        return p;
    } else if (phase == 1) {
        buf[p++] = 'B';
        p = put_u32be(buf, p, 0);
        p = put_cstr(buf, p, "");
        p = put_cstr(buf, p, "");
        p = put_u16be(buf, p, 1);
        p = put_u16be(buf, p, 1);
        p = put_u16be(buf, p, 2);
        p = put_u32be(buf, p, 4);
        p = put_u32be(buf, p, (uint32_t)a);
        p = put_u32be(buf, p, 4);
        p = put_u32be(buf, p, (uint32_t)b);
        p = put_u16be(buf, p, 1);
        p = put_u16be(buf, p, 1);
        (void)put_u32be(buf, 1, p - 1);
        return p;
    } else if (phase == 2) {
        buf[p++] = 'E';
        p = put_u32be(buf, p, 0);
        p = put_cstr(buf, p, "");
        p = put_u32be(buf, p, 0);
        (void)put_u32be(buf, 1, p - 1);
        return p;
    } else if (phase == 3) {
        return encode_simple_tag(buf, 'S');
    }
    return 0;
}

#define MAX_PG_FRAME 65536

/* Streaming receiver state machine simulation.
 * Returns:
 *   1: complete message received (*consumed1, *consumed2, *total)
 *   3: rejected oversized frame (declared_len > MAX_PG_FRAME or declared_len < 4)
 */
static int sim_receive(int64_t declared_len, int64_t split, int64_t *c1, int64_t *c2, int64_t *total) {
    if (declared_len < 4 || declared_len > MAX_PG_FRAME) {
        *c1 = 0; *c2 = 0; *total = 0;
        return 3;
    }
    int64_t t = 1 + declared_len;
    int64_t s = split;
    if (s < 0) s = 0;
    if (s > t) s = t;
    *c1 = s;
    *c2 = t - s;
    *total = t;
    return 1;
}

static int validate_meta(int64_t len, int64_t oid) {
    if (len < 0 || len > 0xFFFFFFFFLL) return 0;
    if (oid < 0 || oid > 0xFFFFFFFFLL) return 0;
    return 1;
}

static int run_selftest(void) {
    int pass = 0;
    uint8_t buf[128];

    /* 1. Sync ('S', len=4) */
    if (encode_simple_tag(buf, 'S') == 5 && buf[0] == 'S' && buf[4] == 4) pass++;

    /* 2. Flush ('H'), Terminate ('X'), CopyDone ('c') */
    if (encode_simple_tag(buf, 'H') == 5 && buf[0] == 'H' &&
        encode_simple_tag(buf, 'X') == 5 && buf[0] == 'X' &&
        encode_simple_tag(buf, 'c') == 5 && buf[0] == 'c') {
        pass++;
    }

    /* 3. pg_sum phase 0 (Parse) */
    uint32_t n0 = encode_pg_sum(buf, 0, 41, 1);
    if (n0 == 43 && buf[0] == 'P' && buf[4] == 42) pass++;

    /* 4. pg_sum phase 1 (Bind) with (-17, 5) */
    uint32_t n1 = encode_pg_sum(buf, 1, -17, 5);
    if (n1 == 33 && buf[0] == 'B' && buf[4] == 32) pass++;

    /* 5. pg_sum phase 2 (Execute) */
    uint32_t n2 = encode_pg_sum(buf, 2, 0, 0);
    if (n2 == 10 && buf[0] == 'E' && buf[4] == 9) pass++;

    /* 6. Streaming receiver split delivery */
    int64_t c1, c2, tot;
    if (sim_receive(10, 4, &c1, &c2, &tot) == 1 && c1 == 4 && c2 == 7 && tot == 11) pass++;

    /* 7. Streaming receiver rejects huge frame 0x7fffffff and < 4 */
    if (sim_receive(0x7FFFFFFFLL, 5, &c1, &c2, &tot) == 3 &&
        sim_receive(3, 2, &c1, &c2, &tot) == 3) {
        pass++;
    }

    /* 8. Metadata validation bounds */
    if (validate_meta(0, 23) == 1 &&
        validate_meta(-1, 23) == 0 &&
        validate_meta(0, 0x100000000LL) == 0) {
        pass++;
    }

    if (pass == 8) {
        write_str("SELFTEST_PASS native_postgres=8/8\n");
        return 0;
    }
    write_str("SELFTEST_FAIL native_postgres=");
    write_i64(pass);
    write_str("/8\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && str_eq(argv[1], "--selftest")) {
        return run_selftest();
    }
    if (argc == 5 && str_eq(argv[1], "sum")) {
        int64_t phase, a, b;
        if (!parse_i64(argv[2], &phase) || !parse_i64(argv[3], &a) || !parse_i64(argv[4], &b)) {
            write_str("ERROR invalid args\n");
            return 2;
        }
        uint8_t buf[128];
        uint32_t n = encode_pg_sum(buf, phase, (int32_t)a, (int32_t)b);
        if (n == 0) {
            write_str("ERROR bad phase\n");
            return 2;
        }
        write_str("FRAME len="); write_u64(n);
        write_str(" hex="); write_hex_bytes(buf, n);
        write_str("\n");
        return 0;
    }
    if (argc == 3 && str_eq(argv[1], "tag")) {
        int64_t t;
        if (!parse_i64(argv[2], &t) || (t != 6 && t != 7 && t != 8 && t != 14)) {
            write_str("ERROR bad tag op\n");
            return 2;
        }
        uint8_t ch = (t == 6) ? 'S' : (t == 7) ? 'H' : (t == 8) ? 'X' : 'c';
        uint8_t buf[16];
        uint32_t n = encode_simple_tag(buf, ch);
        write_str("FRAME len="); write_u64(n);
        write_str(" hex="); write_hex_bytes(buf, n);
        write_str("\n");
        return 0;
    }
    if (argc == 4 && str_eq(argv[1], "receive")) {
        int64_t dlen, split;
        if (!parse_i64(argv[2], &dlen) || !parse_i64(argv[3], &split)) {
            write_str("ERROR invalid args\n");
            return 2;
        }
        int64_t c1, c2, tot;
        int rc = sim_receive(dlen, split, &c1, &c2, &tot);
        if (rc == 1) {
            write_str("RECV status=1 c1="); write_i64(c1);
            write_str(" c2="); write_i64(c2);
            write_str(" total="); write_i64(tot);
            write_str("\n");
            return 0;
        }
        write_str("RECV status=3 reason=invalid_length\n");
        return 1;
    }
    if (argc == 4 && str_eq(argv[1], "meta")) {
        int64_t len, oid;
        if (!parse_i64(argv[2], &len) || !parse_i64(argv[3], &oid)) {
            write_str("ERROR invalid args\n");
            return 2;
        }
        if (validate_meta(len, oid)) {
            write_str("META_OK\n");
            return 0;
        }
        write_str("META_REJECTED\n");
        return 1;
    }
    write_str("USAGE: --selftest | sum ... | tag ... | receive ... | meta ...\n");
    return 2;
}
