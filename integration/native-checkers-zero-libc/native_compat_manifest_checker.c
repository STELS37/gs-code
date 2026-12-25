/*
 * Standalone zero-libc ELF64 live-compatibility manifest, containment &
 * additive-overlay guard verifier for
 * integration/native-source-context/check-live-compatibility.mjs
 *
 * Modes:
 *   --check-paths <live> <capture> <own>
 *       Rejects capture == live, capture under live/, capture == own, capture under own/.
 *   --check-overlay <dir>
 *       Rejects if any of the 7 additive native-source-context overlay paths exists under <dir>.
 *   --verify-manifest <live_dir> <manifest.tsv>
 *       Reads sorted, unique "<relpath>\t<sha256>" entries, rejects traversal ("..", leading '/'),
 *       streaming-hashes <live_dir>/<relpath> (torn-capture detection), and emits exact canonical
 *       snapshotIdentity = sha256(JSON.stringify(entries)).
 *
 * Freestanding x86_64 Linux (-ffreestanding -nostdlib -nostartfiles).
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,json,crypto}.s
 */

#include <stdint.h>
#include <stddef.h>

#define SYS_read      0
#define SYS_write     1
#define SYS_close     3
#define SYS_fstat     5
#define SYS_openat    257
#define SYS_faccessat 269

#define AT_FDCWD   (-100)
#define O_RDONLY   0
#define O_NOFOLLOW 0400000
#define O_CLOEXEC  02000000
#define S_IFMT     0170000
#define S_IFREG    0100000
#define F_OK       0

static int has_dotdot_seg(const char *p) {
    if (!p || !p[0]) return 1;
    for (size_t i = 0; p[i]; i++) {
        if ((i == 0 || p[i - 1] == '/') && p[i] == '.' && p[i + 1] == '.' &&
            (p[i + 2] == '/' || p[i + 2] == '\0')) {
            return 1;
        }
    }
    return 0;
}

#define MAX_MANIFEST_BYTES (1024 * 1024)
#define MAX_PATH_BYTES     4096
#define READ_CHUNK         65536

static uint8_t g_manifest[MAX_MANIFEST_BYTES];
static uint8_t g_chunk[READ_CHUNK];
static char    g_pathbuf[MAX_PATH_BYTES];
static char    g_prev_key[MAX_PATH_BYTES];

static const char *const OVERLAY_PATHS[7] = {
    "src/selfhost/source-context.gs",
    "src/native-source-context.mjs",
    "src/native-source-context-linux.mjs",
    "test/native-source-context.test.mjs",
    "test/native-source-context-machine.test.mjs",
    "scripts/build-native-source-context.mjs",
    "scripts/native-source-context.mjs"
};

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

static int my_strcmp_len(const char *a, size_t alen, const char *b, size_t blen) {
    size_t m = alen < blen ? alen : blen;
    for (size_t i = 0; i < m; i++) {
        uint8_t ca = (uint8_t)a[i];
        uint8_t cb = (uint8_t)b[i];
        if (ca != cb) return (ca < cb) ? -1 : 1;
    }
    if (alen == blen) return 0;
    return (alen < blen) ? -1 : 1;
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

/* Streaming SHA-256 */
static const uint32_t K256[64] = {
    0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
    0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
    0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
    0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
    0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
    0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
    0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
    0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffau,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
};

static uint32_t ror32(uint32_t x, uint32_t n) {
    return (x >> n) | (x << (32u - n));
}

struct Sha256 {
    uint32_t h[8];
    uint8_t  block[64];
    size_t   blen;
    uint64_t total_bits;
};

static void sha256_init(struct Sha256 *s) {
    s->h[0]=0x6a09e667u; s->h[1]=0xbb67ae85u; s->h[2]=0x3c6ef372u; s->h[3]=0xa54ff53au;
    s->h[4]=0x510e527fu; s->h[5]=0x9b05688cu; s->h[6]=0x1f83d9abu; s->h[7]=0x5be0cd19u;
    s->blen = 0;
    s->total_bits = 0;
}

static void sha256_compress(struct Sha256 *s, const uint8_t *p) {
    uint32_t w[64];
    for (int i = 0; i < 16; i++) {
        w[i] = ((uint32_t)p[i*4] << 24) | ((uint32_t)p[i*4+1] << 16) |
               ((uint32_t)p[i*4+2] << 8) | (uint32_t)p[i*4+3];
    }
    for (int i = 16; i < 64; i++) {
        uint32_t s0 = ror32(w[i-15], 7) ^ ror32(w[i-15], 18) ^ (w[i-15] >> 3);
        uint32_t s1 = ror32(w[i-2], 17) ^ ror32(w[i-2], 19) ^ (w[i-2] >> 10);
        w[i] = w[i-16] + s0 + w[i-7] + s1;
    }
    uint32_t a=s->h[0], b=s->h[1], c=s->h[2], d=s->h[3];
    uint32_t e=s->h[4], f=s->h[5], g=s->h[6], h=s->h[7];
    for (int i = 0; i < 64; i++) {
        uint32_t S1 = ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25);
        uint32_t ch = (e & f) ^ ((~e) & g);
        uint32_t t1 = h + S1 + ch + K256[i] + w[i];
        uint32_t S0 = ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22);
        uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
        uint32_t t2 = S0 + maj;
        h = g; g = f; f = e; e = d + t1;
        d = c; c = b; b = a; a = t1 + t2;
    }
    s->h[0]+=a; s->h[1]+=b; s->h[2]+=c; s->h[3]+=d;
    s->h[4]+=e; s->h[5]+=f; s->h[6]+=g; s->h[7]+=h;
}

static void sha256_update(struct Sha256 *s, const void *data, size_t len) {
    const uint8_t *p = (const uint8_t *)data;
    s->total_bits += (uint64_t)len * 8u;
    while (len > 0) {
        size_t take = 64 - s->blen;
        if (take > len) take = len;
        my_memcpy(s->block + s->blen, p, take);
        s->blen += take;
        p += take;
        len -= take;
        if (s->blen == 64) {
            sha256_compress(s, s->block);
            s->blen = 0;
        }
    }
}

static void sha256_final_hex(struct Sha256 *s, char out[65]) {
    size_t rem = s->blen;
    s->block[rem++] = 0x80;
    if (rem > 56) {
        while (rem < 64) s->block[rem++] = 0;
        sha256_compress(s, s->block);
        rem = 0;
    }
    while (rem < 56) s->block[rem++] = 0;
    for (int j = 0; j < 8; j++) {
        s->block[56 + j] = (uint8_t)(s->total_bits >> (56 - j * 8));
    }
    sha256_compress(s, s->block);
    static const char HEX[] = "0123456789abcdef";
    for (int j = 0; j < 8; j++) {
        uint32_t v = s->h[j];
        out[j*8 + 0] = HEX[(v >> 28) & 0xf];
        out[j*8 + 1] = HEX[(v >> 24) & 0xf];
        out[j*8 + 2] = HEX[(v >> 20) & 0xf];
        out[j*8 + 3] = HEX[(v >> 16) & 0xf];
        out[j*8 + 4] = HEX[(v >> 12) & 0xf];
        out[j*8 + 5] = HEX[(v >> 8)  & 0xf];
        out[j*8 + 6] = HEX[(v >> 4)  & 0xf];
        out[j*8 + 7] = HEX[v & 0xf];
    }
    out[64] = '\0';
}

static void sha256_update_json_str(struct Sha256 *s, const char *str, size_t len) {
    sha256_update(s, "\"", 1);
    for (size_t i = 0; i < len; i++) {
        uint8_t c = (uint8_t)str[i];
        if (c == '"' || c == '\\') {
            char esc[2] = {'\\', (char)c};
            sha256_update(s, esc, 2);
        } else {
            sha256_update(s, &c, 1);
        }
    }
    sha256_update(s, "\"", 1);
}

static size_t trim_trailing_slash(const char *s) {
    size_t n = my_strlen(s);
    while (n > 1 && s[n - 1] == '/') n--;
    return n;
}

static int path_is_same_or_under(const char *cap, const char *base) {
    size_t clen = trim_trailing_slash(cap);
    size_t blen = trim_trailing_slash(base);
    if (clen == blen && my_strcmp_len(cap, clen, base, blen) == 0) return 1;
    if (blen == 1 && base[0] == '/') return 1;
    if (clen > blen && my_strcmp_len(cap, blen, base, blen) == 0 && cap[blen] == '/') return 1;
    return 0;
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

static int is_safe_relpath(const char *rel, size_t rlen) {
    if (rlen == 0 || rel[0] == '/') return 0;
    size_t i = 0;
    while (i < rlen) {
        size_t start = i;
        while (i < rlen && rel[i] != '/') i++;
        size_t seg_len = i - start;
        if (seg_len == 0) return 0;
        if (seg_len == 2 && rel[start] == '.' && rel[start + 1] == '.') return 0;
        if (seg_len == 1 && rel[start] == '.') return 0;
        if (i < rlen) i++;
    }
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

static int sha256_file_hex(const char *path, char out[65]) {
    if (has_dotdot_seg(path)) return 0;
    long fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return 0;
    uint8_t stbuf[144];
    for (int i = 0; i < 144; i++) stbuf[i] = 0;
    if (sc3(SYS_fstat, fd, (long)stbuf, 0) < 0) { sc1(SYS_close, fd); return 0; }
    uint32_t st_mode = (uint32_t)stbuf[24] | ((uint32_t)stbuf[25] << 8) | ((uint32_t)stbuf[26] << 16) | ((uint32_t)stbuf[27] << 24);
    if ((st_mode & S_IFMT) != S_IFREG) { sc1(SYS_close, fd); return 0; }
    struct Sha256 s;
    sha256_init(&s);
    for (;;) {
        long n = sc3(SYS_read, fd, (long)g_chunk, READ_CHUNK);
        if (n < 0) {
            sc1(SYS_close, fd);
            return 0;
        }
        if (n == 0) break;
        sha256_update(&s, g_chunk, (size_t)n);
    }
    sc1(SYS_close, fd);
    sha256_final_hex(&s, out);
    return 1;
}

static int read_all(const char *path, uint8_t *buf, size_t cap, size_t *out_len) {
    long fd;
    int close_it = 0;
    if (my_streq(path, "-")) {
        fd = 0;
    } else {
        if (has_dotdot_seg(path)) return 0;
        fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
        if (fd < 0) return 0;
        uint8_t stbuf[144];
        for (int i = 0; i < 144; i++) stbuf[i] = 0;
        if (sc3(SYS_fstat, fd, (long)stbuf, 0) < 0) { sc1(SYS_close, fd); return 0; }
        uint32_t st_mode = (uint32_t)stbuf[24] | ((uint32_t)stbuf[25] << 8) | ((uint32_t)stbuf[26] << 16) | ((uint32_t)stbuf[27] << 24);
        if ((st_mode & S_IFMT) != S_IFREG) { sc1(SYS_close, fd); return 0; }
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

static int mode_check_paths(const char *live, const char *capture, const char *own) {
    if (path_is_same_or_under(capture, live)) {
        write_str(2, "ERR capture inside or equal to live checkout\n");
        return 2;
    }
    if (path_is_same_or_under(capture, own)) {
        write_str(2, "ERR capture inside or equal to feature checkout\n");
        return 2;
    }
    write_str(1, "{\"status\":\"PASS\",\"mode\":\"check-paths\"}\n");
    return 0;
}

static int mode_check_overlay(const char *dir) {
    size_t dlen = my_strlen(dir);
    for (int i = 0; i < 7; i++) {
        size_t rlen = my_strlen(OVERLAY_PATHS[i]);
        if (!join_path(dir, dlen, OVERLAY_PATHS[i], rlen, g_pathbuf, MAX_PATH_BYTES)) {
            write_str(2, "ERR path too long\n");
            return 1;
        }
        long rc = sc4(SYS_faccessat, AT_FDCWD, (long)g_pathbuf, F_OK, 0);
        if (rc == 0) {
            write_str(2, "ERR overlay collision: ");
            write_str(2, OVERLAY_PATHS[i]);
            write_str(2, "\n");
            return 3;
        }
    }
    write_str(1, "{\"status\":\"PASS\",\"mode\":\"check-overlay\",\"checked\":7}\n");
    return 0;
}

static int mode_verify_manifest(const char *live_dir, const char *manifest_path) {
    size_t mlen = 0;
    if (!read_all(manifest_path, g_manifest, MAX_MANIFEST_BYTES, &mlen)) {
        write_str(2, "ERR manifest read failed\n");
        return 1;
    }
    size_t dlen = my_strlen(live_dir);
    struct Sha256 id_hash;
    sha256_init(&id_hash);
    sha256_update(&id_hash, "[", 1);

    uint64_t count = 0;
    size_t prev_len = 0;
    int has_prev = 0;
    size_t pos = 0;

    while (pos < mlen) {
        size_t eol = pos;
        while (eol < mlen && g_manifest[eol] != '\n') eol++;
        size_t llen = eol - pos;
        const char *line = (const char *)(g_manifest + pos);
        pos = (eol < mlen) ? (eol + 1) : mlen;

        if (llen == 0) continue;

        /* split on single tab */
        size_t tab = llen;
        for (size_t i = 0; i < llen; i++) {
            if (line[i] == '\t') {
                tab = i;
                break;
            }
        }
        if (tab == llen || tab == 0) {
            write_str(2, "ERR malformed manifest line\n");
            return 4;
        }
        const char *key = line;
        size_t klen = tab;
        const char *exp_hex = line + tab + 1;
        size_t hlen = llen - tab - 1;

        if (!is_safe_relpath(key, klen)) {
            write_str(2, "ERR unsafe relpath in manifest\n");
            return 4;
        }
        if (!is_lower_hex64(exp_hex, hlen)) {
            write_str(2, "ERR invalid sha256 in manifest\n");
            return 4;
        }
        if (has_prev) {
            if (my_strcmp_len(g_prev_key, prev_len, key, klen) >= 0) {
                write_str(2, "ERR manifest keys not strictly sorted/unique\n");
                return 4;
            }
        }
        if (klen >= MAX_PATH_BYTES) {
            write_str(2, "ERR manifest key too long\n");
            return 4;
        }
        my_memcpy(g_prev_key, key, klen);
        prev_len = klen;
        has_prev = 1;

        if (!join_path(live_dir, dlen, key, klen, g_pathbuf, MAX_PATH_BYTES)) {
            write_str(2, "ERR joined path too long\n");
            return 4;
        }
        char actual[65];
        if (!sha256_file_hex(g_pathbuf, actual)) {
            write_str(2, "ERR missing source file: ");
            write_bytes(2, key, klen);
            write_str(2, "\n");
            return 5;
        }
        if (my_strcmp_len(actual, 64, exp_hex, 64) != 0) {
            write_str(2, "ERR digest drift (torn capture): ");
            write_bytes(2, key, klen);
            write_str(2, "\n");
            return 6;
        }

        if (count > 0) sha256_update(&id_hash, ",", 1);
        sha256_update(&id_hash, "[", 1);
        sha256_update_json_str(&id_hash, key, klen);
        sha256_update(&id_hash, ",", 1);
        sha256_update_json_str(&id_hash, actual, 64);
        sha256_update(&id_hash, "]", 1);
        count++;
    }

    sha256_update(&id_hash, "]", 1);
    char snap_hex[65];
    sha256_final_hex(&id_hash, snap_hex);

    write_str(1, "{\"status\":\"PASS\",\"mode\":\"verify-manifest\",\"files\":");
    write_u64(1, count);
    write_str(1, ",\"snapshotIdentity\":\"");
    write_str(1, snap_hex);
    write_str(1, "\"}\n");
    return 0;
}

__attribute__((used)) static int c_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "ERR usage: native_compat_manifest_checker.elf --check-paths|--check-overlay|--verify-manifest ...\n");
        return 1;
    }
    if (my_streq(argv[1], "--check-paths")) {
        if (argc != 5) {
            write_str(2, "ERR usage: --check-paths <live> <capture> <own>\n");
            return 1;
        }
        return mode_check_paths(argv[2], argv[3], argv[4]);
    }
    if (my_streq(argv[1], "--check-overlay")) {
        if (argc != 3) {
            write_str(2, "ERR usage: --check-overlay <dir>\n");
            return 1;
        }
        return mode_check_overlay(argv[2]);
    }
    if (my_streq(argv[1], "--verify-manifest")) {
        if (argc != 4) {
            write_str(2, "ERR usage: --verify-manifest <live_dir> <manifest.tsv|->\n");
            return 1;
        }
        return mode_verify_manifest(argv[2], argv[3]);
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
