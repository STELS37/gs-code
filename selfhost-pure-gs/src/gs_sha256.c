/* Zero-libc static x86-64 ELF64 FIPS 180-4 SHA-256 utility (gs_sha256.elf)
 * Supports: stdin (no args or "-"), multiple file args, and -c [--quiet] SHA256SUMS check.
 * Syscalls only: read(0), write(1), close(3), exit(60), openat(257).
 */
typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long long u64;
typedef long long i64;

static inline i64 sys_read(int fd, void *buf, u64 len) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(0), "D"(fd), "S"(buf), "d"(len) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sys_write(int fd, const void *buf, u64 len) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(1), "D"(fd), "S"(buf), "d"(len) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sys_openat(int dfd, const char *path, int flags, int mode) {
    i64 r;
    register int r10 __asm__("r10") = mode;
    __asm__ volatile("syscall" : "=a"(r) : "a"(257), "D"(dfd), "S"(path), "d"(flags), "r"(r10) : "rcx", "r11", "memory");
    return r;
}
static inline i64 sys_close(int fd) {
    i64 r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(3), "D"(fd) : "rcx", "r11", "memory");
    return r;
}
static inline __attribute__((noreturn)) void sys_exit(int code) {
    __asm__ volatile("syscall" : : "a"(60), "D"(code) : "rcx", "r11");
    __builtin_unreachable();
}

static u64 str_len(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}
static int str_eq(const char *a, const char *b) {
    while (*a && *a == *b) { a++; b++; }
    return *a == *b;
}
static void write_all(int fd, const void *buf, u64 len) {
    const u8 *p = (const u8 *)buf;
    while (len > 0) {
        i64 w = sys_write(fd, p, len);
        if (w <= 0) sys_exit(1);
        p += w;
        len -= (u64)w;
    }
}

static const u32 K[64] = {
    0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
    0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
    0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
    0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
    0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
    0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
    0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
    0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffau,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
};

struct sha256_ctx {
    u32 h[8];
    u64 bytes;
    u32 buflen;
    u8 buf[64];
};

static inline u32 rotr(u32 x, u32 n) { return (x >> n) | (x << (32u - n)); }

static void sha256_init(struct sha256_ctx *c) {
    c->h[0] = 0x6a09e667u; c->h[1] = 0xbb67ae85u;
    c->h[2] = 0x3c6ef372u; c->h[3] = 0xa54ff53au;
    c->h[4] = 0x510e527fu; c->h[5] = 0x9b05688cu;
    c->h[6] = 0x1f83d9abu; c->h[7] = 0x5be0cd19u;
    c->bytes = 0;
    c->buflen = 0;
}

static void sha256_block(struct sha256_ctx *c, const u8 *p) {
    u32 w[64];
    for (int i = 0; i < 16; i++) {
        w[i] = ((u32)p[i*4] << 24) | ((u32)p[i*4+1] << 16) | ((u32)p[i*4+2] << 8) | (u32)p[i*4+3];
    }
    for (int i = 16; i < 64; i++) {
        u32 s0 = rotr(w[i-15], 7) ^ rotr(w[i-15], 18) ^ (w[i-15] >> 3);
        u32 s1 = rotr(w[i-2], 17) ^ rotr(w[i-2], 19) ^ (w[i-2] >> 10);
        w[i] = w[i-16] + s0 + w[i-7] + s1;
    }
    u32 a = c->h[0], b = c->h[1], cc = c->h[2], d = c->h[3];
    u32 e = c->h[4], f = c->h[5], g = c->h[6], h = c->h[7];
    for (int i = 0; i < 64; i++) {
        u32 S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        u32 ch = (e & f) ^ ((~e) & g);
        u32 t1 = h + S1 + ch + K[i] + w[i];
        u32 S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        u32 maj = (a & b) ^ (a & cc) ^ (b & cc);
        u32 t2 = S0 + maj;
        h = g; g = f; f = e; e = d + t1;
        d = cc; cc = b; b = a; a = t1 + t2;
    }
    c->h[0] += a; c->h[1] += b; c->h[2] += cc; c->h[3] += d;
    c->h[4] += e; c->h[5] += f; c->h[6] += g; c->h[7] += h;
}

static void sha256_update(struct sha256_ctx *c, const u8 *data, u64 len) {
    c->bytes += len;
    if (c->buflen > 0) {
        u32 take = 64u - c->buflen;
        if (len < take) take = (u32)len;
        for (u32 i = 0; i < take; i++) c->buf[c->buflen + i] = data[i];
        c->buflen += take;
        data += take;
        len -= take;
        if (c->buflen == 64u) {
            sha256_block(c, c->buf);
            c->buflen = 0;
        }
        if (len == 0) return;
    }
    while (len >= 64u) {
        sha256_block(c, data);
        data += 64u;
        len -= 64u;
    }
    for (u64 i = 0; i < len; i++) c->buf[i] = data[i];
    c->buflen = (u32)len;
}

static void sha256_final_hex(struct sha256_ctx *c, char out[65]) {
    u64 bits = c->bytes * 8u;
    u8 pad = 0x80u;
    sha256_update(c, &pad, 1);
    u8 zero = 0;
    while (c->buflen != 56u) sha256_update(c, &zero, 1);
    u8 lenb[8];
    for (int i = 0; i < 8; i++) lenb[7 - i] = (u8)(bits >> (i * 8));
    c->bytes -= (u64)(64 - c->buflen);
    for (int i = 0; i < 8; i++) c->buf[56 + i] = lenb[i];
    sha256_block(c, c->buf);
    static const char hx[] = "0123456789abcdef";
    for (int i = 0; i < 8; i++) {
        u32 v = c->h[i];
        out[i*8 + 0] = hx[(v >> 28) & 15];
        out[i*8 + 1] = hx[(v >> 24) & 15];
        out[i*8 + 2] = hx[(v >> 20) & 15];
        out[i*8 + 3] = hx[(v >> 16) & 15];
        out[i*8 + 4] = hx[(v >> 12) & 15];
        out[i*8 + 5] = hx[(v >> 8) & 15];
        out[i*8 + 6] = hx[(v >> 4) & 15];
        out[i*8 + 7] = hx[v & 15];
    }
    out[64] = 0;
}

static u8 io_buf[32768];
static u8 line_buf[65536];

static int hash_fd(int fd, char hex[65]) {
    struct sha256_ctx ctx;
    sha256_init(&ctx);
    for (;;) {
        i64 n = sys_read(fd, io_buf, sizeof(io_buf));
        if (n < 0) return -1;
        if (n == 0) break;
        sha256_update(&ctx, io_buf, (u64)n);
    }
    sha256_final_hex(&ctx, hex);
    return 0;
}

static int hash_path(const char *path, char hex[65]) {
    if (str_eq(path, "-")) return hash_fd(0, hex);
    i64 fd = sys_openat(-100 /* AT_FDCWD */, path, 0400000 | 02000000 /* O_RDONLY|O_NOFOLLOW|O_CLOEXEC */, 0);
    if (fd < 0) return -1;
    int rc = hash_fd((int)fd, hex);
    sys_close((int)fd);
    return rc;
}

static int print_hash(const char *path) {
    char hex[65];
    if (hash_path(path, hex) != 0) return 1;
    write_all(1, hex, 64);
    write_all(1, "  ", 2);
    write_all(1, path, str_len(path));
    write_all(1, "\n", 1);
    return 0;
}

static int check_file(const char *sumfile, int quiet) {
    i64 fd = str_eq(sumfile, "-") ? 0 : sys_openat(-100, sumfile, 0400000 | 02000000, 0);
    if (fd < 0) return 1;
    u64 used = 0;
    int rc = 0, lines = 0;
    for (;;) {
        i64 n = sys_read((int)fd, line_buf + used, sizeof(line_buf) - 1 - used);
        if (n < 0) { rc = 1; break; }
        used += (u64)n;
        u64 start = 0;
        for (u64 i = 0; i < used; i++) {
            if (line_buf[i] == '\n' || (n == 0 && i == used - 1)) {
                u64 end = (line_buf[i] == '\n') ? i : i + 1;
                if (end > start) {
                    line_buf[end] = 0;
                    char *ln = (char *)(line_buf + start);
                    if (end - start >= 66 && (ln[64] == ' ' && (ln[65] == ' ' || ln[65] == '*'))) {
                        ln[64] = 0;
                        const char *target = ln + 66;
                        char got[65];
                        lines++;
                        if (hash_path(target, got) != 0 || !str_eq(got, ln)) {
                            rc = 1;
                            if (!quiet) {
                                write_all(1, target, str_len(target));
                                write_all(1, ": FAILED\n", 9);
                            }
                        } else if (!quiet) {
                            write_all(1, target, str_len(target));
                            write_all(1, ": OK\n", 5);
                        }
                    }
                }
                start = i + 1;
            }
        }
        if (start > 0 && start < used) {
            for (u64 i = start; i < used; i++) line_buf[i - start] = line_buf[i];
            used -= start;
        } else if (start == used) {
            used = 0;
        }
        if (n == 0) break;
    }
    if (fd != 0) sys_close((int)fd);
    if (lines == 0) rc = 1;
    return rc;
}

int gs_main(int argc, char **argv) {
    int check = 0, quiet = 0, first = 1;
    while (first < argc && argv[first][0] == '-' && argv[first][1] != 0) {
        if (str_eq(argv[first], "-c") || str_eq(argv[first], "--check")) { check = 1; first++; }
        else if (str_eq(argv[first], "--quiet") || str_eq(argv[first], "-q")) { quiet = 1; first++; }
        else if (str_eq(argv[first], "--")) { first++; break; }
        else break;
    }
    if (check) {
        if (first >= argc) return check_file("-", quiet);
        int rc = 0;
        for (int i = first; i < argc; i++) {
            if (check_file(argv[i], quiet) != 0) rc = 1;
        }
        return rc;
    }
    if (first >= argc) return print_hash("-");
    int rc = 0;
    for (int i = first; i < argc; i++) {
        if (print_hash(argv[i]) != 0) rc = 1;
    }
    return rc;
}

__asm__(
    ".text\n"
    ".global _start\n"
    "_start:\n"
    "  mov (%rsp), %rdi\n"
    "  lea 8(%rsp), %rsi\n"
    "  and $-16, %rsp\n"
    "  call gs_main\n"
    "  mov %eax, %edi\n"
    "  mov $60, %eax\n"
    "  syscall\n"
);
