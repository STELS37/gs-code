/*
 * gs_runtime_io_journal.c — Zero-libc behavioral engine for Cluster #3
 * (state_journal_memory_fs: 107 root src .mjs files, 2,054,510 B, 51 node:* files).
 *
 * Reuses canonical runtime:
 *   gs_core_runtime.h, gs_validate.h, gs_rt_arena.s, gs_rt_fs.s, gs_rt_crypto.s
 *
 * Security invariants:
 *   - Fail-closed O_NOFOLLOW (0400000) | O_CLOEXEC on all opens
 *   - fstat regular-file enforcement and bounded sizes
 *   - Atomic write via O_CREAT|O_EXCL|O_NOFOLLOW temp file + fsync + lstat symlink guard + rename
 *   - Constant-time gs_ct_eq on all SHA-256 chain & snapshot comparisons
 *   - Strict path traversal ('..') rejection
 */

#include <stdint.h>
#include "gs_core_runtime.h"
#include "gs_validate.h"

/* Runtime assembly primitives */
typedef struct {
    uint8_t *base;
    uint64_t cap;
    uint64_t pos;
} GsArena;

extern void gs_arena_init(GsArena *a, uint8_t *base, uint64_t cap);
extern void gs_arena_reset(GsArena *a);
extern int64_t gs_arena_append_bytes(GsArena *a, const void *src, uint64_t len);
extern void gs_mem_copy(void *dst, const void *src, uint64_t len);
extern void gs_mem_zero(void *dst, uint64_t len);

extern int64_t gs_sys_openat_ro_nofollow(int64_t dirfd, const char *path);
extern int64_t gs_sys_openat_safe_create(int64_t dirfd, const char *path, int64_t mode);
extern int64_t gs_sys_read_all(int64_t fd, void *buf, uint64_t len);
extern int64_t gs_sys_close(int64_t fd);
extern int64_t gs_sys_fstat(int64_t fd, void *statbuf);
extern int64_t gs_sys_lstat(const char *path, void *statbuf);
extern int64_t gs_sys_rename(const char *oldpath, const char *newpath);
extern int64_t gs_sys_unlink(const char *path);
extern int64_t gs_sys_fsync(int64_t fd);

extern void gs_sha256(const uint8_t *data, uint64_t len, uint8_t out[32]);
extern void gs_hex_encode(const uint8_t *src, uint64_t len, uint8_t *dst);
extern int64_t gs_ct_eq(const uint8_t *a, const uint8_t *b, uint64_t len);

#define AT_FDCWD (-100)
#define MAX_IO_BYTES (1048576UL)
#define MAX_PATH_LEN (1024UL)
#define MAX_PAYLOAD_LEN (4096UL)

/* Linux x86-64 struct stat offsets */
#define STAT_BUF_SIZE 144
#define STAT_OFF_MODE 24
#define STAT_OFF_SIZE 48
#define S_IFMT   0170000U
#define S_IFREG  0100000U
#define S_IFLNK  0120000U

static uint8_t g_io_buf[MAX_IO_BYTES + 16];
static uint8_t g_out_buf[MAX_IO_BYTES + 8192];
static uint8_t g_arena_mem[16384];

static const char ZERO64[65] =
    "0000000000000000000000000000000000000000000000000000000000000000";

static inline uint32_t stat_mode(const uint8_t *sb) {
    uint32_t m = 0;
    gs_mem_copy(&m, sb + STAT_OFF_MODE, 4);
    return m;
}

static inline uint64_t stat_size(const uint8_t *sb) {
    uint64_t s = 0;
    gs_mem_copy(&s, sb + STAT_OFF_SIZE, 8);
    return s;
}

static inline int64_t sys_getpid(void) {
    int64_t ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(39) : "rcx", "r11", "memory");
    return ret;
}

static int path_is_safe(const char *p) {
    if (!p || !p[0]) return 0;
    uint64_t n = c_strlen(p);
    if (n == 0 || n > MAX_PATH_LEN) return 0;
    /* Reject any '..' path component */
    uint64_t i = 0;
    while (i < n) {
        while (i < n && p[i] == '/') i++;
        uint64_t start = i;
        while (i < n && p[i] != '/') i++;
        uint64_t seg = i - start;
        if (seg == 2 && p[start] == '.' && p[start + 1] == '.') {
            return 0;
        }
    }
    return 1;
}

static int payload_is_safe_journal(const char *p) {
    if (!p || !p[0]) return 0;
    uint64_t n = c_strlen(p);
    if (n == 0 || n > MAX_PAYLOAD_LEN) return 0;
    for (uint64_t i = 0; i < n; i++) {
        unsigned char c = (unsigned char)p[i];
        if (c == '|' || c == '\n' || c == '\r' || c < 0x20) return 0;
    }
    return 1;
}

static void sha256_hex64(const void *data, uint64_t len, char out_hex[65]) {
    uint8_t digest[32];
    gs_sha256((const uint8_t *)data, len, digest);
    gs_hex_encode(digest, 32, (uint8_t *)out_hex);
    out_hex[64] = '\0';
}

static int is_hex64_str(const char *s, uint64_t len) {
    if (len != 64) return 0;
    for (uint64_t i = 0; i < 64; i++) {
        unsigned char c = (unsigned char)s[i];
        if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return 0;
    }
    return 1;
}

static int read_file_nofollow_reg(const char *path, uint8_t *buf, uint64_t cap, uint64_t *out_len) {
    if (!path_is_safe(path)) return -1;
    int64_t fd = gs_sys_openat_ro_nofollow(AT_FDCWD, path);
    if (fd < 0) return -2;
    uint8_t sb[STAT_BUF_SIZE];
    gs_mem_zero(sb, sizeof(sb));
    if (gs_sys_fstat(fd, sb) != 0) {
        (void)gs_sys_close(fd);
        return -3;
    }
    if ((stat_mode(sb) & S_IFMT) != S_IFREG) {
        (void)gs_sys_close(fd);
        return -4;
    }
    uint64_t sz = stat_size(sb);
    if (sz > cap) {
        (void)gs_sys_close(fd);
        return -5;
    }
    int64_t got = gs_sys_read_all(fd, buf, sz);
    (void)gs_sys_close(fd);
    if (got < 0 || (uint64_t)got != sz) return -6;
    buf[sz] = '\0';
    *out_len = sz;
    return 0;
}

static int atomic_write_bytes(const char *path, const uint8_t *data, uint64_t len) {
    if (!path_is_safe(path)) return -1;
    char tmp[MAX_PATH_LEN + 64];
    char pid_str[24];
    uint64_t plen = c_strlen(path);
    uint64_t pid_len = fmt_u64((uint64_t)sys_getpid(), pid_str, sizeof(pid_str));
    if (plen + 5 + pid_len + 1 > sizeof(tmp) || pid_len == 0) return -1;
    gs_mem_copy(tmp, path, plen);
    gs_mem_copy(tmp + plen, ".tmp.", 5);
    gs_mem_copy(tmp + plen + 5, pid_str, pid_len);
    tmp[plen + 5 + pid_len] = '\0';

    /* Refuse to overwrite an existing symlink target */
    uint8_t sb[STAT_BUF_SIZE];
    gs_mem_zero(sb, sizeof(sb));
    if (gs_sys_lstat(path, sb) == 0) {
        uint32_t m = stat_mode(sb) & S_IFMT;
        if (m == S_IFLNK || m != S_IFREG) return -2;
    }

    int64_t fd = gs_sys_openat_safe_create(AT_FDCWD, tmp, 0600);
    if (fd < 0) return -3;

    if (len > 0 && gs_sys_write_all(fd, data, len) != 0) {
        (void)gs_sys_close(fd);
        (void)gs_sys_unlink(tmp);
        return -4;
    }
    if (gs_sys_fsync(fd) != 0) {
        (void)gs_sys_close(fd);
        (void)gs_sys_unlink(tmp);
        return -5;
    }
    if (gs_sys_close(fd) != 0) {
        (void)gs_sys_unlink(tmp);
        return -6;
    }
    /* Re-check target symlink status immediately before atomic rename */
    gs_mem_zero(sb, sizeof(sb));
    if (gs_sys_lstat(path, sb) == 0) {
        uint32_t m = stat_mode(sb) & S_IFMT;
        if (m == S_IFLNK || m != S_IFREG) {
            (void)gs_sys_unlink(tmp);
            return -7;
        }
    }
    if (gs_sys_rename(tmp, path) != 0) {
        (void)gs_sys_unlink(tmp);
        return -8;
    }
    return 0;
}

static void compute_journal_hash(uint64_t seq, const char prev64[65], const char *payload, uint64_t payload_len, char out64[65]) {
    uint8_t pre[MAX_PAYLOAD_LEN + 128];
    char seq_buf[24];
    uint64_t seq_len = fmt_u64(seq, seq_buf, sizeof(seq_buf));
    uint64_t pos = 0;
    gs_mem_copy(pre + pos, "GSJ1|", 5); pos += 5;
    gs_mem_copy(pre + pos, seq_buf, seq_len); pos += seq_len;
    pre[pos++] = '|';
    gs_mem_copy(pre + pos, prev64, 64); pos += 64;
    pre[pos++] = '|';
    gs_mem_copy(pre + pos, payload, payload_len); pos += payload_len;
    sha256_hex64(pre, pos, out64);
}

static uint64_t format_journal_line(char *dst, uint64_t seq, const char prev64[65], const char *payload, uint64_t payload_len, const char hash64[65]) {
    char seq_buf[24];
    uint64_t seq_len = fmt_u64(seq, seq_buf, sizeof(seq_buf));
    uint64_t pos = 0;
    gs_mem_copy(dst + pos, "GSJ1|", 5); pos += 5;
    gs_mem_copy(dst + pos, seq_buf, seq_len); pos += seq_len;
    dst[pos++] = '|';
    gs_mem_copy(dst + pos, prev64, 64); pos += 64;
    dst[pos++] = '|';
    gs_mem_copy(dst + pos, payload, payload_len); pos += payload_len;
    dst[pos++] = '|';
    gs_mem_copy(dst + pos, hash64, 64); pos += 64;
    dst[pos++] = '\n';
    return pos;
}

static int verify_journal_buffer(const uint8_t *buf, uint64_t len, uint64_t *out_count, char out_head[65]) {
    if (len == 0) return -1;
    uint64_t pos = 0;
    uint64_t expected_seq = 0;
    char expected_prev[65];
    gs_mem_copy(expected_prev, ZERO64, 65);

    while (pos < len) {
        uint64_t nl = pos;
        while (nl < len && buf[nl] != '\n') nl++;
        if (nl >= len) return -2; /* Missing trailing newline */
        uint64_t l_len = nl - pos;
        const char *line = (const char *)(buf + pos);
        if (l_len < 5 + 1 + 1 + 64 + 1 + 1 + 1 + 64) return -3;
        if (line[0] != 'G' || line[1] != 'S' || line[2] != 'J' || line[3] != '1' || line[4] != '|') return -4;

        /* Field 1: seq */
        uint64_t i = 5;
        uint64_t seq_start = i;
        while (i < l_len && line[i] != '|') i++;
        if (i >= l_len || i == seq_start || (i - seq_start) > 20) return -5;
        char seq_str[24];
        gs_mem_copy(seq_str, line + seq_start, i - seq_start);
        seq_str[i - seq_start] = '\0';
        uint64_t seq = 0;
        if (!parse_u64_strict(seq_str, &seq) || seq != expected_seq) return -6;

        /* Field 2: prev64 */
        i++;
        if (i + 65 > l_len || line[i + 64] != '|') return -7;
        const char *prev_ptr = line + i;
        if (!is_hex64_str(prev_ptr, 64)) return -8;
        if (!gs_ct_eq((const uint8_t *)prev_ptr, (const uint8_t *)expected_prev, 64)) return -9;

        /* Field 4: trailing hash64 (exact last 64 bytes of line) */
        if (l_len < 65 || line[l_len - 65] != '|') return -10;
        const char *hash_ptr = line + (l_len - 64);
        if (!is_hex64_str(hash_ptr, 64)) return -11;

        /* Field 3: payload between prev| and |hash */
        uint64_t pay_start = i + 65;
        uint64_t pay_end = l_len - 65;
        if (pay_end <= pay_start || (pay_end - pay_start) > MAX_PAYLOAD_LEN) return -12;
        for (uint64_t k = pay_start; k < pay_end; k++) {
            unsigned char c = (unsigned char)line[k];
            if (c == '|' || c == '\r' || c < 0x20) return -13;
        }

        char calc_hash[65];
        compute_journal_hash(seq, prev_ptr, line + pay_start, pay_end - pay_start, calc_hash);
        if (!gs_ct_eq((const uint8_t *)calc_hash, (const uint8_t *)hash_ptr, 64)) return -14;

        gs_mem_copy(expected_prev, calc_hash, 65);
        expected_seq++;
        pos = nl + 1;
    }

    *out_count = expected_seq;
    gs_mem_copy(out_head, expected_prev, 65);
    return 0;
}

static int ascii_cmp_slice(const char *a, uint64_t alen, const char *b, uint64_t blen) {
    uint64_t m = alen < blen ? alen : blen;
    for (uint64_t i = 0; i < m; i++) {
        unsigned char ca = (unsigned char)a[i];
        unsigned char cb = (unsigned char)b[i];
        if (ca < cb) return -1;
        if (ca > cb) return 1;
    }
    if (alen < blen) return -1;
    if (alen > blen) return 1;
    return 0;
}

static int verify_mem_kv_buffer(const uint8_t *buf, uint64_t len, uint64_t *out_keys, char out_sha[65]) {
    if (len == 0) return -1;
    uint64_t pos = 0;
    uint64_t keys = 0;
    uint64_t body_end = len;
    int has_digest = 0;
    char declared_sha[65];
    declared_sha[0] = '\0';

    char prev_key[256];
    uint64_t prev_klen = 0;

    while (pos < len) {
        uint64_t nl = pos;
        while (nl < len && buf[nl] != '\n') nl++;
        if (nl >= len) return -2;
        const char *line = (const char *)(buf + pos);
        uint64_t l_len = nl - pos;

        if (l_len >= 8 &&
            line[0] == '#' && line[1] == 'S' && line[2] == 'H' && line[3] == 'A' &&
            line[4] == '2' && line[5] == '5' && line[6] == '6' && line[7] == '=') {
            if (nl + 1 != len) return -3; /* Digest must be final line */
            if (l_len != 8 + 64 || !is_hex64_str(line + 8, 64)) return -4;
            gs_mem_copy(declared_sha, line + 8, 64);
            declared_sha[64] = '\0';
            body_end = pos;
            has_digest = 1;
            break;
        }

        uint64_t eq = 0;
        while (eq < l_len && line[eq] != '=') eq++;
        if (eq == 0 || eq >= l_len || eq >= sizeof(prev_key)) return -5;
        for (uint64_t k = 0; k < eq; k++) {
            unsigned char c = (unsigned char)line[k];
            int ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
                     (c >= '0' && c <= '9') || c == '_' || c == '-' || c == '.';
            if (!ok) return -6;
        }
        if (keys > 0) {
            int cmp = ascii_cmp_slice(prev_key, prev_klen, line, eq);
            if (cmp >= 0) return -7; /* Must be strictly sorted, no duplicates */
        }
        gs_mem_copy(prev_key, line, eq);
        prev_klen = eq;
        keys++;
        pos = nl + 1;
    }

    if (keys == 0) return -8;
    sha256_hex64(buf, body_end, out_sha);
    if (has_digest) {
        if (!gs_ct_eq((const uint8_t *)declared_sha, (const uint8_t *)out_sha, 64)) return -9;
    }
    *out_keys = keys;
    return 0;
}

static int run_selftest(void) {
    int passed = 0;

    /* 1. Arena init/append ABI */
    GsArena a;
    gs_arena_init(&a, g_arena_mem, sizeof(g_arena_mem));
    if (gs_arena_append_bytes(&a, "gs-io-test", 10) == 0 && a.pos == 10) passed++;

    /* 2. FIPS 180-4 SHA-256 known-answer ("abc") */
    char h[65];
    sha256_hex64("abc", 3, h);
    if (c_streq(h, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")) passed++;

    /* 3. Constant-time equality */
    if (gs_ct_eq((const uint8_t *)h, (const uint8_t *)h, 64) == 1 &&
        gs_ct_eq((const uint8_t *)h, (const uint8_t *)ZERO64, 64) == 0) passed++;

    /* 4. Path traversal guard */
    if (path_is_safe("/tmp/a/b.txt") == 1 &&
        path_is_safe("/tmp/../etc/passwd") == 0 &&
        path_is_safe("..") == 0 &&
        path_is_safe("") == 0) passed++;

    /* 5. Payload delimiter injection guard */
    if (payload_is_safe_journal("checkpoint:ok") == 1 &&
        payload_is_safe_journal("a|b") == 0 &&
        payload_is_safe_journal("a\nb") == 0) passed++;

    /* 6. Hash-chained journal verify (2 valid entries) */
    char g0[65], g1[65];
    compute_journal_hash(0, ZERO64, "GENESIS", 7, g0);
    compute_journal_hash(1, g0, "state:ready", 11, g1);
    uint64_t jlen = 0;
    jlen += format_journal_line((char *)g_out_buf + jlen, 0, ZERO64, "GENESIS", 7, g0);
    jlen += format_journal_line((char *)g_out_buf + jlen, 1, g0, "state:ready", 11, g1);
    uint64_t cnt = 0;
    char head[65];
    if (verify_journal_buffer(g_out_buf, jlen, &cnt, head) == 0 && cnt == 2 && c_streq(head, g1)) passed++;

    /* 7. Tampered journal rejection */
    g_out_buf[jlen - 70] ^= 0x01;
    if (verify_journal_buffer(g_out_buf, jlen, &cnt, head) != 0) passed++;

    /* 8. Canonical KV snapshot sort & duplicate rejection */
    const char *kv_ok = "alpha=1\nbeta=2\n";
    const char *kv_dup = "alpha=1\nalpha=2\n";
    uint64_t kcnt = 0;
    char kvsha[65];
    if (verify_mem_kv_buffer((const uint8_t *)kv_ok, c_strlen(kv_ok), &kcnt, kvsha) == 0 && kcnt == 2 &&
        verify_mem_kv_buffer((const uint8_t *)kv_dup, c_strlen(kv_dup), &kcnt, kvsha) != 0) passed++;

    if (passed == 8) {
        out_str("GS_RUNTIME_IO_JOURNAL_SELFTEST=PASS checks=8/8\n");
        return 0;
    }
    err_str("GS_RUNTIME_IO_JOURNAL_SELFTEST=FAIL\n");
    return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) {
        err_str("USAGE: gs_runtime_io_journal.elf <selftest|atomic-write|safe-read|journal-init|journal-append|journal-verify|mem-kv-verify> ...\n");
        return 2;
    }
    const char *cmd = argv[1];

    if (c_streq(cmd, "selftest")) {
        return run_selftest();
    }

    if (c_streq(cmd, "atomic-write")) {
        if (argc != 4) {
            err_str("ERR atomic-write requires <path> <payload>\n");
            return 2;
        }
        const char *path = argv[2];
        const char *payload = argv[3];
        uint64_t plen = c_strlen(payload);
        if (plen > MAX_IO_BYTES) {
            err_str("ERR payload too large\n");
            return 1;
        }
        int rc = atomic_write_bytes(path, (const uint8_t *)payload, plen);
        if (rc != 0) {
            err_str("ERR atomic-write failed\n");
            return 1;
        }
        char hex[65];
        sha256_hex64(payload, plen, hex);
        out_str("ATOMIC_WRITE=OK bytes=");
        out_u64(plen);
        out_str(" sha256=");
        out_str(hex);
        out_str("\n");
        return 0;
    }

    if (c_streq(cmd, "safe-read")) {
        if (argc != 3) {
            err_str("ERR safe-read requires <path>\n");
            return 2;
        }
        uint64_t n = 0;
        if (read_file_nofollow_reg(argv[2], g_io_buf, MAX_IO_BYTES, &n) != 0) {
            err_str("ERR safe-read rejected\n");
            return 1;
        }
        char hex[65];
        sha256_hex64(g_io_buf, n, hex);
        out_str("SAFE_READ=OK bytes=");
        out_u64(n);
        out_str(" sha256=");
        out_str(hex);
        out_str("\n");
        return 0;
    }

    if (c_streq(cmd, "journal-init")) {
        if (argc != 3) {
            err_str("ERR journal-init requires <journal_path>\n");
            return 2;
        }
        char h0[65];
        compute_journal_hash(0, ZERO64, "GENESIS", 7, h0);
        uint64_t n = format_journal_line((char *)g_out_buf, 0, ZERO64, "GENESIS", 7, h0);
        if (atomic_write_bytes(argv[2], g_out_buf, n) != 0) {
            err_str("ERR journal-init failed\n");
            return 1;
        }
        out_str("JOURNAL_INIT=OK seq=0 hash=");
        out_str(h0);
        out_str("\n");
        return 0;
    }

    if (c_streq(cmd, "journal-append")) {
        if (argc != 4) {
            err_str("ERR journal-append requires <journal_path> <payload>\n");
            return 2;
        }
        const char *path = argv[2];
        const char *payload = argv[3];
        if (!payload_is_safe_journal(payload)) {
            err_str("ERR invalid journal payload\n");
            return 1;
        }
        uint64_t cur_len = 0;
        if (read_file_nofollow_reg(path, g_io_buf, MAX_IO_BYTES, &cur_len) != 0) {
            err_str("ERR journal read failed\n");
            return 1;
        }
        uint64_t count = 0;
        char head[65];
        if (verify_journal_buffer(g_io_buf, cur_len, &count, head) != 0) {
            err_str("ERR journal verify failed before append\n");
            return 1;
        }
        uint64_t plen = c_strlen(payload);
        if (cur_len + plen + 200 > sizeof(g_out_buf)) {
            err_str("ERR journal capacity exceeded\n");
            return 1;
        }
        char new_hash[65];
        compute_journal_hash(count, head, payload, plen, new_hash);
        gs_mem_copy(g_out_buf, g_io_buf, cur_len);
        uint64_t added = format_journal_line((char *)g_out_buf + cur_len, count, head, payload, plen, new_hash);
        if (atomic_write_bytes(path, g_out_buf, cur_len + added) != 0) {
            err_str("ERR journal atomic append failed\n");
            return 1;
        }
        out_str("JOURNAL_APPEND=OK seq=");
        out_u64(count);
        out_str(" hash=");
        out_str(new_hash);
        out_str("\n");
        return 0;
    }

    if (c_streq(cmd, "journal-verify")) {
        if (argc != 3) {
            err_str("ERR journal-verify requires <journal_path>\n");
            return 2;
        }
        uint64_t cur_len = 0;
        if (read_file_nofollow_reg(argv[2], g_io_buf, MAX_IO_BYTES, &cur_len) != 0) {
            err_str("ERR journal read failed\n");
            return 1;
        }
        uint64_t count = 0;
        char head[65];
        if (verify_journal_buffer(g_io_buf, cur_len, &count, head) != 0) {
            err_str("ERR journal integrity check failed\n");
            return 1;
        }
        out_str("JOURNAL_VERIFY=OK entries=");
        out_u64(count);
        out_str(" head=");
        out_str(head);
        out_str("\n");
        return 0;
    }

    if (c_streq(cmd, "mem-kv-verify")) {
        if (argc != 3) {
            err_str("ERR mem-kv-verify requires <snapshot_path>\n");
            return 2;
        }
        uint64_t cur_len = 0;
        if (read_file_nofollow_reg(argv[2], g_io_buf, MAX_IO_BYTES, &cur_len) != 0) {
            err_str("ERR mem-kv read failed\n");
            return 1;
        }
        uint64_t keys = 0;
        char sha[65];
        if (verify_mem_kv_buffer(g_io_buf, cur_len, &keys, sha) != 0) {
            err_str("ERR mem-kv snapshot invalid\n");
            return 1;
        }
        out_str("MEM_KV_VERIFY=OK keys=");
        out_u64(keys);
        out_str(" sha256=");
        out_str(sha);
        out_str("\n");
        return 0;
    }

    err_str("ERR unknown subcommand\n");
    return 2;
}
