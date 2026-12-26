/*
 * gs_gate_common.h — Single-source-of-truth zero-libc freestanding primitives
 * for pure-GS ELF64 suite gates under selfhost-pure-gs/gates/ and integration/.
 *
 * Consolidates duplicated:
 *   - Linux x86-64 raw syscall wrappers (openat/fstat/read/close/dup2/fork/execve/wait4/exit_group)
 *   - FIPS 180-4 SHA-256 (streaming + one-shot)
 *   - Hex & decimal formatting/parsing, path joining, string helpers
 *   - Static zero-libc ELF64 header validator (ET_EXEC, EM_X86_64, PT_INTERP=0, PT_DYNAMIC=0)
 *   - O_NOFOLLOW=0400000 regular-file reader
 *   - Direct fork/execve/wait4 child --selftest runner under empty envp
 *   - Compatible adapters for gs_manifest_check.h
 */
#ifndef GS_GATE_COMMON_H
#define GS_GATE_COMMON_H

#include <stdint.h>

extern int64_t  gs_sys_write_all(int64_t fd, const void *buf, uint64_t len);
extern uint64_t gs_cstr_len(const char *s);
extern int      gs_mem_eq(const void *a, const void *b, uint64_t len);

#define GS_SYS_READ    0
#define GS_SYS_CLOSE   3
#define GS_SYS_FSTAT   5
#define GS_SYS_DUP2    33
#define GS_SYS_FORK    57
#define GS_SYS_EXECVE  59
#define GS_SYS_WAIT4   61
#define GS_SYS_EXITGRP 231
#define GS_SYS_OPENAT  257

#define GS_AT_FDCWD    (-100)
#define GS_O_RDONLY    0
#define GS_O_WRONLY    1
#define GS_O_NOFOLLOW  0400000

#define GS_S_IFMT      0170000u
#define GS_S_IFREG     0100000u

typedef uint8_t  u8;
typedef uint32_t u32;
typedef uint64_t u64;
typedef int64_t  i64;

static inline int64_t gs_sc0(int64_t n) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n) : "rcx", "r11", "memory");
    return r;
}

static inline int64_t gs_sc1(int64_t n, int64_t a1) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
    return r;
}

static inline int64_t gs_sc2(int64_t n, int64_t a1, int64_t a2) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
    return r;
}

static inline int64_t gs_sc3(int64_t n, int64_t a1, int64_t a2, int64_t a3) {
    int64_t r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}

static inline int64_t gs_sc4(int64_t n, int64_t a1, int64_t a2, int64_t a3, int64_t a4) {
    int64_t r;
    register int64_t r10 __asm__("r10") = a4;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
    return r;
}

static inline i64 gs_sys_openat(i64 d, const char *p, i64 f, i64 m) {
    return gs_sc4(GS_SYS_OPENAT, d, (int64_t)p, f, m);
}
static inline i64 gs_sys_fstat(i64 fd, void *st) {
    return gs_sc2(GS_SYS_FSTAT, fd, (int64_t)st);
}
static inline i64 gs_sys_read(i64 fd, void *b, u64 n) {
    return gs_sc3(GS_SYS_READ, fd, (int64_t)b, (int64_t)n);
}
static inline i64 gs_sys_close(i64 fd) {
    return gs_sc1(GS_SYS_CLOSE, fd);
}

static inline void gs_write_cstr(int64_t fd, const char *s) {
    uint64_t n = gs_cstr_len(s);
    if (n > 0) (void)gs_sys_write_all(fd, s, n);
}

static inline int gs_cstr_eq(const char *a, const char *b) {
    uint64_t la = gs_cstr_len(a);
    uint64_t lb = gs_cstr_len(b);
    if (la != lb) return 0;
    return gs_mem_eq(a, b, la);
}

static inline uint64_t gs_u64_to_buf(uint64_t u, char *out) {
    char tmp[32];
    uint64_t k = 0, o = 0;
    if (u == 0) { out[0] = '0'; return 1u; }
    while (u > 0) { tmp[k++] = (char)('0' + (int)(u % 10u)); u /= 10u; }
    while (k > 0) out[o++] = tmp[--k];
    return o;
}

static inline void gs_write_u64(int64_t fd, uint64_t u) {
    char out[32];
    uint64_t n = gs_u64_to_buf(u, out);
    (void)gs_sys_write_all(fd, out, n);
}

static inline int gs_parse_u64(const char *s, uint64_t *out) {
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

static inline int gs_ends_with(const char *s, const char *suf) {
    uint64_t ls = gs_cstr_len(s);
    uint64_t lf = gs_cstr_len(suf);
    if (ls < lf) return 0;
    return gs_mem_eq(s + (ls - lf), suf, lf);
}

static inline int gs_join_path(const char *dir, const char *rel, char *out, uint64_t cap) {
    uint64_t ld = gs_cstr_len(dir);
    uint64_t lr = gs_cstr_len(rel);
    if (ld == 0u || lr == 0u) return 0;
    int need_slash = (dir[ld - 1u] != '/');
    if (ld + (uint64_t)need_slash + lr + 1u > cap) return 0;
    uint64_t p = 0;
    for (uint64_t i = 0; i < ld; i++) out[p++] = dir[i];
    if (need_slash) out[p++] = '/';
    for (uint64_t i = 0; i < lr; i++) out[p++] = rel[i];
    out[p] = '\0';
    return 1;
}

static inline int gs_is_hex(char c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
}

static inline int gs_slice_eq_cstr(const uint8_t *s, uint64_t len, const char *c) {
    uint64_t cl = gs_cstr_len(c);
    if (len != cl) return 0;
    return gs_mem_eq(s, c, len);
}

static inline int gs_cstr_starts(const char *s, const char *p) {
    uint64_t i = 0;
    while (p[i]) {
        if (s[i] != p[i]) return 0;
        i++;
    }
    return 1;
}

static inline int gs_cstr_contains(const char *s, const char *sub) {
    uint64_t ls = gs_cstr_len(s), lsub = gs_cstr_len(sub);
    if (lsub == 0u || lsub > ls) return 0;
    for (uint64_t i = 0; i + lsub <= ls; i++) {
        if (gs_mem_eq(s + i, sub, lsub)) return 1;
    }
    return 0;
}

static inline uint32_t gs_stat_mode(const uint8_t raw[144]) {
    uint32_t v = 0;
    for (int i = 0; i < 4; i++) v |= ((uint32_t)raw[24 + i]) << (i * 8);
    return v;
}

static inline void gs_write_hex_u64(int64_t fd, uint64_t v) {
    static const char hex[] = "0123456789abcdef";
    char out[18];
    out[0] = '0'; out[1] = 'x';
    int started = 0, o = 2;
    for (int shift = 60; shift >= 0; shift -= 4) {
        int nib = (int)((v >> shift) & 0xfULL);
        if (nib != 0 || started || shift == 0) {
            started = 1;
            out[o++] = hex[nib];
        }
    }
    (void)gs_sys_write_all(fd, out, (uint64_t)o);
}

static inline void gs_write_json_str(int64_t fd, const char *s) {
    (void)gs_sys_write_all(fd, "\"", 1);
    for (uint64_t i = 0; s[i]; i++) {
        uint8_t c = (uint8_t)s[i];
        if (c == '"') gs_write_cstr(fd, "\\\"");
        else if (c == '\\') gs_write_cstr(fd, "\\\\");
        else if (c < 0x20u) gs_write_cstr(fd, " ");
        else (void)gs_sys_write_all(fd, &c, 1);
    }
    (void)gs_sys_write_all(fd, "\"", 1);
}

static inline char gs_to_lower_hex(char c) {
    return (c >= 'A' && c <= 'F') ? (char)(c + ('a' - 'A')) : c;
}

static inline void gs_hex_encode(const u8 *src, u64 n, u8 *dst) {
    static const char H[] = "0123456789abcdef";
    for (u64 i = 0; i < n; i++) {
        dst[i * 2u + 0u] = (u8)H[(src[i] >> 4) & 0x0fu];
        dst[i * 2u + 1u] = (u8)H[src[i] & 0x0fu];
    }
}

static inline void gs_bytes_to_hex32(const uint8_t in[32], char out[65]) {
    gs_hex_encode(in, 32u, (u8 *)out);
    out[64] = '\0';
}

/* ---- FIPS 180-4 SHA-256 ---- */

static inline uint32_t gs_ror32(uint32_t x, uint32_t n) {
    return (x >> n) | (x << (32u - n));
}

typedef struct {
    uint32_t h[8];
    uint8_t  buf[64];
    uint64_t total;
    uint32_t blen;
} gs_sha256_ctx;

static inline void gs_sha256_init(gs_sha256_ctx *c) {
    c->h[0] = 0x6a09e667u; c->h[1] = 0xbb67ae85u; c->h[2] = 0x3c6ef372u; c->h[3] = 0xa54ff53au;
    c->h[4] = 0x510e527fu; c->h[5] = 0x9b05688cu; c->h[6] = 0x1f83d9abu; c->h[7] = 0x5be0cd19u;
    c->total = 0;
    c->blen = 0;
}

static inline void gs_sha256_block(gs_sha256_ctx *c, const uint8_t b[64]) {
    static const uint32_t K[64] = {
        0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
        0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
        0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
        0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
        0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
        0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
        0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
        0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffau,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
    };
    uint32_t w[64];
    for (int i = 0; i < 16; i++) {
        w[i] = ((uint32_t)b[i * 4 + 0] << 24) | ((uint32_t)b[i * 4 + 1] << 16) |
               ((uint32_t)b[i * 4 + 2] << 8)  | ((uint32_t)b[i * 4 + 3]);
    }
    for (int i = 16; i < 64; i++) {
        uint32_t s0 = gs_ror32(w[i - 15], 7) ^ gs_ror32(w[i - 15], 18) ^ (w[i - 15] >> 3);
        uint32_t s1 = gs_ror32(w[i - 2], 17) ^ gs_ror32(w[i - 2], 19) ^ (w[i - 2] >> 10);
        w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    uint32_t a = c->h[0], bb = c->h[1], cc = c->h[2], d = c->h[3];
    uint32_t e = c->h[4], f = c->h[5], g = c->h[6], h = c->h[7];
    for (int i = 0; i < 64; i++) {
        uint32_t S1 = gs_ror32(e, 6) ^ gs_ror32(e, 11) ^ gs_ror32(e, 25);
        uint32_t ch = (e & f) ^ ((~e) & g);
        uint32_t t1 = h + S1 + ch + K[i] + w[i];
        uint32_t S0 = gs_ror32(a, 2) ^ gs_ror32(a, 13) ^ gs_ror32(a, 22);
        uint32_t mj = (a & bb) ^ (a & cc) ^ (bb & cc);
        uint32_t t2 = S0 + mj;
        h = g; g = f; f = e; e = d + t1;
        d = cc; cc = bb; bb = a; a = t1 + t2;
    }
    c->h[0] += a; c->h[1] += bb; c->h[2] += cc; c->h[3] += d;
    c->h[4] += e; c->h[5] += f; c->h[6] += g; c->h[7] += h;
}

static inline void gs_sha256_update(gs_sha256_ctx *c, const uint8_t *data, uint64_t len) {
    c->total += len;
    while (len > 0) {
        uint32_t take = 64u - c->blen;
        if (take > len) take = (uint32_t)len;
        for (uint32_t i = 0; i < take; i++) c->buf[c->blen + i] = data[i];
        c->blen += take;
        data += take;
        len -= take;
        if (c->blen == 64u) {
            gs_sha256_block(c, c->buf);
            c->blen = 0;
        }
    }
}

static inline void gs_sha256_final(gs_sha256_ctx *c, uint8_t out[32]) {
    uint64_t bits = c->total * 8u;
    uint8_t pad = 0x80u;
    gs_sha256_update(c, &pad, 1u);
    uint8_t z = 0u;
    while (c->blen != 56u) gs_sha256_update(c, &z, 1u);
    uint8_t lb[8];
    for (int i = 0; i < 8; i++) lb[7 - i] = (uint8_t)((bits >> (i * 8)) & 0xffu);
    gs_sha256_update(c, lb, 8u);
    for (int i = 0; i < 8; i++) {
        out[i * 4 + 0] = (uint8_t)((c->h[i] >> 24) & 0xffu);
        out[i * 4 + 1] = (uint8_t)((c->h[i] >> 16) & 0xffu);
        out[i * 4 + 2] = (uint8_t)((c->h[i] >> 8) & 0xffu);
        out[i * 4 + 3] = (uint8_t)(c->h[i] & 0xffu);
    }
}

static inline void gs_sha256(const u8 *data, u64 len, u8 out[32]) {
    gs_sha256_ctx ctx;
    gs_sha256_init(&ctx);
    gs_sha256_update(&ctx, data, len);
    gs_sha256_final(&ctx, out);
}

static inline void gs_sha256_hex(const u8 *data, u64 len, char out[65]) {
    u8 d[32];
    gs_sha256(data, len, d);
    gs_bytes_to_hex32(d, out);
}

/* ---- ELF64 static zero-libc validator ---- */

static inline uint16_t gs_rd16(const uint8_t *p) {
    return (uint16_t)p[0] | ((uint16_t)p[1] << 8);
}
static inline uint32_t gs_rd32(const uint8_t *p) {
    return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}
static inline uint64_t gs_rd64(const uint8_t *p) {
    return (uint64_t)gs_rd32(p) | ((uint64_t)gs_rd32(p + 4) << 32);
}

static inline int gs_elf64_check_static(const uint8_t *buf, uint64_t sz) {
    if (sz < 64u) return 0;
    if (buf[0] != 0x7fu || buf[1] != 'E' || buf[2] != 'L' || buf[3] != 'F') return 0;
    if (buf[4] != 2u || buf[5] != 1u) return 0; /* ELFCLASS64, ELFDATA2LSB */
    if (gs_rd16(buf + 16) != 2u) return 0;      /* ET_EXEC */
    if (gs_rd16(buf + 18) != 62u) return 0;     /* EM_X86_64 */
    uint64_t phoff = gs_rd64(buf + 32);
    uint16_t phentsize = gs_rd16(buf + 54);
    uint16_t phnum = gs_rd16(buf + 56);
    if (phentsize < 56u || phnum == 0u || phoff > sz) return 0;
    if ((uint64_t)phnum * (uint64_t)phentsize > sz - phoff) return 0;
    for (uint16_t i = 0; i < phnum; i++) {
        uint32_t p_type = gs_rd32(buf + phoff + (uint64_t)i * (uint64_t)phentsize);
        if (p_type == 2u || p_type == 3u) return 0; /* PT_DYNAMIC or PT_INTERP forbidden */
    }
    return 1;
}

/* ---- Direct fork + execve(path, {path, "--selftest", NULL}, {NULL}) ---- */

static inline int gs_exec_selftest_rc(const char *path, int allow_rc2, int silence_stdout) {
    int64_t pid = gs_sc0(GS_SYS_FORK);
    if (pid < 0) return -1;
    if (pid == 0) {
        if (silence_stdout) {
            int64_t dn = gs_sc3(GS_SYS_OPENAT, GS_AT_FDCWD, (int64_t)"/dev/null", GS_O_WRONLY | GS_O_NOFOLLOW);
            if (dn >= 0) {
                (void)gs_sc2(GS_SYS_DUP2, dn, 1);
                (void)gs_sc1(GS_SYS_CLOSE, dn);
            }
        }
        const char *argv_c[3] = { path, "--selftest", (const char *)0 };
        const char *envp_c[1] = { (const char *)0 };
        (void)gs_sc3(GS_SYS_EXECVE, (int64_t)path, (int64_t)argv_c, (int64_t)envp_c);
        (void)gs_sc1(GS_SYS_EXITGRP, 127);
    }
    int status = 0;
    int64_t w = gs_sc4(GS_SYS_WAIT4, pid, (int64_t)&status, 0, 0);
    if (w != pid) return -1;
    if ((status & 0x7f) != 0) return -1;
    int rc = (status >> 8) & 0xff;
    return (rc == 0 || (allow_rc2 && rc == 2)) ? 0 : -1;
}

/* ---- O_NOFOLLOW=0400000 regular-file reader ---- */

static inline int64_t gs_read_file_nofollow(const char *path, uint8_t *buf, uint64_t cap) {
    int64_t fd = gs_sys_openat(GS_AT_FDCWD, path, GS_O_RDONLY | GS_O_NOFOLLOW, 0);
    if (fd < 0) return -1;
    uint64_t total = 0;
    for (;;) {
        if (total == cap) { (void)gs_sys_close(fd); return -2; }
        int64_t r = gs_sys_read(fd, buf + total, cap - total);
        if (r < 0) { (void)gs_sys_close(fd); return -1; }
        if (r == 0) break;
        total += (uint64_t)r;
    }
    (void)gs_sys_close(fd);
    return (int64_t)total;
}

#define GS_GATE_ENTRY_START \
__asm__( \
    ".text\n" \
    ".globl _start\n" \
    "_start:\n" \
    "  mov (%rsp), %rdi\n" \
    "  lea 8(%rsp), %rsi\n" \
    "  and $-16, %rsp\n" \
    "  call gs_main\n" \
    "  mov %rax, %rdi\n" \
    "  mov $231, %eax\n" \
    "  syscall\n" \
)

#endif /* GS_GATE_COMMON_H */
