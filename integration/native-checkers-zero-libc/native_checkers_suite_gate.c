/*
 * Standalone zero-libc ELF64 unified acceptance gate for
 * integration/native-checkers-zero-libc/
 *
 * Verifies against <dir> (default "."):
 *   1. <dir>/SHA256SUMS exists, is a regular non-symlink file, and every line
 *      has a valid lowercase 64-hex SHA-256 and safe relative path.
 *   2. Every listed file is a regular non-symlink file (O_NOFOLLOW) whose
 *      streaming SHA-256 matches the manifest exactly.
 *   3. Every listed "*.elf" binary is a valid ELF64 x86_64 executable with
 *      PT_INTERP == 0 and PT_DYNAMIC == 0 (strict zero-libc static proof).
 *   4. Optional "--expect-entries N" and "--expect-elfs M" assertions.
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

#define AT_FDCWD            (-100)
#define AT_SYMLINK_NOFOLLOW 0x100
#define O_RDONLY            0
#define O_NOFOLLOW          0x20000

#define S_IFMT   0170000
#define S_IFREG  0100000
#define S_IFLNK  0120000
#define ELOOP    40

#define PT_DYNAMIC 2
#define PT_INTERP  3
#define EM_X86_64  62

#define MAX_MANIFEST_BYTES (1024 * 1024)
#define MAX_PATH_BYTES     4096
#define READ_CHUNK         65536
#define ELF_HDR_BUF        4096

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

static uint8_t g_manifest[MAX_MANIFEST_BYTES];
static uint8_t g_chunk[READ_CHUNK];
static uint8_t g_elfhdr[ELF_HDR_BUF];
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

static int parse_u64_str(const char *s, uint64_t *out) {
    if (!s[0]) return 0;
    uint64_t v = 0;
    for (size_t i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        uint64_t d = (uint64_t)(s[i] - '0');
        if (v > (UINT64_MAX - d) / 10) return 0;
        v = v * 10 + d;
    }
    *out = v;
    return 1;
}

static uint16_t rd16(const uint8_t *p) {
    return (uint16_t)((uint16_t)p[0] | ((uint16_t)p[1] << 8));
}
static uint32_t rd32(const uint8_t *p) {
    return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}
static uint64_t rd64(const uint8_t *p) {
    return (uint64_t)rd32(p) | ((uint64_t)rd32(p + 4) << 32);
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

static int is_lower_hex64(const char *s, size_t len) {
    if (len != 64) return 0;
    for (size_t i = 0; i < 64; i++) {
        char c = s[i];
        if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f'))) return 0;
    }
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
        if (seg_len == 1 && rel[start] == '.') return 0;
        if (seg_len == 2 && rel[start] == '.' && rel[start + 1] == '.') return 0;
        if (i < rlen) i++;
    }
    return 1;
}

static int ends_with_elf(const char *s, size_t len) {
    return (len >= 4 && my_memeq(s + len - 4, ".elf", 4));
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

/* Returns 0=ok, 3=symlink/non-regular, 4=missing/io, 5=bad ELF64/interp/dyn */
static int verify_entry(const char *path, const char *exp_hex, int is_elf,
                        uint64_t *out_interp, uint64_t *out_dyn) {
    struct linux_stat st;
    long rc = sc4(SYS_newfstatat, AT_FDCWD, (long)path, (long)&st, AT_SYMLINK_NOFOLLOW);
    if (rc < 0) return 4;
    if ((st.st_mode & S_IFMT) != S_IFREG) return 3;

    long fd = sc4(SYS_openat, AT_FDCWD, (long)path, O_RDONLY | O_NOFOLLOW, 0);
    if (fd < 0) return (fd == -ELOOP) ? 3 : 4;

    struct Sha256 s;
    sha256_init(&s);
    size_t hdr_have = 0;
    for (;;) {
        long n = sc3(SYS_read, fd, (long)g_chunk, READ_CHUNK);
        if (n < 0) {
            sc1(SYS_close, fd);
            return 4;
        }
        if (n == 0) break;
        if (is_elf && hdr_have < ELF_HDR_BUF) {
            size_t take = ELF_HDR_BUF - hdr_have;
            if (take > (size_t)n) take = (size_t)n;
            my_memcpy(g_elfhdr + hdr_have, g_chunk, take);
            hdr_have += take;
        }
        sha256_update(&s, g_chunk, (size_t)n);
    }
    sc1(SYS_close, fd);

    char actual[65];
    sha256_final_hex(&s, actual);
    if (!my_memeq(actual, exp_hex, 64)) return 4;

    if (is_elf) {
        if (hdr_have < 64) return 5;
        if (g_elfhdr[0] != 0x7f || g_elfhdr[1] != 'E' || g_elfhdr[2] != 'L' || g_elfhdr[3] != 'F') return 5;
        if (g_elfhdr[4] != 2 || g_elfhdr[5] != 1) return 5; /* ELF64 LE */
        if (rd16(g_elfhdr + 18) != EM_X86_64) return 5;
        uint64_t phoff = rd64(g_elfhdr + 32);
        uint16_t phentsize = rd16(g_elfhdr + 54);
        uint16_t phnum = rd16(g_elfhdr + 56);
        if (phentsize < 56 || phnum == 0) return 5;
        if (phoff + (uint64_t)phnum * (uint64_t)phentsize > hdr_have) return 5;
        for (uint16_t i = 0; i < phnum; i++) {
            uint32_t ptype = rd32(g_elfhdr + phoff + (uint64_t)i * phentsize);
            if (ptype == PT_INTERP) (*out_interp)++;
            if (ptype == PT_DYNAMIC) (*out_dyn)++;
        }
    }
    return 0;
}

__attribute__((used)) static int c_main(int argc, char **argv) {
    const char *dir = ".";
    int has_exp_entries = 0, has_exp_elfs = 0;
    uint64_t exp_entries = 0, exp_elfs = 0;

    for (int i = 1; i < argc; i++) {
        if (my_streq(argv[i], "--expect-entries")) {
            if (++i >= argc || !parse_u64_str(argv[i], &exp_entries)) return 1;
            has_exp_entries = 1;
        } else if (my_streq(argv[i], "--expect-elfs")) {
            if (++i >= argc || !parse_u64_str(argv[i], &exp_elfs)) return 1;
            has_exp_elfs = 1;
        } else if (argv[i][0] == '-') {
            write_str(2, "ERR unknown flag\n");
            return 1;
        } else {
            dir = argv[i];
        }
    }

    size_t dlen = my_strlen(dir);
    if (!join_path(dir, dlen, "SHA256SUMS", 10, g_pathbuf, MAX_PATH_BYTES)) return 1;

    struct linux_stat mst;
    if (sc4(SYS_newfstatat, AT_FDCWD, (long)g_pathbuf, (long)&mst, AT_SYMLINK_NOFOLLOW) < 0) {
        write_str(2, "ERR SHA256SUMS missing\n");
        return 1;
    }
    if ((mst.st_mode & S_IFMT) != S_IFREG) {
        write_str(2, "ERR SHA256SUMS is not a regular file\n");
        return 3;
    }
    long mfd = sc4(SYS_openat, AT_FDCWD, (long)g_pathbuf, O_RDONLY | O_NOFOLLOW, 0);
    if (mfd < 0) return (mfd == -ELOOP) ? 3 : 1;
    size_t mlen = 0;
    for (;;) {
        if (mlen >= MAX_MANIFEST_BYTES) {
            sc1(SYS_close, mfd);
            return 1;
        }
        long n = sc3(SYS_read, mfd, (long)(g_manifest + mlen), (long)(MAX_MANIFEST_BYTES - mlen));
        if (n < 0) {
            sc1(SYS_close, mfd);
            return 1;
        }
        if (n == 0) break;
        mlen += (size_t)n;
    }
    sc1(SYS_close, mfd);
    if (mlen == 0) {
        write_str(2, "ERR empty SHA256SUMS\n");
        return 1;
    }

    uint64_t entries = 0, elfs = 0, interp_cnt = 0, dyn_cnt = 0;
    size_t pos = 0;
    while (pos < mlen) {
        size_t eol = pos;
        while (eol < mlen && g_manifest[eol] != '\n') eol++;
        size_t llen = eol - pos;
        const char *line = (const char *)(g_manifest + pos);
        pos = (eol < mlen) ? (eol + 1) : mlen;
        if (llen == 0) continue;

        /* Format: "<64hex>  <path>" or "<64hex> *<path>" */
        if (llen < 67 || !is_lower_hex64(line, 64) || line[64] != ' ' || (line[65] != ' ' && line[65] != '*')) {
            write_str(2, "ERR malformed SHA256SUMS line\n");
            return 2;
        }
        const char *rel = line + 66;
        size_t rlen = llen - 66;
        if (!is_safe_relpath(rel, rlen)) {
            write_str(2, "ERR unsafe path in SHA256SUMS\n");
            return 2;
        }
        if (!join_path(dir, dlen, rel, rlen, g_pathbuf, MAX_PATH_BYTES)) return 2;

        int is_elf = ends_with_elf(rel, rlen);
        int rc = verify_entry(g_pathbuf, line, is_elf, &interp_cnt, &dyn_cnt);
        if (rc != 0) {
            write_str(2, "ERR failed entry: ");
            write_bytes(2, rel, rlen);
            write_str(2, "\n");
            return rc;
        }
        entries++;
        if (is_elf) elfs++;
    }

    if (entries == 0) return 1;
    if (interp_cnt != 0 || dyn_cnt != 0) {
        write_str(2, "ERR ELF64 not strictly zero-libc (INTERP/DYNAMIC present)\n");
        return 5;
    }
    if (has_exp_entries && entries != exp_entries) {
        write_str(2, "ERR entry count mismatch\n");
        return 4;
    }
    if (has_exp_elfs && elfs != exp_elfs) {
        write_str(2, "ERR elf count mismatch\n");
        return 4;
    }

    write_str(1, "{\"status\":\"PASS\",\"sha_entries\":");
    write_u64(1, entries);
    write_str(1, ",\"elf_count\":");
    write_u64(1, elfs);
    write_str(1, ",\"interp\":");
    write_u64(1, interp_cnt);
    write_str(1, ",\"dyn_sec\":");
    write_u64(1, dyn_cnt);
    write_str(1, "}\n");
    return 0;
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
