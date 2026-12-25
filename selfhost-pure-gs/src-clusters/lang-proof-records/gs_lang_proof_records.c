/*
 * GS-SRC-CLUSTER4-LANG-PROOF-RECORDS-ZERO-LIBC
 * Unified standalone zero-libc ELF64 subsystem core for Cluster #4
 * (language_proof_records_other: 133 root src .mjs files, 2,825,894 B per 49983bf5).
 *
 * Reuses:
 *   - selfhost-pure-gs/runtime/gs_core_runtime.h
 *   - selfhost-pure-gs/runtime/gs_validate.h
 *   - selfhost-pure-gs/runtime/gs_rt_arena.s
 *   - selfhost-pure-gs/runtime/gs_rt_fs.s (O_NOFOLLOW=0400000)
 *   - selfhost-pure-gs/runtime/gs_rt_crypto.s (FIPS 180-4 SHA-256, ct_eq, base64)
 *   - selfhost-pure-gs/runtime/gs_rt_json.s (strict RFC 8259 + duplicate-key fail-closed)
 *   - selfhost-pure-gs/runtime/gs_rt_path.s (strict i64 parse/format)
 */

#include <stdint.h>
#define GS_CORE_RUNTIME_NO_U128_DIV
#include "gs_core_runtime.h"
#include "gs_validate.h"

#define AT_FDCWD_VAL (-100L)
#define S_IFMT_VAL   0170000U
#define S_IFREG_VAL  0100000U
#define MAX_FILE_BYTES (256U * 1024U)

struct gs_arena_hdr {
    uint8_t *base;
    uint64_t cap;
    uint64_t pos;
};

struct linux_stat_min {
    uint64_t st_dev;
    uint64_t st_ino;
    uint64_t st_nlink;
    uint32_t st_mode;
    uint32_t st_uid;
    uint32_t st_gid;
    uint32_t pad0;
    uint64_t st_rdev;
    int64_t  st_size;
    int64_t  st_blksize;
    int64_t  st_blocks;
    uint64_t st_atime_sec;
    uint64_t st_atime_nsec;
    uint64_t st_mtime_sec;
    uint64_t st_mtime_nsec;
    uint64_t st_ctime_sec;
    uint64_t st_ctime_nsec;
    int64_t  reserved[3];
};

extern int64_t gs_sys_openat_ro_nofollow(int64_t dirfd, const char *path);
extern int64_t gs_sys_read_all(int64_t fd, void *buf, uint64_t count);
extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t count);
extern int64_t gs_sys_close(int64_t fd);
extern int64_t gs_sys_fstat(int64_t fd, void *st);

extern void    gs_sha256(const uint8_t *data, uint64_t len, uint8_t out[32]);
extern int64_t gs_ct_eq(const uint8_t *a, const uint8_t *b, uint64_t len);
extern void    gs_hex_encode(const uint8_t *src, uint64_t len, uint8_t *dst);
extern int64_t gs_hex_decode(const uint8_t *src, uint64_t len, uint8_t *dst);
extern uint64_t gs_b64_encode(const uint8_t *src, uint64_t len, uint8_t *dst);
extern int64_t gs_b64_decode(const uint8_t *src, uint64_t len, uint8_t *dst);

extern int64_t gs_json_validate_strict(const uint8_t *buf, uint64_t len, struct gs_arena_hdr *scratch);
extern int64_t gs_json_emit_kv_str(struct gs_arena_hdr *a, const uint8_t *k, uint64_t klen,
                                   const uint8_t *v, uint64_t vlen);
extern int64_t gs_fmt_i64(int64_t v, uint8_t *out, uint64_t cap);
extern int64_t gs_parse_i64_strict(const uint8_t *s, uint64_t len, int64_t *out);

static uint64_t str_len(const char *s) {
    uint64_t n = 0;
    while (s[n]) n++;
    return n;
}

static int str_eq(const char *a, const char *b) {
    uint64_t i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static void mem_copy_local(uint8_t *dst, const uint8_t *src, uint64_t n) {
    for (uint64_t i = 0; i < n; i++) dst[i] = src[i];
}

static void write_fd(int64_t fd, const void *buf, uint64_t len) {
    if (len > 0) (void)gs_sys_write_all(fd, buf, len);
}

static void out_cstr(const char *s) { write_fd(1, s, str_len(s)); }
static void err_cstr(const char *s) { write_fd(2, s, str_len(s)); }

static uint8_t g_file_buf[MAX_FILE_BYTES + 1];
static uint8_t g_scratch[65536];

static int64_t read_regular_file_nofollow(const char *path, uint8_t *buf, uint64_t cap) {
    int64_t fd = gs_sys_openat_ro_nofollow(AT_FDCWD_VAL, path);
    if (fd < 0) return -1;
    struct linux_stat_min st;
    if (gs_sys_fstat(fd, &st) < 0) {
        (void)gs_sys_close(fd);
        return -2;
    }
    if ((st.st_mode & S_IFMT_VAL) != S_IFREG_VAL) {
        (void)gs_sys_close(fd);
        return -3;
    }
    if (st.st_size < 0 || (uint64_t)st.st_size > cap) {
        (void)gs_sys_close(fd);
        return -4;
    }
    uint64_t want = (uint64_t)st.st_size;
    if (want > 0) {
        int64_t got = gs_sys_read_all(fd, buf, want);
        if (got < 0 || (uint64_t)got != want) {
            (void)gs_sys_close(fd);
            return -5;
        }
    }
    (void)gs_sys_close(fd);
    return (int64_t)want;
}

static int compute_record_id(const char *kind, const char *payload, uint8_t out[32]) {
    uint8_t msg[8192];
    uint64_t kl = str_len(kind);
    uint64_t pl = str_len(payload);
    if (kl + 1 + pl > sizeof(msg)) return -1;
    mem_copy_local(msg, (const uint8_t *)kind, kl);
    msg[kl] = 0;
    mem_copy_local(msg + kl + 1, (const uint8_t *)payload, pl);
    gs_sha256(msg, kl + 1 + pl, out);
    return 0;
}

static int compute_proof_commit(const char *axiom, const char *body, uint8_t out[32]) {
    static const char tag[] = "GS_PROOF_V1";
    uint8_t msg[8192];
    uint64_t tl = sizeof(tag) - 1;
    uint64_t al = str_len(axiom);
    uint64_t bl = str_len(body);
    if (tl + 1 + al + 1 + bl > sizeof(msg)) return -1;
    uint64_t p = 0;
    mem_copy_local(msg + p, (const uint8_t *)tag, tl); p += tl;
    msg[p++] = 0;
    mem_copy_local(msg + p, (const uint8_t *)axiom, al); p += al;
    msg[p++] = 0;
    mem_copy_local(msg + p, (const uint8_t *)body, bl); p += bl;
    gs_sha256(msg, p, out);
    return 0;
}

static int is_ident_start(uint8_t c) {
    return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_' || c == '$';
}
static int is_ident_cont(uint8_t c) {
    return is_ident_start(c) || (c >= '0' && c <= '9');
}
static int is_digit(uint8_t c) { return c >= '0' && c <= '9'; }

static int lex_count_expr(const char *s, int *idents, int *nums, int *strs, int *ops, int *delims) {
    *idents = *nums = *strs = *ops = *delims = 0;
    uint64_t i = 0;
    uint64_t n = str_len(s);
    while (i < n) {
        uint8_t c = (uint8_t)s[i];
        if (c == ' ' || c == '\t' || c == '\n' || c == '\r') { i++; continue; }
        if (c < 0x20 || c == 0x7f) return -1;
        if (is_ident_start(c)) {
            (*idents)++;
            i++;
            while (i < n && is_ident_cont((uint8_t)s[i])) i++;
        } else if (is_digit(c)) {
            (*nums)++;
            i++;
            while (i < n && (is_digit((uint8_t)s[i]) || s[i] == '.')) i++;
        } else if (c == '"' || c == '\'') {
            uint8_t q = c;
            i++;
            int closed = 0;
            while (i < n) {
                if ((uint8_t)s[i] == '\\' && i + 1 < n) { i += 2; continue; }
                if ((uint8_t)s[i] == q) { i++; closed = 1; break; }
                i++;
            }
            if (!closed) return -2;
            (*strs)++;
        } else if (c == '(' || c == ')' || c == '[' || c == ']' || c == '{' || c == '}' || c == ',' || c == ';' || c == ':') {
            (*delims)++;
            i++;
        } else if (c == '+' || c == '-' || c == '*' || c == '/' || c == '%' || c == '=' ||
                   c == '!' || c == '<' || c == '>' || c == '&' || c == '|' || c == '^' || c == '~' || c == '?') {
            (*ops)++;
            i++;
            if (i < n && (s[i] == '=' || s[i] == c)) i++;
        } else {
            return -3;
        }
    }
    return 0;
}

static void write_i64(int64_t v) {
    uint8_t buf[32];
    int64_t n = gs_fmt_i64(v, buf, sizeof(buf));
    if (n > 0) write_fd(1, buf, (uint64_t)n);
}

static int run_selftest(void) {
    int passed = 0;
    const int total = 8;
    struct gs_arena_hdr sc = { g_scratch, sizeof(g_scratch), 0 };

    /* 1. strict JSON accepts valid object */
    const char *ok_json = "{\"k\":1,\"v\":\"hello\"}";
    sc.pos = 0;
    if (gs_json_validate_strict((const uint8_t *)ok_json, str_len(ok_json), &sc) == 0) passed++;
    /* 2. strict JSON rejects duplicate key (-2) */
    const char *dup_json = "{\"a\":1,\"a\":2}";
    sc.pos = 0;
    if (gs_json_validate_strict((const uint8_t *)dup_json, str_len(dup_json), &sc) == -2) passed++;
    /* 3. strict JSON rejects trailing garbage (-5) */
    const char *tr_json = "{}x";
    sc.pos = 0;
    if (gs_json_validate_strict((const uint8_t *)tr_json, str_len(tr_json), &sc) == -5) passed++;
    /* 4. strict i64 parse + reject -0 */
    int64_t iv = 0;
    if (gs_parse_i64_strict((const uint8_t *)"-42", 3, &iv) == 0 && iv == -42 &&
        gs_parse_i64_strict((const uint8_t *)"-0", 2, &iv) != 0) passed++;
    /* 5. record-id deterministic & kind-domain-separated */
    uint8_t r1[32], r2[32];
    if (compute_record_id("row", "abc", r1) == 0 && compute_record_id("col", "abc", r2) == 0 &&
        gs_ct_eq(r1, r2, 32) == 0) passed++;
    /* 6. proof-commit & verify */
    uint8_t p1[32], p2[32];
    if (compute_proof_commit("ax1", "x==x", p1) == 0 &&
        compute_proof_commit("ax1", "x==x", p2) == 0 &&
        gs_ct_eq(p1, p2, 32) == 1) passed++;
    /* 7. lexer counts & unclosed string fail-closed */
    int id=0, nu=0, st=0, op=0, dl=0;
    if (lex_count_expr("fn(x, 42) + \"ok\"", &id, &nu, &st, &op, &dl) == 0 &&
        id == 2 && nu == 1 && st == 1 && op == 1 && dl == 3 &&
        lex_count_expr("\"unclosed", &id, &nu, &st, &op, &dl) == -2) passed++;
    /* 8. RFC 4648 base64 roundtrip */
    uint8_t enc[64], dec[64];
    uint64_t el = gs_b64_encode((const uint8_t *)"proof", 5, enc);
    int64_t dl2 = gs_b64_decode(enc, el, dec);
    if (dl2 == 5 && gs_ct_eq(dec, (const uint8_t *)"proof", 5) == 1) passed++;

    if (passed == total) {
        out_cstr("GS_LANG_PROOF_RECORDS_SELFTEST=PASS checks=8/8\n");
        return 0;
    }
    err_cstr("GS_LANG_PROOF_RECORDS_SELFTEST=FAIL\n");
    return 1;
}

int64_t gs_main(int64_t argc, char **argv) {
    if (argc < 2) {
        err_cstr("E_USAGE\n");
        return 1;
    }
    const char *cmd = argv[1];

    if (str_eq(cmd, "selftest")) {
        return run_selftest();
    }
    if (str_eq(cmd, "json-validate") && argc == 3) {
        struct gs_arena_hdr sc = { g_scratch, sizeof(g_scratch), 0 };
        int64_t rc = gs_json_validate_strict((const uint8_t *)argv[2], str_len(argv[2]), &sc);
        if (rc == 0) {
            out_cstr("JSON_VALID\n");
            return 0;
        }
        err_cstr("E_JSON_INVALID code=");
        uint8_t cb[32];
        int64_t cn = gs_fmt_i64(rc, cb, sizeof(cb));
        if (cn > 0) write_fd(2, cb, (uint64_t)cn);
        err_cstr("\n");
        return 2;
    }
    if (str_eq(cmd, "json-validate-file") && argc == 3) {
        int64_t n = read_regular_file_nofollow(argv[2], g_file_buf, MAX_FILE_BYTES);
        if (n < 0) { err_cstr("E_FILE_READ\n"); return 2; }
        struct gs_arena_hdr sc = { g_scratch, sizeof(g_scratch), 0 };
        int64_t rc = gs_json_validate_strict(g_file_buf, (uint64_t)n, &sc);
        if (rc == 0) {
            out_cstr("JSON_VALID\n");
            return 0;
        }
        err_cstr("E_JSON_INVALID\n");
        return 2;
    }
    if (str_eq(cmd, "json-emit-kv") && argc == 4) {
        uint8_t obuf[4096];
        struct gs_arena_hdr oa = { obuf, sizeof(obuf), 0 };
        if (oa.pos < oa.cap) oa.base[oa.pos++] = '{';
        if (gs_json_emit_kv_str(&oa, (const uint8_t *)argv[2], str_len(argv[2]),
                                (const uint8_t *)argv[3], str_len(argv[3])) != 0) {
            err_cstr("E_JSON_EMIT\n");
            return 2;
        }
        if (oa.pos + 2 > oa.cap) { err_cstr("E_JSON_EMIT\n"); return 2; }
        oa.base[oa.pos++] = '}';
        oa.base[oa.pos++] = '\n';
        write_fd(1, oa.base, oa.pos);
        return 0;
    }
    if (str_eq(cmd, "i64-parse") && argc == 3) {
        int64_t v = 0;
        if (gs_parse_i64_strict((const uint8_t *)argv[2], str_len(argv[2]), &v) != 0) {
            err_cstr("E_I64_INVALID\n");
            return 2;
        }
        write_i64(v);
        out_cstr("\n");
        return 0;
    }
    if (str_eq(cmd, "record-id") && argc == 4) {
        uint8_t d[32], hx[64];
        if (compute_record_id(argv[2], argv[3], d) != 0) {
            err_cstr("E_RECORD_LEN\n");
            return 2;
        }
        gs_hex_encode(d, 32, hx);
        write_fd(1, hx, 64);
        out_cstr("\n");
        return 0;
    }
    if (str_eq(cmd, "proof-commit") && argc == 4) {
        uint8_t d[32], hx[64];
        if (compute_proof_commit(argv[2], argv[3], d) != 0) {
            err_cstr("E_PROOF_LEN\n");
            return 2;
        }
        gs_hex_encode(d, 32, hx);
        write_fd(1, hx, 64);
        out_cstr("\n");
        return 0;
    }
    if (str_eq(cmd, "proof-verify") && argc == 5) {
        if (str_len(argv[4]) != 64) { err_cstr("E_PROOF_HEX\n"); return 2; }
        uint8_t expected[32], actual[32];
        if (gs_hex_decode((const uint8_t *)argv[4], 64, expected) != 32) {
            err_cstr("E_PROOF_HEX\n");
            return 2;
        }
        if (compute_proof_commit(argv[2], argv[3], actual) != 0) {
            err_cstr("E_PROOF_LEN\n");
            return 2;
        }
        if (gs_ct_eq(actual, expected, 32) == 1) {
            out_cstr("PROOF_OK\n");
            return 0;
        }
        err_cstr("E_PROOF_MISMATCH\n");
        return 3;
    }
    if (str_eq(cmd, "lex-count") && argc == 3) {
        int id=0, nu=0, st=0, op=0, dl=0;
        int rc = lex_count_expr(argv[2], &id, &nu, &st, &op, &dl);
        if (rc != 0) {
            err_cstr("E_LEX\n");
            return 2;
        }
        out_cstr("ident="); write_i64(id);
        out_cstr(" num="); write_i64(nu);
        out_cstr(" str="); write_i64(st);
        out_cstr(" op="); write_i64(op);
        out_cstr(" delim="); write_i64(dl);
        out_cstr("\n");
        return 0;
    }
    if (str_eq(cmd, "ct-eq") && argc == 4) {
        uint64_t la = str_len(argv[2]);
        uint64_t lb = str_len(argv[3]);
        if (la == lb && gs_ct_eq((const uint8_t *)argv[2], (const uint8_t *)argv[3], la) == 1) {
            out_cstr("EQ\n");
            return 0;
        }
        err_cstr("NEQ\n");
        return 2;
    }
    if (str_eq(cmd, "b64-enc") && argc == 3) {
        uint64_t l = str_len(argv[2]);
        if (l > 2048) { err_cstr("E_B64_LEN\n"); return 2; }
        uint8_t out[4096];
        uint64_t n = gs_b64_encode((const uint8_t *)argv[2], l, out);
        write_fd(1, out, n);
        out_cstr("\n");
        return 0;
    }
    if (str_eq(cmd, "b64-dec") && argc == 3) {
        uint64_t l = str_len(argv[2]);
        if (l > 4096) { err_cstr("E_B64_LEN\n"); return 2; }
        uint8_t out[4096];
        int64_t n = gs_b64_decode((const uint8_t *)argv[2], l, out);
        if (n < 0) { err_cstr("E_B64_DEC\n"); return 2; }
        write_fd(1, out, (uint64_t)n);
        out_cstr("\n");
        return 0;
    }

    err_cstr("E_UNKNOWN_CMD\n");
    return 1;
}
