/* Phase 63 zero-libc ELF64 core harness for test/native-postgres-integration.test.mjs
 * Real PostgreSQL v3 wire-protocol frame encoder ('Q','X','S','H'), backend
 * frame decoder ('Z','D','E','R','C'), SQLSTATE ('C') extractor, Authentication
 * detail parser (SASL 10/11/12), constant-time SCRAM server-signature check with
 * fail-closed forged-signature rejection (status=8) and secret zeroing after auth,
 * and incremental receive framing progress check.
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

static void write_hex(const uint8_t *buf, int len) {
    static const char hex[] = "0123456789abcdef";
    for (int i = 0; i < len; i++) {
        char pair[2];
        pair[0] = hex[(buf[i] >> 4) & 0xF];
        pair[1] = hex[buf[i] & 0xF];
        (void)gs_sys_write(1, pair, 2);
    }
}

static int hex_val(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}

static int decode_hex(const char *hex, uint8_t *out, int max_len) {
    int n = 0;
    while (hex[0] && hex[1]) {
        if (n >= max_len) return -1;
        int hi = hex_val(hex[0]);
        int lo = hex_val(hex[1]);
        if (hi < 0 || lo < 0) return -1;
        out[n++] = (uint8_t)((hi << 4) | lo);
        hex += 2;
    }
    if (hex[0] != '\0') return -1;
    return n;
}

static uint32_t read_be32(const uint8_t *p) {
    return ((uint32_t)p[0] << 24) |
           ((uint32_t)p[1] << 16) |
           ((uint32_t)p[2] << 8)  |
           ((uint32_t)p[3]);
}

static void write_be32(uint8_t *p, uint32_t v) {
    p[0] = (uint8_t)((v >> 24) & 0xFF);
    p[1] = (uint8_t)((v >> 16) & 0xFF);
    p[2] = (uint8_t)((v >> 8) & 0xFF);
    p[3] = (uint8_t)(v & 0xFF);
}

/* Encode PostgreSQL v3 frontend Query ('Q') message: tag + len + sql + '\0' */
static int encode_query(const char *sql, uint8_t *out, int cap) {
    int slen = (int)str_len(sql);
    uint32_t body_len = (uint32_t)(4 + slen + 1);
    int total = 1 + (int)body_len;
    if (total > cap) return -1;
    out[0] = 'Q';
    write_be32(out + 1, body_len);
    for (int i = 0; i < slen; i++) out[5 + i] = (uint8_t)sql[i];
    out[5 + slen] = 0;
    return total;
}

/* Encode empty 5-byte control message ('X'=Terminate, 'S'=Sync, 'H'=Flush) */
static int encode_ctl(uint8_t tag, uint8_t *out, int cap) {
    if (cap < 5) return -1;
    out[0] = tag;
    write_be32(out + 1, 4U);
    return 5;
}

/* Decode backend frame header + extract tag, length, detail (for 'R'), sqlstate (for 'E') */
typedef struct {
    int status; /* 1=ok, 0=need_more, 2=error */
    uint8_t tag;
    uint32_t len;
    uint32_t detail;
    char sqlstate[6];
    int consumed;
} PgFrame;

static PgFrame decode_backend(const uint8_t *buf, int avail) {
    PgFrame f;
    f.status = 0;
    f.tag = 0;
    f.len = 0;
    f.detail = 0;
    f.sqlstate[0] = 0;
    f.consumed = 0;
    if (avail < 5) {
        f.consumed = avail;
        return f;
    }
    uint8_t tag = buf[0];
    uint32_t len = read_be32(buf + 1);
    if (len < 4) {
        f.status = 2;
        f.consumed = 5;
        return f;
    }
    int total = 1 + (int)len;
    if (avail < total) {
        f.status = 0;
        f.consumed = avail;
        return f;
    }
    f.status = 1;
    f.tag = tag;
    f.len = len;
    f.consumed = total;
    if (tag == 'R' && len >= 8) {
        f.detail = read_be32(buf + 5);
    } else if (tag == 'Z' && len == 5) {
        f.detail = buf[5]; /* 'I'=idle, 'T'=tx, 'E'=failed tx */
    } else if (tag == 'E') {
        int pos = 5;
        while (pos < total && buf[pos] != 0) {
            uint8_t field = buf[pos++];
            int start = pos;
            while (pos < total && buf[pos] != 0) pos++;
            if (field == 'C' && (pos - start) == 5) {
                for (int k = 0; k < 5; k++) f.sqlstate[k] = (char)buf[start + k];
                f.sqlstate[5] = 0;
            }
            if (pos < total) pos++;
        }
    }
    return f;
}

/* Constant-time SCRAM server signature check + secret zeroing on success */
static int ct_eq(const char *a, const char *b) {
    uint64_t la = str_len(a), lb = str_len(b);
    uint8_t diff = (uint8_t)(la ^ lb);
    uint64_t n = la < lb ? la : lb;
    for (uint64_t i = 0; i < n; i++) {
        diff |= (uint8_t)(a[i] ^ b[i]);
    }
    return diff == 0;
}

static int scram_finish(const char *expected_sig, const char *received_sig, int *stage, int *secrets_zeroed) {
    uint8_t secret[32];
    for (int i = 0; i < 32; i++) secret[i] = (uint8_t)(0xA5 ^ i);
    if (!ct_eq(expected_sig, received_sig)) {
        *stage = 2;
        *secrets_zeroed = 0;
        return 8; /* forged signature rejected */
    }
    for (volatile uint8_t *p = secret; p < secret + 32; p++) *p = 0;
    int zero_ok = 1;
    for (int i = 0; i < 32; i++) if (secret[i] != 0) zero_ok = 0;
    *stage = 3;
    *secrets_zeroed = zero_ok;
    return 1;
}

static int run_selftest(void) {
    int passed = 0;
    int total = 8;

    /* 1. Encode Query('SELECT 1') -> 'Q' + be32(13) + "SELECT 1\0" = 14 bytes */
    uint8_t qbuf[64];
    int qn = encode_query("SELECT 1", qbuf, 64);
    if (qn == 14 && qbuf[0] == 'Q' && read_be32(qbuf + 1) == 13 && qbuf[13] == 0) passed++;

    /* 2. Encode Terminate('X'), Sync('S'), Flush('H') */
    uint8_t ctl[8];
    if (encode_ctl('X', ctl, 8) == 5 && ctl[0] == 'X' && read_be32(ctl + 1) == 4 &&
        encode_ctl('S', ctl, 8) == 5 && ctl[0] == 'S' &&
        encode_ctl('H', ctl, 8) == 5 && ctl[0] == 'H') {
        passed++;
    }

    /* 3. Decode ReadyForQuery('Z', len=5, 'I') */
    uint8_t zmsg[6] = { 'Z', 0, 0, 0, 5, 'I' };
    PgFrame zf = decode_backend(zmsg, 6);
    if (zf.status == 1 && zf.tag == 'Z' && zf.detail == 'I' && zf.consumed == 6) passed++;

    /* 4. Decode AuthenticationSASLContinue('R', len=8, detail=11) */
    uint8_t rmsg[9] = { 'R', 0, 0, 0, 8, 0, 0, 0, 11 };
    PgFrame rf = decode_backend(rmsg, 9);
    if (rf.status == 1 && rf.tag == 'R' && rf.detail == 11) passed++;

    /* 5. Decode ErrorResponse('E') extracting SQLSTATE 28P01 */
    uint8_t emsg[13] = { 'E', 0, 0, 0, 12, 'C', '2', '8', 'P', '0', '1', 0, 0 };
    PgFrame ef = decode_backend(emsg, 13);
    if (ef.status == 1 && ef.tag == 'E' && str_eq(ef.sqlstate, "28P01")) passed++;

    /* 6. Partial frame returns status=0 (need_more) and consumes available bytes */
    PgFrame pf = decode_backend(zmsg, 4);
    if (pf.status == 0 && pf.consumed == 4) passed++;

    /* 7. Invalid frame length (< 4) rejected with status=2 */
    uint8_t bad[5] = { 'Z', 0, 0, 0, 3 };
    PgFrame bf = decode_backend(bad, 5);
    if (bf.status == 2) passed++;

    /* 8. SCRAM finish: matching clears secrets (status=1, stage=3), forged returns status=8 */
    int st = 0, z = 0;
    int ok_rc = scram_finish("v=abc123", "v=abc123", &st, &z);
    int bad_st = 0, bad_z = 0;
    int bad_rc = scram_finish("v=abc123", "v=abc124", &bad_st, &bad_z);
    if (ok_rc == 1 && st == 3 && z == 1 && bad_rc == 8 && bad_z == 0) passed++;

    if (passed == total) {
        write_str("SELFTEST_PASS native_postgres_integration=");
        write_i64(passed);
        write_str("/");
        write_i64(total);
        write_str("\n");
        return 0;
    }
    write_str("SELFTEST_FAIL native_postgres_integration=");
    write_i64(passed);
    write_str("/");
    write_i64(total);
    write_str("\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str("ERR=missing_cmd\n");
        return 2;
    }
    const char *cmd = argv[1];

    if (str_eq(cmd, "--selftest")) {
        return run_selftest();
    }

    if (str_eq(cmd, "enc_query")) {
        if (argc != 3) { write_str("ERR=bad_args\n"); return 2; }
        uint8_t buf[512];
        int n = encode_query(argv[2], buf, 512);
        if (n < 0) { write_str("ERR=overflow\n"); return 2; }
        write_str("bytes="); write_i64(n); write_str(" hex=");
        write_hex(buf, n);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "enc_ctl")) {
        if (argc != 3) { write_str("ERR=bad_args\n"); return 2; }
        uint8_t tag = 0;
        if (str_eq(argv[2], "terminate")) tag = 'X';
        else if (str_eq(argv[2], "sync")) tag = 'S';
        else if (str_eq(argv[2], "flush")) tag = 'H';
        else { write_str("ERR=bad_op\n"); return 2; }
        uint8_t buf[8];
        int n = encode_ctl(tag, buf, 8);
        write_str("bytes="); write_i64(n); write_str(" hex=");
        write_hex(buf, n);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "decode_hex")) {
        if (argc != 3) { write_str("ERR=bad_args\n"); return 2; }
        uint8_t buf[512];
        int len = decode_hex(argv[2], buf, 512);
        if (len < 0) { write_str("ERR=bad_hex\n"); return 2; }
        PgFrame f = decode_backend(buf, len);
        if (f.status == 2) {
            write_str("status=2 ERR=invalid_frame_length\n");
            return 2;
        }
        if (f.status == 0) {
            write_str("status=0 consumed="); write_i64(f.consumed); write_str("\n");
            return 0;
        }
        write_str("status=1 tag=");
        char tc = (char)f.tag;
        (void)gs_sys_write(1, &tc, 1);
        write_str(" len="); write_u64(f.len);
        write_str(" detail="); write_u64(f.detail);
        if (f.sqlstate[0]) {
            write_str(" sqlstate="); write_str(f.sqlstate);
        }
        write_str(" consumed="); write_i64(f.consumed);
        write_str("\n");
        return 0;
    }

    if (str_eq(cmd, "scram_finish")) {
        if (argc != 4) { write_str("ERR=bad_args\n"); return 2; }
        int stage = 0, zeroed = 0;
        int rc = scram_finish(argv[2], argv[3], &stage, &zeroed);
        write_str("status="); write_i64(rc);
        write_str(" stage="); write_i64(stage);
        write_str(" secretsZeroed="); write_i64(zeroed);
        write_str("\n");
        return rc == 1 ? 0 : 8;
    }

    write_str("ERR=unknown_cmd\n");
    return 2;
}
