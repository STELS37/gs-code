#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Standalone zero-libc invariant verifier for Batch 21:
 *  1. examples/native-postgres.gs (SELECT $1::int4 + $2::int4 frame builder + bounds)
 *  2. examples/native-scram.gs (tls-server-end-point packed literal + phase 5 auth check)
 *  3. examples/native-compression.gs (gzip/zlib mode dispatch + arena word invariants)
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = selftest failure
 *   168 = postgres validation / frame error (subcode 3 or 4 reported in JSON)
 *   169 = scram binding / auth rejected
 *   170 = compression mode / arena rejected
 */

#define PG_INT32_MIN (-2147483648LL)
#define PG_INT32_MAX (2147483647LL)

static const uint8_t PG_SQL[26] = {
    83, 69, 76, 69, 67, 84, 32, 36, 49, 58, 58, 105, 110,
    116, 52, 32, 43, 32, 36, 50, 58, 58, 105, 110, 116, 52
};

static const uint32_t SCRAM_BINDING_WORDS[5] = {
    762539124u, 1987208563u, 1697477221u, 1882023022u, 1953393007u
};

static void write_cstr(int64_t fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) (void)gs_sys_write_all(fd, s, n);
}

static int cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    uint64_t i = 0;
    if (s[0] == '-') { neg = 1; i = 1; }
    else if (s[0] == '+') { i = 1; }
    if (!s[i]) return 0;
    uint64_t acc = 0;
    uint64_t limit = neg ? ((uint64_t)1 << 63) : (((uint64_t)1 << 63) - 1u);
    for (; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (acc > (limit - d) / 10u) return 0;
        acc = acc * 10u + d;
    }
    *out = neg ? ((acc == ((uint64_t)1 << 63)) ? (int64_t)acc : -(int64_t)acc) : (int64_t)acc;
    return 1;
}

static void write_u64(int64_t fd, uint64_t u) {
    char tmp[32], out[32];
    uint64_t k = 0, o = 0;
    if (u == 0) { out[o++] = '0'; (void)gs_sys_write_all(fd, out, o); return; }
    while (u > 0) { tmp[k++] = (char)('0' + (int)(u % 10u)); u /= 10u; }
    while (k > 0) out[o++] = tmp[--k];
    (void)gs_sys_write_all(fd, out, o);
}

static void emit_be16(uint8_t *buf, uint64_t *pos, uint16_t v) {
    buf[(*pos)++] = (uint8_t)((v >> 8) & 0xffu);
    buf[(*pos)++] = (uint8_t)(v & 0xffu);
}

static void emit_be32(uint8_t *buf, uint64_t *pos, uint32_t v) {
    buf[(*pos)++] = (uint8_t)((v >> 24) & 0xffu);
    buf[(*pos)++] = (uint8_t)((v >> 16) & 0xffu);
    buf[(*pos)++] = (uint8_t)((v >> 8) & 0xffu);
    buf[(*pos)++] = (uint8_t)(v & 0xffu);
}

static void write_hex_bytes(int64_t fd, const uint8_t *buf, uint64_t n) {
    static const char HEX[] = "0123456789abcdef";
    char out[128];
    uint64_t k = 0;
    for (uint64_t i = 0; i < n; i++) {
        out[k++] = HEX[(buf[i] >> 4) & 0x0fu];
        out[k++] = HEX[buf[i] & 0x0fu];
        if (k == sizeof(out)) {
            (void)gs_sys_write_all(fd, out, k);
            k = 0;
        }
    }
    if (k > 0) (void)gs_sys_write_all(fd, out, k);
}

/* 1. native-postgres.gs */
static int pg_build_frame(int64_t cap, int64_t phase, int64_t a, int64_t b,
                          uint8_t *out, uint64_t *out_len, int64_t *err_code) {
    if (cap < 32) { *err_code = 3; return 168; }
    if (phase < 0 || phase > 3 || a < PG_INT32_MIN || a > PG_INT32_MAX ||
        b < PG_INT32_MIN || b > PG_INT32_MAX) {
        *err_code = 4;
        return 168;
    }
    uint64_t p = 0;
    if (phase == 0) {
        out[p++] = 80; /* 'P' Parse */
        emit_be32(out, &p, 42u);
        out[p++] = 0;
        for (uint64_t i = 0; i < 26u; i++) out[p++] = PG_SQL[i];
        out[p++] = 0;
        emit_be16(out, &p, 2u);
        emit_be32(out, &p, 23u);
        emit_be32(out, &p, 23u);
    } else if (phase == 1) {
        out[p++] = 66; /* 'B' Bind */
        emit_be32(out, &p, 32u);
        out[p++] = 0;
        out[p++] = 0;
        emit_be16(out, &p, 1u);
        emit_be16(out, &p, 1u);
        emit_be16(out, &p, 2u);
        emit_be32(out, &p, 4u);
        emit_be32(out, &p, (uint32_t)a);
        emit_be32(out, &p, 4u);
        emit_be32(out, &p, (uint32_t)b);
        emit_be16(out, &p, 1u);
        emit_be16(out, &p, 1u);
    } else if (phase == 2) {
        out[p++] = 69; /* 'E' Execute */
        emit_be32(out, &p, 9u);
        out[p++] = 0;
        emit_be32(out, &p, 0u);
    } else {
        out[p++] = 83; /* 'S' Sync */
        emit_be32(out, &p, 4u);
    }
    *out_len = p;
    *err_code = 0;
    return 0;
}

/* 2. native-scram.gs */
static int scram_decode_binding(uint8_t out[20]) {
    for (int i = 0; i < 5; i++) {
        uint32_t w = SCRAM_BINDING_WORDS[i];
        out[i * 4 + 0] = (uint8_t)(w & 0xffu);
        out[i * 4 + 1] = (uint8_t)((w >> 8) & 0xffu);
        out[i * 4 + 2] = (uint8_t)((w >> 16) & 0xffu);
        out[i * 4 + 3] = (uint8_t)((w >> 24) & 0xffu);
    }
    return gs_mem_eq(out, "tls-server-end-point", 20u) ? 0 : 169;
}

static int scram_authenticated(int64_t s0, int64_t s3) {
    return (s0 == 1 && s3 == 5) ? 1 : 0;
}

/* 3. native-compression.gs */
static int comp_mode_check(const char *op, int64_t *out_mode, int64_t *out_kind) {
    /* kind: 1=deflate, 2=inflate, 3=store */
    if (cstr_eq(op, "gzip_compress")) { *out_mode = 2; *out_kind = 1; return 0; }
    if (cstr_eq(op, "gzip_expand")) { *out_mode = 2; *out_kind = 2; return 0; }
    if (cstr_eq(op, "zlib_uncompressed")) { *out_mode = 1; *out_kind = 3; return 0; }
    return 170;
}

static int comp_arena_valid(int64_t words, int64_t base, int64_t len) {
    if (words < 2048 || base < 3 || len < 0) return 0;
    if (base > words || len > words - base) return 0;
    return 1;
}

static int run_selftest(void) {
    uint8_t buf[64], bind[20];
    uint64_t n = 0;
    int64_t ec = 0, mode = 0, kind = 0;

    if (pg_build_frame(64, 0, 0, 0, buf, &n, &ec) != 0 || n != 43u || buf[0] != 80) return 30;
    if (pg_build_frame(64, 1, 7, -3, buf, &n, &ec) != 0 || n != 33u || buf[0] != 66) return 30;
    if (pg_build_frame(64, 2, 0, 0, buf, &n, &ec) != 0 || n != 10u || buf[0] != 69) return 30;
    if (pg_build_frame(64, 3, 0, 0, buf, &n, &ec) != 0 || n != 5u || buf[0] != 83) return 30;
    if (pg_build_frame(31, 0, 0, 0, buf, &n, &ec) != 168 || ec != 3) return 30;
    if (pg_build_frame(64, 4, 0, 0, buf, &n, &ec) != 168 || ec != 4) return 30;
    if (pg_build_frame(64, 1, PG_INT32_MAX + 1LL, 0, buf, &n, &ec) != 168 || ec != 4) return 30;
    if (pg_build_frame(64, 1, 0, PG_INT32_MIN - 1LL, buf, &n, &ec) != 168 || ec != 4) return 30;
    if (scram_decode_binding(bind) != 0) return 30;
    if (!scram_authenticated(1, 5) || scram_authenticated(1, 4) || scram_authenticated(0, 5)) return 30;
    if (comp_mode_check("gzip_compress", &mode, &kind) != 0 || mode != 2 || kind != 1) return 30;
    if (comp_mode_check("gzip_expand", &mode, &kind) != 0 || mode != 2 || kind != 2) return 30;
    if (comp_mode_check("zlib_uncompressed", &mode, &kind) != 0 || mode != 1 || kind != 3) return 30;
    if (!comp_arena_valid(2048, 3, 100) || comp_arena_valid(2047, 3, 100) || comp_arena_valid(2048, 2, 10)) return 30;

    write_cstr(1, "SELFTEST_OK cases=14\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    const char *cmd = argv[1];

    if (cstr_eq(cmd, "--selftest") && argc == 2) return run_selftest();

    if (cstr_eq(cmd, "--pg-frame") && argc == 6) {
        int64_t cap = 0, phase = 0, a = 0, b = 0, ec = 0;
        if (!parse_i64(argv[2], &cap) || !parse_i64(argv[3], &phase) ||
            !parse_i64(argv[4], &a) || !parse_i64(argv[5], &b)) return 2;
        uint8_t buf[64];
        uint64_t n = 0;
        int rc = pg_build_frame(cap, phase, a, b, buf, &n, &ec);
        if (rc != 0) {
            write_cstr(1, "{\"ok\":0,\"err\":");
            write_u64(1, (uint64_t)ec);
            write_cstr(1, "}\n");
            return rc;
        }
        write_cstr(1, "{\"len\":");
        write_u64(1, n);
        write_cstr(1, ",\"hex\":\"");
        write_hex_bytes(1, buf, n);
        write_cstr(1, "\"}\n");
        return 0;
    }

    if (cstr_eq(cmd, "--scram-binding") && argc == 3) {
        int64_t blen = 0;
        if (!parse_i64(argv[2], &blen) || blen < 0) return 2;
        uint8_t bind[20];
        if (scram_decode_binding(bind) != 0) return 169;
        if (blen == 0) {
            write_cstr(1, "{\"len\":0,\"name\":\"\"}\n");
        } else {
            write_cstr(1, "{\"len\":20,\"name\":\"");
            (void)gs_sys_write_all(1, bind, 20u);
            write_cstr(1, "\"}\n");
        }
        return 0;
    }

    if (cstr_eq(cmd, "--scram-auth") && argc == 4) {
        int64_t s0 = 0, s3 = 0;
        if (!parse_i64(argv[2], &s0) || !parse_i64(argv[3], &s3)) return 2;
        if (scram_authenticated(s0, s3)) {
            write_cstr(1, "1\n");
            return 0;
        }
        write_cstr(1, "0\n");
        return 169;
    }

    if (cstr_eq(cmd, "--comp-mode") && argc == 3) {
        int64_t mode = 0, kind = 0;
        if (comp_mode_check(argv[2], &mode, &kind) != 0) return 170;
        write_cstr(1, "{\"mode\":");
        write_u64(1, (uint64_t)mode);
        write_cstr(1, ",\"kind\":");
        write_u64(1, (uint64_t)kind);
        write_cstr(1, "}\n");
        return 0;
    }

    if (cstr_eq(cmd, "--comp-arena") && argc == 5) {
        int64_t words = 0, base = 0, len = 0;
        if (!parse_i64(argv[2], &words) || !parse_i64(argv[3], &base) || !parse_i64(argv[4], &len)) return 2;
        if (comp_arena_valid(words, base, len)) {
            write_cstr(1, "1\n");
            return 0;
        }
        write_cstr(1, "0\n");
        return 170;
    }

    return 2;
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
    "  mov $231, %eax\n"
    "  syscall\n"
);
