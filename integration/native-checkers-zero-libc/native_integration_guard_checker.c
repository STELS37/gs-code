/*
 * Standalone zero-libc ELF64 guarded integration & symlink-escape verifier for
 * integration/native-program-object-reuse/integrate-source.py
 *
 * Modes:
 *   --check-no-symlink <dest_dir> <relpath>
 *       Rejects unsafe relpath (exit 4), symlink or non-regular file (exit 3).
 *       Allows missing target (exists=false) or regular file (exists=true).
 *   --check-index <index_path> <expected_sha256>
 *       Refuses symlink (O_NOFOLLOW), verifies exact SHA-256 of Git index file.
 *   --preflight <dest_dir> <plan.tsv|->
 *       Reads "<relpath>\t<baseline_sha256|NONE>\t<candidate_sha256>" entries.
 *       Checks safe relpath, refuses symlinks/non-regular files, computes current
 *       SHA-256 (or NONE if absent), and asserts current == baseline || current == candidate.
 *       Reports {"status":"PASS","mode":"preflight","files":N,"apply":A,"skip":S}.
 *
 * Freestanding x86_64 Linux (-ffreestanding -nostdlib -nostartfiles).
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,json,crypto}.s
 */

#include <stdint.h>
#include <stddef.h>

#define SYS_read       0
#define SYS_write      1
#define SYS_close      3
#define SYS_openat     257
#define SYS_newfstatat 262

#define AT_FDCWD           (-100)
#define AT_SYMLINK_NOFOLLOW 0x100
#define O_RDONLY           0
#define O_NOFOLLOW         0x20000

#define S_IFMT   0170000
#define S_IFREG  0100000
#define S_IFLNK  0120000

#define ENOENT   2
#define ELOOP    40

#define MAX_PLAN_BYTES (1024 * 1024)
#define MAX_PATH_BYTES 4096
#define READ_CHUNK     65536

/* Linux x86_64 struct stat layout */
struct linux_stat {
    uint64_t st_dev;
    uint64_t st_ino;
    uint64_t st_nlink;
    uint32_t st_mode;
    uint32_t st_uid;
    uint32_t st_gid;
    uint32_t __pad0;
    uint64_t st_rdev;
    int64_t  st_size;
    int64_t  st_blksize;
    int64_t  st_blocks;
    uint64_t st_atime;
    uint64_t st_atime_nsec;
    uint64_t st_mtime;
    uint64_t st_mtime_nsec;
    uint64_t st_ctime;
    uint64_t st_ctime_nsec;
    int64_t  __unused[3];
};

static uint8_t g_plan[MAX_PLAN_BYTES];
static uint8_t g_chunk[READ_CHUNK];
static char    g_pathbuf[MAX_PATH_BYTES];

static long sc1(long n, long a1) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}
static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static long sc4(long n, long a1, long a2, long a3, long a4) {
    long r;
    register long r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static size_t my_strlen(const char *s) {
    size_t n = 0;
    while (s[n]) n++;
    return n;
}

static int my_streq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static int my_memeq(const void *a, const void *b, size_t n) {
    const uint8_t *pa = (const uint8_t *)a;
    const uint8_t *pb = (const uint8_t *)b;
    for (size_t i = 0; i < n; i++) {
        if (pa[i] != pb[i]) return 0;
    }
    return 1;
}

static void my_memcpy(void *dst, const void *src, size_t n) {
    uint8_t *d = (uint8_t *)dst;
    const uint8_t *s = (const uint8_t *)src;
    for (size_t i = 0; i < n; i++) d[i] = s[i];
}

static void write_bytes(int fd, const char *s, size_t n) {
    if (n > 0) sc3(SYS_write, fd, (long)s, (long)n);
}

static void write_str(int fd, const char *s) {
    write_bytes(fd, s, my_strlen(s));
}

static void write_u64(int fd, uint64_t v) {
    char buf[24];
    size_t n = 0;
    if (v == 0) {
        buf[n++] = '0';
    } else {
        char tmp[24];
        size_t t = 0;
        while (v > 0) {
            tmp[t++] = (char)('0' + (v % 10));
            v /= 10;
        }
        while (t > 0) buf[n++] = tmp[--t];
    }
    write_bytes(fd, buf, n);
}

#include "../../selfhost-pure-gs/gates/gs_gate_common.h"
struct Sha256 { gs_sha256_ctx ctx; };
static inline void sha256_init(struct Sha256 *s) { gs_sha256_init(&s->ctx); }
static inline void sha256_update(struct Sha256 *s, const void *data, size_t len) { gs_sha256_update(&s->ctx, (const uint8_t *)data, (uint64_t)len); }
static inline void sha256_final_hex(struct Sha256 *s, char out[65]) { uint8_t d[32]; gs_sha256_final(&s->ctx, d); gs_bytes_to_hex32(d, out); }

static int is_safe_relpath(const char *rel, size_t rlen) {
    if (rlen == 0 || rel[0] == '/') return 0;
    size_t i = 0;
    while (i < rlen) {
        size_t start = i;
        while (i < rlen && rel[i] != '/') i++;
        size_t seg_len = i - start;
        if (seg_len == 0) return 0;
        if (seg_len == 1 && rel[start] == '.') return 0;
        if (seg_len == 2 && rel[start] == '.' && rel[start + 1] == '.') return 0;
        if (i < rlen) i++;
    }
    return 1;
}

static int join_path(const char *base, size_t blen, const char *rel, size_t rlen, char *out, size_t cap) {
    while (blen > 1 && base[blen - 1] == '/') blen--;
    if (blen + 1 + rlen + 1 > cap) return 0;
    my_memcpy(out, base, blen);
    size_t pos = blen;
    if (!(blen == 1 && base[0] == '/')) out[pos++] = '/';
    my_memcpy(out + pos, rel, rlen);
    out[pos + rlen] = '\0';
    return 1;
}

static int is_lower_hex64(const char *s, size_t len) {
    if (len != 64) return 0;
    for (size_t i = 0; i < 64; i++) {
        char c = s[i];
        if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return 0;
    }
    return 1;
}

static int is_none_token(const char *s, size_t len) {
    return (len == 4 && my_memeq(s, "NONE", 4));
}

/* Returns: 0 = regular file hashed, 1 = missing (ENOENT), -1 = symlink/non-regular, -2 = io error */
static int inspect_and_hash_nofollow(const char *path, char out[65]) {
    struct linux_stat st;
    long rc = sc4(SYS_newfstatat, AT_FDCWD, (long)path, (long)&st, AT_SYMLINK_NOFOLLOW);
    if (rc < 0) {
        if (rc == -ENOENT) return 1;
        return -2;
    }
    uint32_t ftype = st.st_mode & S_IFMT;
    if (ftype == S_IFLNK || ftype != S_IFREG) return -1;

    long fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) {
        if (fd == -ELOOP) return -1;
        if (fd == -ENOENT) return 1;
        return -2;
    }
    struct Sha256 s;
    sha256_init(&s);
    for (;;) {
        long n = sc3(SYS_read, fd, (long)g_chunk, READ_CHUNK);
        if (n < 0) {
            sc1(SYS_close, fd);
            return -2;
        }
        if (n == 0) break;
        sha256_update(&s, g_chunk, (size_t)n);
    }
    sc1(SYS_close, fd);
    sha256_final_hex(&s, out);
    return 0;
}

static int read_all(const char *path, uint8_t *buf, size_t cap, size_t *out_len) {
    long fd;
    int close_it = 0;
    if (my_streq(path, "-")) {
        fd = 0;
    } else {
        fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
        if (fd < 0) return 0;
        close_it = 1;
    }
    size_t total = 0;
    for (;;) {
        if (total >= cap) {
            if (close_it) sc1(SYS_close, fd);
            return 0;
        }
        long n = sc3(SYS_read, fd, (long)(buf + total), (long)(cap - total));
        if (n < 0) {
            if (close_it) sc1(SYS_close, fd);
            return 0;
        }
        if (n == 0) break;
        total += (size_t)n;
    }
    if (close_it) sc1(SYS_close, fd);
    *out_len = total;
    return 1;
}

static int mode_check_no_symlink(const char *dest_dir, const char *rel) {
    size_t rlen = my_strlen(rel);
    if (!is_safe_relpath(rel, rlen)) {
        write_str(2, "ERR path escapes destination\n");
        return 4;
    }
    /* Reject symlink at any intermediate parent prefix too */
    size_t dlen = my_strlen(dest_dir);
    for (size_t i = 0; i < rlen; i++) {
        if (rel[i] == '/') {
            if (!join_path(dest_dir, dlen, rel, i, g_pathbuf, MAX_PATH_BYTES)) return 4;
            struct linux_stat pst;
            long prc = sc4(SYS_newfstatat, AT_FDCWD, (long)g_pathbuf, (long)&pst, AT_SYMLINK_NOFOLLOW);
            if (prc == 0 && (pst.st_mode & S_IFMT) == S_IFLNK) {
                write_str(2, "ERR symlink parent escape\n");
                return 3;
            }
        }
    }
    if (!join_path(dest_dir, dlen, rel, rlen, g_pathbuf, MAX_PATH_BYTES)) return 4;
    struct linux_stat st;
    long rc = sc4(SYS_newfstatat, AT_FDCWD, (long)g_pathbuf, (long)&st, AT_SYMLINK_NOFOLLOW);
    if (rc < 0) {
        if (rc == -ENOENT) {
            write_str(1, "{\"status\":\"PASS\",\"mode\":\"check-no-symlink\",\"exists\":false}\n");
            return 0;
        }
        write_str(2, "ERR stat failed\n");
        return 5;
    }
    if ((st.st_mode & S_IFMT) != S_IFREG) {
        write_str(2, "ERR refusing symlink or non-regular file\n");
        return 3;
    }
    write_str(1, "{\"status\":\"PASS\",\"mode\":\"check-no-symlink\",\"exists\":true}\n");
    return 0;
}

static int mode_check_index(const char *idx_path, const char *exp_hex) {
    if (!is_lower_hex64(exp_hex, my_strlen(exp_hex))) {
        write_str(2, "ERR invalid expected sha256\n");
        return 4;
    }
    char actual[65];
    int rc = inspect_and_hash_nofollow(idx_path, actual);
    if (rc == -1) {
        write_str(2, "ERR refusing symlink or non-regular index\n");
        return 3;
    }
    if (rc != 0) {
        write_str(2, "ERR index missing or unreadable\n");
        return 5;
    }
    if (!my_memeq(actual, exp_hex, 64)) {
        write_str(2, "ERR index modified during integration\n");
        return 6;
    }
    write_str(1, "{\"status\":\"PASS\",\"mode\":\"check-index\",\"sha256\":\"");
    write_str(1, actual);
    write_str(1, "\"}\n");
    return 0;
}

static int mode_preflight(const char *dest_dir, const char *plan_path) {
    size_t plen = 0;
    if (!read_all(plan_path, g_plan, MAX_PLAN_BYTES, &plen)) {
        write_str(2, "ERR plan read failed\n");
        return 1;
    }
    size_t dlen = my_strlen(dest_dir);
    uint64_t files = 0, apply_cnt = 0, skip_cnt = 0;
    size_t pos = 0;

    while (pos < plen) {
        size_t eol = pos;
        while (eol < plen && g_plan[eol] != '\n') eol++;
        size_t llen = eol - pos;
        const char *line = (const char *)(g_plan + pos);
        pos = (eol < plen) ? (eol + 1) : plen;
        if (llen == 0) continue;

        size_t t1 = llen, t2 = llen;
        for (size_t i = 0; i < llen; i++) {
            if (line[i] == '\t') {
                if (t1 == llen) t1 = i;
                else { t2 = i; break; }
            }
        }
        if (t1 == llen || t2 == llen || t1 == 0) {
            write_str(2, "ERR malformed plan line\n");
            return 4;
        }
        const char *rel = line;
        size_t rlen = t1;
        const char *base_hex = line + t1 + 1;
        size_t blen = t2 - t1 - 1;
        const char *cand_hex = line + t2 + 1;
        size_t clen = llen - t2 - 1;

        if (!is_safe_relpath(rel, rlen)) {
            write_str(2, "ERR path escapes destination\n");
            return 4;
        }
        int base_is_none = is_none_token(base_hex, blen);
        if (!base_is_none && !is_lower_hex64(base_hex, blen)) {
            write_str(2, "ERR invalid baseline sha256\n");
            return 4;
        }
        if (!is_lower_hex64(cand_hex, clen)) {
            write_str(2, "ERR invalid candidate sha256\n");
            return 4;
        }

        /* Reject symlink parents */
        for (size_t i = 0; i < rlen; i++) {
            if (rel[i] == '/') {
                if (!join_path(dest_dir, dlen, rel, i, g_pathbuf, MAX_PATH_BYTES)) return 4;
                struct linux_stat pst;
                long prc = sc4(SYS_newfstatat, AT_FDCWD, (long)g_pathbuf, (long)&pst, AT_SYMLINK_NOFOLLOW);
                if (prc == 0 && (pst.st_mode & S_IFMT) == S_IFLNK) {
                    write_str(2, "ERR symlink parent escape: ");
                    write_bytes(2, rel, rlen);
                    write_str(2, "\n");
                    return 3;
                }
            }
        }

        if (!join_path(dest_dir, dlen, rel, rlen, g_pathbuf, MAX_PATH_BYTES)) return 4;
        char actual[65];
        int rc = inspect_and_hash_nofollow(g_pathbuf, actual);
        if (rc == -1) {
            write_str(2, "ERR refusing symlink or non-regular file: ");
            write_bytes(2, rel, rlen);
            write_str(2, "\n");
            return 3;
        }
        if (rc == -2) {
            write_str(2, "ERR io error reading: ");
            write_bytes(2, rel, rlen);
            write_str(2, "\n");
            return 5;
        }

        int matches_cand = (rc == 0 && my_memeq(actual, cand_hex, 64));
        int matches_base = (rc == 1 && base_is_none) || (rc == 0 && !base_is_none && my_memeq(actual, base_hex, 64));
        if (!matches_cand && !matches_base) {
            write_str(2, "ERR concurrent/unclaimed change: ");
            write_bytes(2, rel, rlen);
            write_str(2, "\n");
            return 6;
        }
        if (matches_cand) skip_cnt++;
        else apply_cnt++;
        files++;
    }

    write_str(1, "{\"status\":\"PASS\",\"mode\":\"preflight\",\"files\":");
    write_u64(1, files);
    write_str(1, ",\"apply\":");
    write_u64(1, apply_cnt);
    write_str(1, ",\"skip\":");
    write_u64(1, skip_cnt);
    write_str(1, "}\n");
    return 0;
}

__attribute__((used)) static int c_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "ERR usage: native_integration_guard_checker.elf --check-no-symlink|--check-index|--preflight ...\n");
        return 1;
    }
    if (my_streq(argv[1], "--check-no-symlink")) {
        if (argc != 4) return 1;
        return mode_check_no_symlink(argv[2], argv[3]);
    }
    if (my_streq(argv[1], "--check-index")) {
        if (argc != 4) return 1;
        return mode_check_index(argv[2], argv[3]);
    }
    if (my_streq(argv[1], "--preflight")) {
        if (argc != 4) return 1;
        return mode_preflight(argv[2], argv[3]);
    }
    write_str(2, "ERR unknown mode\n");
    return 1;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "mov (%rsp), %rdi\n"
        "lea 8(%rsp), %rsi\n"
        "and $-16, %rsp\n"
        "call c_main\n"
        "mov %eax, %edi\n"
        "mov $60, %eax\n"
        "syscall\n"
    );
}
