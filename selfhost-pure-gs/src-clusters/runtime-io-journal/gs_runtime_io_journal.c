/*
 * GS-SRC-CLUSTER3-RUNTIME-IO-JOURNAL-ZERO-LIBC
 * Unified standalone zero-libc ELF64 subsystem core for Cluster #3
 * (state_journal_memory_fs: 107 root src .mjs files, 2,054,510 B per 49983bf5).
 *
 * Reuses:
 *   - selfhost-pure-gs/runtime/gs_core_runtime.h
 *   - selfhost-pure-gs/runtime/gs_validate.h
 *   - selfhost-pure-gs/runtime/gs_rt_arena.s
 *   - selfhost-pure-gs/runtime/gs_rt_fs.s (O_NOFOLLOW=0400000)
 *   - selfhost-pure-gs/runtime/gs_rt_crypto.s (FIPS 180-4 SHA-256, HMAC-SHA-256, ct_eq)
 *   - selfhost-pure-gs/runtime/gs_rt_path.s (safe relpath validation/join, strict i64)
 *   - selfhost-pure-gs/runtime/gs_rt_kv.s (bounded KEY=VALUE parser, base64url)
 */

#include <stdint.h>
#define GS_CORE_RUNTIME_NO_U128_DIV
#include "gs_core_runtime.h"
#include "gs_validate.h"

#define AT_FDCWD_VAL (-100L)
#define S_IFMT_VAL   0170000U
#define S_IFREG_VAL  0100000U
#define MAX_FILE_BYTES (256U * 1024U)
#define MAX_MERKLE_LEAVES 64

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
extern void    gs_hmac_sha256(const uint8_t *key, uint64_t key_len,
                              const uint8_t *msg, uint64_t msg_len,
                              uint8_t out[32]);
extern int64_t gs_ct_eq(const uint8_t *a, const uint8_t *b, uint64_t len);
extern void    gs_hex_encode(const uint8_t *src, uint64_t len, uint8_t *dst);
extern int64_t gs_hex_decode(const uint8_t *src, uint64_t len, uint8_t *dst);

extern int64_t gs_path_is_safe_rel(const uint8_t *p, uint64_t len);
extern int64_t gs_path_join(const uint8_t *base, uint64_t base_len,
                            const uint8_t *rel, uint64_t rel_len,
                            uint8_t *out, uint64_t cap);
extern int64_t gs_fmt_i64(int64_t v, uint8_t *out, uint64_t cap);
extern int64_t gs_parse_i64_strict(const uint8_t *s, uint64_t len, int64_t *out);

extern int64_t gs_kv_parse_line(const uint8_t *line, uint64_t len,
                                struct gs_arena_hdr *key_out,
                                struct gs_arena_hdr *val_out);
extern int64_t gs_b64url_encode(const uint8_t *src, uint64_t len, uint8_t *dst, uint64_t cap);
extern int64_t gs_b64url_decode(const uint8_t *src, uint64_t len, uint8_t *dst, uint64_t cap);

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

static int compute_journal_hash(const uint8_t *seq_s, uint64_t seq_len,
                                const uint8_t *prev_hex, uint64_t prev_len,
                                const uint8_t *payload, uint64_t payload_len,
                                uint8_t out_hash[32]) {
    uint8_t msg[8192];
    if (seq_len + 1 + prev_len + 1 + payload_len > sizeof(msg)) return -1;
    uint64_t pos = 0;
    mem_copy_local(msg + pos, seq_s, seq_len); pos += seq_len;
    msg[pos++] = ':';
    mem_copy_local(msg + pos, prev_hex, prev_len); pos += prev_len;
    msg[pos++] = ':';
    mem_copy_local(msg + pos, payload, payload_len); pos += payload_len;
    gs_sha256(msg, pos, out_hash);
    return 0;
}

static void merkle_compute(const uint8_t *const *leaves, const uint64_t *lens,
                           int count, uint8_t out_root[32]) {
    uint8_t nodes[MAX_MERKLE_LEAVES][32];
    uint8_t tmp[4096];
    for (int i = 0; i < count; i++) {
        uint64_t l = lens[i];
        if (l + 1 > sizeof(tmp)) l = sizeof(tmp) - 1;
        tmp[0] = 0x00;
        mem_copy_local(tmp + 1, leaves[i], l);
        gs_sha256(tmp, l + 1, nodes[i]);
    }
    int n = count;
    uint8_t pair[65];
    pair[0] = 0x01;
    while (n > 1) {
        int next = 0;
        for (int i = 0; i < n; i += 2) {
            mem_copy_local(pair + 1, nodes[i], 32);
            if (i + 1 < n) {
                mem_copy_local(pair + 33, nodes[i + 1], 32);
            } else {
                mem_copy_local(pair + 33, nodes[i], 32);
            }
            gs_sha256(pair, 65, nodes[next++]);
        }
        n = next;
    }
    mem_copy_local(out_root, nodes[0], 32);
}

static int run_selftest(void) {
    int passed = 0;
    const int total = 8;

    /* 1. safe relative path accepts clean path */
    if (gs_path_is_safe_rel((const uint8_t *)"state/journal.log", 17) == 1) passed++;
    /* 2. safe relative path rejects traversal & absolute */
    if (gs_path_is_safe_rel((const uint8_t *)"../etc/passwd", 13) == 0 &&
        gs_path_is_safe_rel((const uint8_t *)"/etc/passwd", 11) == 0) passed++;
    /* 3. safe path join */
    uint8_t jbuf[128];
    int64_t jn = gs_path_join((const uint8_t *)"/var/gs", 7, (const uint8_t *)"journal.dat", 11, jbuf, sizeof(jbuf));
    if (jn == 19 && gs_ct_eq(jbuf, (const uint8_t *)"/var/gs/journal.dat", 19) == 1) passed++;
    /* 4. HMAC-SHA-256 deterministic non-zero */
    uint8_t mac1[32], mac2[32];
    gs_hmac_sha256((const uint8_t *)"key", 3, (const uint8_t *)"msg", 3, mac1);
    gs_hmac_sha256((const uint8_t *)"key", 3, (const uint8_t *)"msg", 3, mac2);
    if (gs_ct_eq(mac1, mac2, 32) == 1) passed++;
    /* 5. journal hash-chain linkage */
    uint8_t h0[32], h1[32], hx0[64];
    const uint8_t genesis[64] = "0000000000000000000000000000000000000000000000000000000000000000";
    if (compute_journal_hash((const uint8_t *)"0", 1, genesis, 64, (const uint8_t *)"init", 4, h0) == 0) {
        gs_hex_encode(h0, 32, hx0);
        if (compute_journal_hash((const uint8_t *)"1", 1, hx0, 64, (const uint8_t *)"next", 4, h1) == 0 &&
            gs_ct_eq(h0, h1, 32) == 0) passed++;
    }
    /* 6. Merkle root determinism */
    const uint8_t *lv[3] = { (const uint8_t *)"a", (const uint8_t *)"b", (const uint8_t *)"c" };
    uint64_t ll[3] = { 1, 1, 1 };
    uint8_t r1[32], r2[32];
    merkle_compute(lv, ll, 3, r1);
    merkle_compute(lv, ll, 3, r2);
    if (gs_ct_eq(r1, r2, 32) == 1) passed++;
    /* 7. kv-parse */
    uint8_t kb[64], vb[64];
    struct gs_arena_hdr ka = { kb, 64, 0 }, va = { vb, 64, 0 };
    if (gs_kv_parse_line((const uint8_t *)"MODE=strict", 11, &ka, &va) == 1 &&
        ka.pos == 4 && va.pos == 6) passed++;
    /* 8. base64url roundtrip */
    uint8_t enc[64], dec[64];
    int64_t el = gs_b64url_encode((const uint8_t *)"gs-io", 5, enc, sizeof(enc));
    int64_t dl = (el > 0) ? gs_b64url_decode(enc, (uint64_t)el, dec, sizeof(dec)) : -1;
    if (dl == 5 && gs_ct_eq(dec, (const uint8_t *)"gs-io", 5) == 1) passed++;

    if (passed == total) {
        out_cstr("GS_RUNTIME_IO_JOURNAL_SELFTEST=PASS checks=8/8\n");
        return 0;
    }
    err_cstr("GS_RUNTIME_IO_JOURNAL_SELFTEST=FAIL\n");
    return 1;
}

static int cmd_journal_verify(const char *path) {
    int64_t n = read_regular_file_nofollow(path, g_file_buf, MAX_FILE_BYTES);
    if (n < 0) {
        err_cstr("E_OPEN_OR_STAT\n");
        return 2;
    }
    uint8_t expected_prev[64];
    for (int i = 0; i < 64; i++) expected_prev[i] = '0';
    int64_t expected_seq = 0;
    int64_t entries = 0;
    int64_t pos = 0;

    while (pos < n) {
        int64_t end = pos;
        while (end < n && g_file_buf[end] != '\n') end++;
        int64_t line_len = end - pos;
        if (line_len == 0) { pos = end + 1; continue; }
        const uint8_t *line = g_file_buf + pos;

        /* Format: seq:prev_hex64:hash_hex64:payload */
        int64_t c1 = -1, c2 = -1, c3 = -1;
        for (int64_t i = 0; i < line_len; i++) {
            if (line[i] == ':') {
                if (c1 < 0) c1 = i;
                else if (c2 < 0) c2 = i;
                else if (c3 < 0) { c3 = i; break; }
            }
        }
        if (c1 <= 0 || c2 < 0 || c3 < 0) { err_cstr("E_JOURNAL_SYNTAX\n"); return 3; }

        int64_t seq = -1;
        if (gs_parse_i64_strict(line, (uint64_t)c1, &seq) != 0 || seq != expected_seq) {
            err_cstr("E_JOURNAL_SEQ\n");
            return 4;
        }
        const uint8_t *prev = line + c1 + 1;
        uint64_t prev_len = (uint64_t)(c2 - c1 - 1);
        const uint8_t *hash = line + c2 + 1;
        uint64_t hash_len = (uint64_t)(c3 - c2 - 1);
        const uint8_t *payload = line + c3 + 1;
        uint64_t payload_len = (uint64_t)(line_len - c3 - 1);

        if (prev_len != 64 || hash_len != 64) { err_cstr("E_JOURNAL_HEX_LEN\n"); return 5; }
        if (gs_ct_eq(prev, expected_prev, 64) != 1) { err_cstr("E_JOURNAL_CHAIN\n"); return 6; }

        uint8_t digest[32], digest_hex[64];
        if (compute_journal_hash(line, (uint64_t)c1, prev, 64, payload, payload_len, digest) != 0) {
            err_cstr("E_JOURNAL_OVERFLOW\n");
            return 7;
        }
        gs_hex_encode(digest, 32, digest_hex);
        if (gs_ct_eq(digest_hex, hash, 64) != 1) { err_cstr("E_JOURNAL_HASH\n"); return 8; }

        mem_copy_local(expected_prev, digest_hex, 64);
        expected_seq++;
        entries++;
        pos = end + 1;
    }

    uint8_t cnt_buf[32];
    int64_t cn = gs_fmt_i64(entries, cnt_buf, sizeof(cnt_buf));
    out_cstr("JOURNAL_OK entries=");
    if (cn > 0) write_fd(1, cnt_buf, (uint64_t)cn);
    out_cstr(" head=");
    write_fd(1, expected_prev, 64);
    out_cstr("\n");
    return 0;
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
    if (str_eq(cmd, "path-check") && argc == 3) {
        uint64_t len = str_len(argv[2]);
        if (gs_path_is_safe_rel((const uint8_t *)argv[2], len) == 1) {
            out_cstr("PATH_SAFE\n");
            return 0;
        }
        err_cstr("E_PATH_UNSAFE\n");
        return 2;
    }
    if (str_eq(cmd, "path-join") && argc == 4) {
        uint8_t out[1024];
        int64_t n = gs_path_join((const uint8_t *)argv[2], str_len(argv[2]),
                                 (const uint8_t *)argv[3], str_len(argv[3]),
                                 out, sizeof(out));
        if (n < 0) {
            err_cstr("E_PATH_JOIN\n");
            return 2;
        }
        write_fd(1, out, (uint64_t)n);
        out_cstr("\n");
        return 0;
    }
    if (str_eq(cmd, "sha256-file") && argc == 3) {
        int64_t n = read_regular_file_nofollow(argv[2], g_file_buf, MAX_FILE_BYTES);
        if (n < 0) {
            err_cstr("E_FILE_READ\n");
            return 2;
        }
        uint8_t d[32], hx[64];
        gs_sha256(g_file_buf, (uint64_t)n, d);
        gs_hex_encode(d, 32, hx);
        write_fd(1, hx, 64);
        out_cstr("\n");
        return 0;
    }
    if (str_eq(cmd, "hmac-sha256") && argc == 4) {
        uint64_t mlen = str_len(argv[3]);
        if (mlen > 4096) {
            err_cstr("E_HMAC_LEN\n");
            return 2;
        }
        uint8_t mac[32], hx[64];
        gs_hmac_sha256((const uint8_t *)argv[2], str_len(argv[2]),
                       (const uint8_t *)argv[3], mlen, mac);
        gs_hex_encode(mac, 32, hx);
        write_fd(1, hx, 64);
        out_cstr("\n");
        return 0;
    }
    if (str_eq(cmd, "journal-append") && argc == 5) {
        int64_t seq = -1;
        uint64_t slen = str_len(argv[2]);
        uint64_t plen = str_len(argv[3]);
        uint64_t blen = str_len(argv[4]);
        if (gs_parse_i64_strict((const uint8_t *)argv[2], slen, &seq) != 0 || seq < 0) {
            err_cstr("E_SEQ\n");
            return 2;
        }
        if (plen != 64) {
            err_cstr("E_PREV_LEN\n");
            return 2;
        }
        uint8_t tmp[32];
        if (gs_hex_decode((const uint8_t *)argv[3], 64, tmp) != 32) {
            err_cstr("E_PREV_HEX\n");
            return 2;
        }
        uint8_t d[32], hx[64];
        if (compute_journal_hash((const uint8_t *)argv[2], slen,
                                 (const uint8_t *)argv[3], 64,
                                 (const uint8_t *)argv[4], blen, d) != 0) {
            err_cstr("E_PAYLOAD_LEN\n");
            return 2;
        }
        gs_hex_encode(d, 32, hx);
        write_fd(1, argv[2], slen);
        out_cstr(":");
        write_fd(1, argv[3], 64);
        out_cstr(":");
        write_fd(1, hx, 64);
        out_cstr(":");
        write_fd(1, argv[4], blen);
        out_cstr("\n");
        return 0;
    }
    if (str_eq(cmd, "journal-verify") && argc == 3) {
        return cmd_journal_verify(argv[2]);
    }
    if (str_eq(cmd, "merkle-root") && argc >= 3) {
        int count = (int)(argc - 2);
        if (count > MAX_MERKLE_LEAVES) {
            err_cstr("E_MERKLE_COUNT\n");
            return 2;
        }
        const uint8_t *leaves[MAX_MERKLE_LEAVES];
        uint64_t lens[MAX_MERKLE_LEAVES];
        for (int i = 0; i < count; i++) {
            leaves[i] = (const uint8_t *)argv[i + 2];
            lens[i] = str_len(argv[i + 2]);
        }
        uint8_t root[32], hx[64];
        merkle_compute(leaves, lens, count, root);
        gs_hex_encode(root, 32, hx);
        write_fd(1, hx, 64);
        out_cstr("\n");
        return 0;
    }
    if (str_eq(cmd, "kv-parse") && argc == 3) {
        uint8_t kb[256], vb[1024];
        struct gs_arena_hdr ka = { kb, sizeof(kb), 0 }, va = { vb, sizeof(vb), 0 };
        int64_t rc = gs_kv_parse_line((const uint8_t *)argv[2], str_len(argv[2]), &ka, &va);
        if (rc == 1) {
            out_cstr("KEY="); write_fd(1, kb, ka.pos);
            out_cstr(" VAL="); write_fd(1, vb, va.pos);
            out_cstr("\n");
            return 0;
        }
        if (rc == 0) {
            out_cstr("SKIP\n");
            return 0;
        }
        err_cstr("E_KV_PARSE\n");
        return 2;
    }
    if (str_eq(cmd, "b64url-enc") && argc == 3) {
        uint8_t out[4096];
        int64_t n = gs_b64url_encode((const uint8_t *)argv[2], str_len(argv[2]), out, sizeof(out));
        if (n < 0) { err_cstr("E_B64URL_ENC\n"); return 2; }
        write_fd(1, out, (uint64_t)n);
        out_cstr("\n");
        return 0;
    }
    if (str_eq(cmd, "b64url-dec") && argc == 3) {
        uint8_t out[4096];
        int64_t n = gs_b64url_decode((const uint8_t *)argv[2], str_len(argv[2]), out, sizeof(out));
        if (n < 0) { err_cstr("E_B64URL_DEC\n"); return 2; }
        write_fd(1, out, (uint64_t)n);
        out_cstr("\n");
        return 0;
    }

    err_cstr("E_UNKNOWN_CMD\n");
    return 1;
}
