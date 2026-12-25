#include <stdint.h>

extern int64_t gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int gs_mem_eq(const void *a, const void *b, uint64_t len);

/* Unified zero-libc ELF64 acceptance gate for all 110 pure-GS core bundles
 * under selfhost-pure-gs/cores-bundle-1..110.
 *
 * For each bundle directory cores-bundle-<i> (i=1..110):
 *   1. Open & parse SHA256SUMS via direct Linux x86-64 syscalls (openat/read/close)
 *   2. Verify every listed file's FIPS 180-4 SHA-256 digest in memory
 *   3. For every .elf file:
 *      - Verify ELF64 ET_EXEC/EM_X86_64 LE header with PT_INTERP=0 and PT_DYNAMIC=0
 *      - Fork + execve(path, {path, "--selftest", NULL}, {NULL}) under empty envp
 *        and verify clean exit (no signal; rc==0 or rc==2)
 *
 * Exit codes:
 *   0   = PASS
 *   2   = usage / parse error
 *   30  = internal selftest failure
 *   191 = missing / unreadable bundle, SHA256SUMS, or listed file
 *   192 = ELF64 zero-libc header violation
 *   193 = SHA-256 digest mismatch
 *   194 = child execve / signal / unexpected exit code
 */

#define SYS_READ     0
#define SYS_CLOSE    3
#define SYS_FORK     57
#define SYS_EXECVE   59
#define SYS_WAIT4    61
#define SYS_EXITGRP  231
#define SYS_OPENAT   257
#define AT_FDCWD     (-100)
#define O_RDONLY     0

#define BUNDLE_COUNT 110u

static inline int64_t sc1(int64_t n, int64_t a1) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}

static inline int64_t sc3(int64_t n, int64_t a1, int64_t a2, int64_t a3) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}

static inline int64_t sc4(int64_t n, int64_t a1, int64_t a2, int64_t a3, int64_t a4) {
    int64_t r;
    register int64_t r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static inline int64_t sys_fork(void) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(SYS_FORK) : "rcx", "r11", "memory");
    return r;
}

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

static void write_u64(int64_t fd, uint64_t u) {
    char tmp[32], out[32];
    uint64_t k = 0, o = 0;
    if (u == 0) { out[o++] = '0'; (void)gs_sys_write_all(fd, out, o); return; }
    while (u > 0) { tmp[k++] = (char)('0' + (int)(u % 10u)); u /= 10u; }
    while (k > 0) out[o++] = tmp[--k];
    (void)gs_sys_write_all(fd, out, o);
}

static uint64_t u64_to_buf(uint64_t u, char *out) {
    char tmp[32];
    uint64_t k = 0, o = 0;
    if (u == 0) { out[0] = '0'; return 1u; }
    while (u > 0) { tmp[k++] = (char)('0' + (int)(u % 10u)); u /= 10u; }
    while (k > 0) out[o++] = tmp[--k];
    return o;
}

static int parse_u64(const char *s, uint64_t *out) {
    if (!s || !*s) return 0;
    uint64_t acc = 0;
    for (uint64_t i = 0; s[i]; i++) {
        char c = s[i];
        if (c < '0' || c > '9') return 0;
        uint64_t d = (uint64_t)(c - '0');
        if (acc > (((uint64_t)-1) - d) / 10u) return 0;
        acc = acc * 10u + d;
    }
    *out = acc;
    return 1;
}

static void bytes_to_hex(const uint8_t in[32], char out[65]) {
    static const char H[] = "0123456789abcdef";
    for (int i = 0; i < 32; i++) {
        out[i * 2 + 0] = H[(in[i] >> 4) & 0x0fu];
        out[i * 2 + 1] = H[in[i] & 0x0fu];
    }
    out[64] = '\0';
}

static int is_hex(char c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
}

static char to_lower_hex(char c) {
    return (c >= 'A' && c <= 'F') ? (char)(c + ('a' - 'A')) : c;
}

static int ends_with(const char *s, const char *suf) {
    uint64_t ls = gs_cstr_len(s);
    uint64_t lf = gs_cstr_len(suf);
    if (ls < lf) return 0;
    return gs_mem_eq(s + (ls - lf), suf, lf);
}

/* Pure-C FIPS 180-4 SHA-256 */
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

static inline uint32_t ror32(uint32_t x, uint32_t n) { return (x >> n) | (x << (32u - n)); }

typedef struct {
    uint32_t h[8];
    uint8_t buf[64];
    uint64_t total;
    uint32_t blen;
} sha256_ctx;

static void sha256_init(sha256_ctx *c) {
    c->h[0] = 0x6a09e667u; c->h[1] = 0xbb67ae85u; c->h[2] = 0x3c6ef372u; c->h[3] = 0xa54ff53au;
    c->h[4] = 0x510e527fu; c->h[5] = 0x9b05688cu; c->h[6] = 0x1f83d9abu; c->h[7] = 0x5be0cd19u;
    c->total = 0;
    c->blen = 0;
}

static void sha256_block(sha256_ctx *c, const uint8_t b[64]) {
    uint32_t w[64];
    for (int i = 0; i < 16; i++) {
        w[i] = ((uint32_t)b[i*4] << 24) | ((uint32_t)b[i*4+1] << 16) |
               ((uint32_t)b[i*4+2] << 8) | (uint32_t)b[i*4+3];
    }
    for (int i = 16; i < 64; i++) {
        uint32_t s0 = ror32(w[i-15], 7) ^ ror32(w[i-15], 18) ^ (w[i-15] >> 3);
        uint32_t s1 = ror32(w[i-2], 17) ^ ror32(w[i-2], 19) ^ (w[i-2] >> 10);
        w[i] = w[i-16] + s0 + w[i-7] + s1;
    }
    uint32_t a=c->h[0],bb=c->h[1],cc=c->h[2],d=c->h[3],e=c->h[4],f=c->h[5],g=c->h[6],hh=c->h[7];
    for (int i = 0; i < 64; i++) {
        uint32_t S1 = ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25);
        uint32_t ch = (e & f) ^ ((~e) & g);
        uint32_t t1 = hh + S1 + ch + K256[i] + w[i];
        uint32_t S0 = ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22);
        uint32_t maj = (a & bb) ^ (a & cc) ^ (bb & cc);
        uint32_t t2 = S0 + maj;
        hh = g; g = f; f = e; e = d + t1;
        d = cc; cc = bb; bb = a; a = t1 + t2;
    }
    c->h[0]+=a; c->h[1]+=bb; c->h[2]+=cc; c->h[3]+=d;
    c->h[4]+=e; c->h[5]+=f; c->h[6]+=g; c->h[7]+=hh;
}

static void sha256_update(sha256_ctx *c, const uint8_t *data, uint64_t len) {
    c->total += len;
    for (uint64_t i = 0; i < len; i++) {
        c->buf[c->blen++] = data[i];
        if (c->blen == 64u) { sha256_block(c, c->buf); c->blen = 0; }
    }
}

static void sha256_final(sha256_ctx *c, uint8_t out[32]) {
    uint64_t bits = c->total * 8u;
    c->buf[c->blen++] = 0x80u;
    if (c->blen > 56u) {
        while (c->blen < 64u) c->buf[c->blen++] = 0;
        sha256_block(c, c->buf);
        c->blen = 0;
    }
    while (c->blen < 56u) c->buf[c->blen++] = 0;
    for (int i = 7; i >= 0; i--) c->buf[c->blen++] = (uint8_t)((bits >> (i * 8)) & 0xffu);
    sha256_block(c, c->buf);
    for (int i = 0; i < 8; i++) {
        out[i*4+0] = (uint8_t)((c->h[i] >> 24) & 0xffu);
        out[i*4+1] = (uint8_t)((c->h[i] >> 16) & 0xffu);
        out[i*4+2] = (uint8_t)((c->h[i] >> 8) & 0xffu);
        out[i*4+3] = (uint8_t)(c->h[i] & 0xffu);
    }
}

static inline uint16_t rd16(const uint8_t *p) {
    return (uint16_t)p[0] | ((uint16_t)p[1] << 8);
}
static inline uint32_t rd32(const uint8_t *p) {
    return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}
static inline uint64_t rd64(const uint8_t *p) {
    return (uint64_t)rd32(p) | ((uint64_t)rd32(p + 4) << 32);
}

static int check_elf64_zero_libc(const uint8_t *buf, uint64_t sz) {
    if (sz < 64u) return 0;
    if (buf[0] != 0x7fu || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return 0;
    if (buf[4] != 2u || buf[5] != 1u) return 0;
    if (rd16(buf + 16) != 2u) return 0;
    if (rd16(buf + 18) != 62u) return 0;
    uint64_t phoff = rd64(buf + 32);
    uint16_t phentsize = rd16(buf + 54);
    uint16_t phnum = rd16(buf + 56);
    if (phentsize < 56u || phnum == 0u || phoff > sz) return 0;
    if ((uint64_t)phnum * (uint64_t)phentsize > sz - phoff) return 0;
    for (uint16_t i = 0; i < phnum; i++) {
        uint32_t p_type = rd32(buf + phoff + (uint64_t)i * (uint64_t)phentsize);
        if (p_type == 2u || p_type == 3u) return 0;
    }
    return 1;
}

static int build_bundle_dir(const char *root, uint64_t idx, char *out, uint64_t cap) {
    const char *mid = "cores-bundle-";
    uint64_t lr = gs_cstr_len(root);
    uint64_t lm = gs_cstr_len(mid);
    char num[32];
    uint64_t ln = u64_to_buf(idx, num);
    if (lr + 1u + lm + ln + 1u > cap) return 0;
    uint64_t p = 0;
    for (uint64_t i = 0; i < lr; i++) out[p++] = root[i];
    if (p > 0 && out[p - 1] != '/') out[p++] = '/';
    for (uint64_t i = 0; i < lm; i++) out[p++] = mid[i];
    for (uint64_t i = 0; i < ln; i++) out[p++] = num[i];
    out[p] = '\0';
    return 1;
}

static int join_path(const char *dir, const char *rel, char *out, uint64_t cap) {
    uint64_t ld = gs_cstr_len(dir);
    uint64_t ll = gs_cstr_len(rel);
    if (ld + 1u + ll + 1u > cap) return 0;
    uint64_t p = 0;
    for (uint64_t i = 0; i < ld; i++) out[p++] = dir[i];
    if (p > 0 && out[p - 1] != '/') out[p++] = '/';
    for (uint64_t i = 0; i < ll; i++) out[p++] = rel[i];
    out[p] = '\0';
    return 1;
}

static int exec_elf_smoke(const char *path) {
    int64_t pid = sys_fork();
    if (pid < 0) return 194;
    if (pid == 0) {
        const char *argv[3] = { path, "--selftest", (const char *)0 };
        const char *envp[1] = { (const char *)0 };
        (void)sc3(SYS_EXECVE, (int64_t)path, (int64_t)argv, (int64_t)envp);
        (void)sc1(SYS_EXITGRP, 127);
    }
    int status = 0;
    int64_t w = sc4(SYS_WAIT4, pid, (int64_t)&status, 0, 0);
    if (w != pid) return 194;
    if ((status & 0x7f) != 0) return 194;
    int rc = (status >> 8) & 0xff;
    if (rc != 0 && rc != 2) return 194;
    return 0;
}

static uint8_t SUMS_BUF[32768];
static uint8_t FILE_BUF[65536];

static int verify_file_sha256(const char *path, const char *exp_hex, int is_elf) {
    int64_t fd = sc3(SYS_OPENAT, AT_FDCWD, (int64_t)path, O_RDONLY);
    if (fd < 0) return 191;
    uint64_t total = 0;
    for (;;) {
        if (total == sizeof(FILE_BUF)) { (void)sc1(SYS_CLOSE, fd); return 191; }
        int64_t r = sc3(SYS_READ, fd, (int64_t)(FILE_BUF + total), (int64_t)(sizeof(FILE_BUF) - total));
        if (r < 0) { (void)sc1(SYS_CLOSE, fd); return 191; }
        if (r == 0) break;
        total += (uint64_t)r;
    }
    (void)sc1(SYS_CLOSE, fd);
    if (is_elf && !check_elf64_zero_libc(FILE_BUF, total)) return 192;
    sha256_ctx ctx;
    uint8_t dig[32];
    char hex[65];
    sha256_init(&ctx);
    sha256_update(&ctx, FILE_BUF, total);
    sha256_final(&ctx, dig);
    bytes_to_hex(dig, hex);
    if (!cstr_eq(hex, exp_hex)) return 193;
    if (is_elf) return exec_elf_smoke(path);
    return 0;
}

static int verify_bundle(const char *root, uint64_t idx, uint64_t *out_files, uint64_t *out_elfs) {
    char bdir[512], spath[512], fpath[512];
    if (!build_bundle_dir(root, idx, bdir, sizeof(bdir))) return 191;
    if (!join_path(bdir, "SHA256SUMS", spath, sizeof(spath))) return 191;

    int64_t fd = sc3(SYS_OPENAT, AT_FDCWD, (int64_t)spath, O_RDONLY);
    if (fd < 0) return 191;
    uint64_t slen = 0;
    for (;;) {
        if (slen + 1u >= sizeof(SUMS_BUF)) { (void)sc1(SYS_CLOSE, fd); return 191; }
        int64_t r = sc3(SYS_READ, fd, (int64_t)(SUMS_BUF + slen), (int64_t)(sizeof(SUMS_BUF) - 1u - slen));
        if (r < 0) { (void)sc1(SYS_CLOSE, fd); return 191; }
        if (r == 0) break;
        slen += (uint64_t)r;
    }
    (void)sc1(SYS_CLOSE, fd);
    SUMS_BUF[slen] = '\0';
    if (slen == 0u) return 191;

    uint64_t pos = 0, files = 0, elfs = 0;
    while (pos < slen) {
        while (pos < slen && (SUMS_BUF[pos] == '\n' || SUMS_BUF[pos] == '\r')) pos++;
        if (pos >= slen) break;
        uint64_t start = pos;
        while (pos < slen && SUMS_BUF[pos] != '\n' && SUMS_BUF[pos] != '\r') pos++;
        uint64_t llen = pos - start;
        if (llen < 67u) return 191;
        char exp_hex[65];
        for (int i = 0; i < 64; i++) {
            char c = (char)SUMS_BUF[start + (uint64_t)i];
            if (!is_hex(c)) return 191;
            exp_hex[i] = to_lower_hex(c);
        }
        exp_hex[64] = '\0';
        uint64_t foff = 64u;
        if (SUMS_BUF[start + foff] != ' ') return 191;
        foff++;
        if (SUMS_BUF[start + foff] == ' ' || SUMS_BUF[start + foff] == '*') foff++;
        if (foff >= llen) return 191;
        char rel[256];
        uint64_t rlen = llen - foff;
        if (rlen == 0u || rlen >= sizeof(rel)) return 191;
        for (uint64_t i = 0; i < rlen; i++) rel[i] = (char)SUMS_BUF[start + foff + i];
        rel[rlen] = '\0';
        if (!join_path(bdir, rel, fpath, sizeof(fpath))) return 191;
        int is_elf = ends_with(rel, ".elf");
        int rc = verify_file_sha256(fpath, exp_hex, is_elf);
        if (rc != 0) return rc;
        files++;
        if (is_elf) elfs++;
    }
    if (files == 0u || elfs == 0u) return 191;
    *out_files += files;
    *out_elfs += elfs;
    return 0;
}

static int run_selftest(void) {
    sha256_ctx c;
    uint8_t d[32];
    char h[65];
    sha256_init(&c);
    sha256_final(&c, d);
    bytes_to_hex(d, h);
    if (!cstr_eq(h, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")) return 30;
    sha256_init(&c);
    sha256_update(&c, (const uint8_t *)"abc", 3u);
    sha256_final(&c, d);
    bytes_to_hex(d, h);
    if (!cstr_eq(h, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")) return 30;
    uint8_t bad_elf[64] = {0};
    if (check_elf64_zero_libc(bad_elf, sizeof(bad_elf)) != 0) return 30;
    write_cstr(1, "SELFTEST_OK sha256_vectors=2 elf_guard=1 bundles=110\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    const char *cmd = argv[1];

    if (cstr_eq(cmd, "--selftest") && argc == 2) return run_selftest();

    if (cstr_eq(cmd, "--verify-one") && argc == 4) {
        uint64_t bid = 0, files = 0, elfs = 0;
        if (!parse_u64(argv[3], &bid) || bid < 1u || bid > BUNDLE_COUNT) return 2;
        int rc = verify_bundle(argv[2], bid, &files, &elfs);
        if (rc != 0) {
            write_cstr(1, "FAIL bundle="); write_u64(1, bid);
            write_cstr(1, " rc="); write_u64(1, (uint64_t)rc);
            write_cstr(1, "\n");
            return rc;
        }
        write_cstr(1, "PASS bundle="); write_u64(1, bid);
        write_cstr(1, " files="); write_u64(1, files);
        write_cstr(1, " elfs="); write_u64(1, elfs);
        write_cstr(1, "\n");
        return 0;
    }

    if (cstr_eq(cmd, "--verify") && argc == 3) {
        uint64_t pass = 0, fail = 0, files = 0, elfs = 0;
        int first_rc = 0;
        for (uint64_t i = 1u; i <= BUNDLE_COUNT; i++) {
            int rc = verify_bundle(argv[2], i, &files, &elfs);
            if (rc == 0) {
                pass++;
            } else {
                fail++;
                if (first_rc == 0) first_rc = rc;
                write_cstr(2, "FAIL bundle="); write_u64(2, i);
                write_cstr(2, " rc="); write_u64(2, (uint64_t)rc);
                write_cstr(2, "\n");
            }
        }
        write_cstr(1, "BUNDLES_110_SUITE_GATE=PASS:");
        write_u64(1, pass);
        write_cstr(1, "/110 FILES:");
        write_u64(1, files);
        write_cstr(1, " ELFS:");
        write_u64(1, elfs);
        write_cstr(1, " FAIL:");
        write_u64(1, fail);
        write_cstr(1, "\n");
        return (fail == 0u) ? 0 : first_rc;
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
