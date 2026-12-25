/*
 * gs_greenchat_crypto_stream.c
 *
 * Standalone zero-libc ELF64 streaming FIPS 180-4 SHA-256 + normalizeBackupCode
 * + s2 password-format validator matching:
 *   /srv/projects/green_chat/server/src/core/crypto.ts
 *   /srv/projects/gs-code/integration/greenchat/verify-crypto-stream.mjs
 *
 * Links selfhost-pure-gs/runtime/gs_rt_{arena,fs,json,crypto}.s.
 * No libc, no dynamic linker, no heap allocation.
 */

typedef unsigned long  u64;
typedef unsigned int   u32;
typedef unsigned char  u8;
typedef long           i64;

extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *in, u64 len, char *out);

#define KEYLEN_HEX 128U

/* Raw Linux x86_64 syscalls */
static inline i64 sys_read(int fd, void *buf, u64 len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(0), "D"((i64)fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static inline i64 sys_write(int fd, const void *buf, u64 len) {
    i64 ret;
    __asm__ volatile(
        "syscall"
        : "=a"(ret)
        : "a"(1), "D"((i64)fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory"
    );
    return ret;
}

static u64 c_strlen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static void write_all(int fd, const char *s, u64 len) {
    u64 off = 0;
    while (off < len) {
        i64 n = sys_write(fd, s + off, len - off);
        if (n <= 0) break;
        off += (u64)n;
    }
}

static void write_str(int fd, const char *s) {
    write_all(fd, s, c_strlen(s));
}

static int c_streq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static void c_memcpy(void *dst, const void *src, u64 len) {
    u8 *pd = (u8 *)dst;
    const u8 *ps = (const u8 *)src;
    for (u64 i = 0; i < len; i++) pd[i] = ps[i];
}

static void write_u64(int fd, u64 v) {
    char tmp[24];
    u64 pos = 0;
    if (v == 0) {
        write_all(fd, "0", 1);
        return;
    }
    while (v > 0) {
        u64 q = v / 10ULL;
        u64 r = v - q * 10ULL;
        tmp[pos++] = (char)('0' + r);
        v = q;
    }
    char out[24];
    for (u64 i = 0; i < pos; i++) out[i] = tmp[pos - 1 - i];
    write_all(fd, out, pos);
}

/* Streaming FIPS 180-4 SHA-256 (partition-invariant) */
static const u32 K256[64] = {
    0x428a2f98U,0x71374491U,0xb5c0fbcfU,0xe9b5dba5U,0x3956c25bU,0x59f111f1U,0x923f82a4U,0xab1c5ed5U,
    0xd807aa98U,0x12835b01U,0x243185beU,0x550c7dc3U,0x72be5d74U,0x80deb1feU,0x9bdc06a7U,0xc19bf174U,
    0xe49b69c1U,0xefbe4786U,0x0fc19dc6U,0x240ca1ccU,0x2de92c6fU,0x4a7484aaU,0x5cb0a9dcU,0x76f988daU,
    0x983e5152U,0xa831c66dU,0xb00327c8U,0xbf597fc7U,0xc6e00bf3U,0xd5a79147U,0x06ca6351U,0x14292967U,
    0x27b70a85U,0x2e1b2138U,0x4d2c6dfcU,0x53380d13U,0x650a7354U,0x766a0abbU,0x81c2c92eU,0x92722c85U,
    0xa2bfe8a1U,0xa81a664bU,0xc24b8b70U,0xc76c51a3U,0xd192e819U,0xd6990624U,0xf40e3585U,0x106aa070U,
    0x19a4c116U,0x1e376c08U,0x2748774cU,0x34b0bcb5U,0x391c0cb3U,0x4ed8aa4aU,0x5b9cca4fU,0x682e6ff3U,
    0x748f82eeU,0x78a5636fU,0x84c87814U,0x8cc70208U,0x90befffaU,0xa4506cebU,0xbef9a3f7U,0xc67178f2U
};

static inline u32 rotr32(u32 x, u32 n) {
    return (x >> n) | (x << (32U - n));
}

typedef struct {
    u32 h[8];
    u64 bytes;
    u8  buf[64];
    u32 buflen;
} sha256_stream_t;

static void sha256_compress(sha256_stream_t *ctx, const u8 block[64]) {
    u32 w[64];
    for (int i = 0; i < 16; i++) {
        w[i] = ((u32)block[i * 4] << 24) |
               ((u32)block[i * 4 + 1] << 16) |
               ((u32)block[i * 4 + 2] << 8) |
               ((u32)block[i * 4 + 3]);
    }
    for (int i = 16; i < 64; i++) {
        u32 s0 = rotr32(w[i - 15], 7) ^ rotr32(w[i - 15], 18) ^ (w[i - 15] >> 3);
        u32 s1 = rotr32(w[i - 2], 17) ^ rotr32(w[i - 2], 19) ^ (w[i - 2] >> 10);
        w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    u32 a = ctx->h[0], b = ctx->h[1], c = ctx->h[2], d = ctx->h[3];
    u32 e = ctx->h[4], f = ctx->h[5], g = ctx->h[6], h = ctx->h[7];
    for (int i = 0; i < 64; i++) {
        u32 S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
        u32 ch = (e & f) ^ ((~e) & g);
        u32 t1 = h + S1 + ch + K256[i] + w[i];
        u32 S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
        u32 maj = (a & b) ^ (a & c) ^ (b & c);
        u32 t2 = S0 + maj;
        h = g; g = f; f = e; e = d + t1;
        d = c; c = b; b = a; a = t1 + t2;
    }
    ctx->h[0] += a; ctx->h[1] += b; ctx->h[2] += c; ctx->h[3] += d;
    ctx->h[4] += e; ctx->h[5] += f; ctx->h[6] += g; ctx->h[7] += h;
}

static void sha256_init(sha256_stream_t *ctx) {
    ctx->h[0] = 0x6a09e667U; ctx->h[1] = 0xbb67ae85U;
    ctx->h[2] = 0x3c6ef372U; ctx->h[3] = 0xa54ff53aU;
    ctx->h[4] = 0x510e527fU; ctx->h[5] = 0x9b05688cU;
    ctx->h[6] = 0x1f83d9abU; ctx->h[7] = 0x5be0cd19U;
    ctx->bytes = 0;
    ctx->buflen = 0;
}

static void sha256_update(sha256_stream_t *ctx, const u8 *data, u64 len) {
    ctx->bytes += len;
    u64 off = 0;
    if (ctx->buflen > 0) {
        u64 need = 64ULL - (u64)ctx->buflen;
        u64 take = (len < need) ? len : need;
        c_memcpy(ctx->buf + ctx->buflen, data, take);
        ctx->buflen += (u32)take;
        off += take;
        if (ctx->buflen == 64U) {
            sha256_compress(ctx, ctx->buf);
            ctx->buflen = 0;
        }
    }
    while (len - off >= 64ULL) {
        sha256_compress(ctx, data + off);
        off += 64ULL;
    }
    if (off < len) {
        u64 rem = len - off;
        c_memcpy(ctx->buf, data + off, rem);
        ctx->buflen = (u32)rem;
    }
}

static void sha256_final(sha256_stream_t *ctx, u8 out[32]) {
    u64 bitlen = ctx->bytes << 3;
    ctx->buf[ctx->buflen++] = 0x80U;
    if (ctx->buflen > 56U) {
        while (ctx->buflen < 64U) ctx->buf[ctx->buflen++] = 0;
        sha256_compress(ctx, ctx->buf);
        ctx->buflen = 0;
    }
    while (ctx->buflen < 56U) ctx->buf[ctx->buflen++] = 0;
    for (int i = 0; i < 8; i++) {
        ctx->buf[56 + i] = (u8)((bitlen >> (56 - i * 8)) & 0xffULL);
    }
    sha256_compress(ctx, ctx->buf);
    for (int i = 0; i < 8; i++) {
        out[i * 4]     = (u8)((ctx->h[i] >> 24) & 0xffU);
        out[i * 4 + 1] = (u8)((ctx->h[i] >> 16) & 0xffU);
        out[i * 4 + 2] = (u8)((ctx->h[i] >> 8) & 0xffU);
        out[i * 4 + 3] = (u8)(ctx->h[i] & 0xffU);
    }
}

/* normalizeBackupCode: strip [\s-] and lowercase ASCII */
static int is_skip_backup_char(u8 c) {
    return c == '-' || c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == '\v' || c == '\f';
}

static u8 lower_ascii(u8 c) {
    return (c >= 'A' && c <= 'Z') ? (u8)(c - 'A' + 'a') : c;
}

static void stream_backup_feed(sha256_stream_t *ctx, const u8 *in, u64 len, u8 *norm_out, u64 norm_cap, u64 *norm_len) {
    u8 chunk[256];
    u64 cpos = 0;
    for (u64 i = 0; i < len; i++) {
        u8 c = in[i];
        if (is_skip_backup_char(c)) continue;
        u8 lc = lower_ascii(c);
        chunk[cpos++] = lc;
        if (norm_out && *norm_len < norm_cap) {
            norm_out[*norm_len] = lc;
        }
        (*norm_len)++;
        if (cpos == sizeof(chunk)) {
            sha256_update(ctx, chunk, cpos);
            cpos = 0;
        }
    }
    if (cpos > 0) sha256_update(ctx, chunk, cpos);
}

static int is_hex_ch(char c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
}

/* Validate stored s2:<salt_hex>:<hash_hex> format from crypto.ts */
static int verify_s2_format(const char *s) {
    if (s[0] != 's' || s[1] != '2' || s[2] != ':') return 0;
    const char *p = s + 3;
    u64 salt_len = 0;
    while (p[salt_len] && p[salt_len] != ':') {
        if (!is_hex_ch(p[salt_len])) return 0;
        salt_len++;
    }
    if (p[salt_len] != ':' || salt_len == 0 || (salt_len & 1ULL) != 0ULL) return 0;
    const char *h = p + salt_len + 1;
    u64 hlen = 0;
    while (h[hlen] && h[hlen] != ':') {
        if (!is_hex_ch(h[hlen])) return 0;
        hlen++;
    }
    if (h[hlen] != '\0' || hlen != KEYLEN_HEX) return 0;
    return 1;
}

static int run_selftest(void) {
    int passed = 0;
    u8 d1[32], d2[32];
    char h1[65], h2[65];

    /* 1. Streaming == gs_sha256 across critical block boundaries */
    u8 buf[128];
    for (u64 i = 0; i < 128; i++) buf[i] = (u8)'a';
    u64 lens[] = {0, 1, 3, 55, 56, 63, 64, 65, 119, 120, 128};
    for (u64 t = 0; t < sizeof(lens) / sizeof(lens[0]); t++) {
        u64 L = lens[t];
        const u8 *src = (L == 3) ? (const u8 *)"abc" : buf;
        gs_sha256(src, L, d1);
        sha256_stream_t ctx;
        sha256_init(&ctx);
        /* Feed in odd 7-byte chunks to exercise buffering */
        u64 off = 0;
        while (off < L) {
            u64 take = (L - off < 7) ? (L - off) : 7;
            sha256_update(&ctx, src + off, take);
            off += take;
        }
        sha256_final(&ctx, d2);
        gs_hex_encode(d1, 32, h1); h1[64] = '\0';
        gs_hex_encode(d2, 32, h2); h2[64] = '\0';
        if (!c_streq(h1, h2)) return 10 + (int)t;
    }
    passed++;

    /* 2. normalizeBackupCode + SHA-256 */
    sha256_stream_t bctx;
    sha256_init(&bctx);
    u8 norm[64];
    u64 nlen = 0;
    const char *raw = "  AB12C - DEF34\t\n";
    stream_backup_feed(&bctx, (const u8 *)raw, c_strlen(raw), norm, sizeof(norm), &nlen);
    norm[nlen] = '\0';
    if (!c_streq((const char *)norm, "ab12cdef34")) return 30;
    sha256_final(&bctx, d1);
    gs_sha256((const u8 *)"ab12cdef34", 10, d2);
    gs_hex_encode(d1, 32, h1); h1[64] = '\0';
    gs_hex_encode(d2, 32, h2); h2[64] = '\0';
    if (!c_streq(h1, h2)) return 31;
    passed++;

    /* 3. s2 format validation */
    char good[200];
    good[0] = 's'; good[1] = '2'; good[2] = ':';
    for (int i = 0; i < 32; i++) good[3 + i] = 'a';
    good[35] = ':';
    for (int i = 0; i < 128; i++) good[36 + i] = 'f';
    good[164] = '\0';
    if (!verify_s2_format(good)) return 32;
    if (verify_s2_format("s1:aa:bb")) return 33;
    if (verify_s2_format("s2::aa")) return 34;
    if (verify_s2_format("s2:abc:aa")) return 35;
    passed++;

    write_str(1, "{\"ok\":true,\"selftest\":");
    write_u64(1, (u64)passed);
    write_str(1, "}\n");
    return 0;
}

int c_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(1, "{\"ok\":false,\"error\":\"missing command\"}\n");
        return 1;
    }

    if (c_streq(argv[1], "--selftest")) {
        return run_selftest();
    }

    if (c_streq(argv[1], "--sha256")) {
        sha256_stream_t ctx;
        sha256_init(&ctx);
        u8 buf[4096];
        u64 total = 0;
        for (;;) {
            i64 n = sys_read(0, buf, sizeof(buf));
            if (n < 0) {
                write_str(1, "{\"ok\":false,\"error\":\"read failed\"}\n");
                return 1;
            }
            if (n == 0) break;
            sha256_update(&ctx, buf, (u64)n);
            total += (u64)n;
        }
        u8 d[32];
        char hex[65];
        sha256_final(&ctx, d);
        gs_hex_encode(d, 32, hex);
        hex[64] = '\0';
        write_str(1, "{\"ok\":true,\"sha256\":\"");
        write_str(1, hex);
        write_str(1, "\",\"bytes\":");
        write_u64(1, total);
        write_str(1, "}\n");
        return 0;
    }

    if (c_streq(argv[1], "--sha256-arg")) {
        if (argc != 3) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid args\"}\n");
            return 1;
        }
        u64 len = c_strlen(argv[2]);
        u8 d[32];
        char hex[65];
        gs_sha256((const u8 *)argv[2], len, d);
        gs_hex_encode(d, 32, hex);
        hex[64] = '\0';
        write_str(1, "{\"ok\":true,\"sha256\":\"");
        write_str(1, hex);
        write_str(1, "\",\"bytes\":");
        write_u64(1, len);
        write_str(1, "}\n");
        return 0;
    }

    if (c_streq(argv[1], "--backup-hash")) {
        sha256_stream_t ctx;
        sha256_init(&ctx);
        u8 buf[4096];
        u64 nlen = 0;
        for (;;) {
            i64 n = sys_read(0, buf, sizeof(buf));
            if (n < 0) {
                write_str(1, "{\"ok\":false,\"error\":\"read failed\"}\n");
                return 1;
            }
            if (n == 0) break;
            stream_backup_feed(&ctx, buf, (u64)n, 0, 0, &nlen);
        }
        u8 d[32];
        char hex[65];
        sha256_final(&ctx, d);
        gs_hex_encode(d, 32, hex);
        hex[64] = '\0';
        write_str(1, "{\"ok\":true,\"sha256\":\"");
        write_str(1, hex);
        write_str(1, "\",\"norm_bytes\":");
        write_u64(1, nlen);
        write_str(1, "}\n");
        return 0;
    }

    if (c_streq(argv[1], "--backup-hash-arg")) {
        if (argc != 3) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid args\"}\n");
            return 1;
        }
        sha256_stream_t ctx;
        sha256_init(&ctx);
        u64 nlen = 0;
        stream_backup_feed(&ctx, (const u8 *)argv[2], c_strlen(argv[2]), 0, 0, &nlen);
        u8 d[32];
        char hex[65];
        sha256_final(&ctx, d);
        gs_hex_encode(d, 32, hex);
        hex[64] = '\0';
        write_str(1, "{\"ok\":true,\"sha256\":\"");
        write_str(1, hex);
        write_str(1, "\",\"norm_bytes\":");
        write_u64(1, nlen);
        write_str(1, "}\n");
        return 0;
    }

    if (c_streq(argv[1], "--verify-s2-format")) {
        if (argc != 3) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid args\"}\n");
            return 1;
        }
        if (verify_s2_format(argv[2])) {
            write_str(1, "{\"ok\":true,\"format\":\"s2\"}\n");
            return 0;
        }
        write_str(1, "{\"ok\":false,\"error\":\"invalid s2 format\"}\n");
        return 1;
    }

    write_str(1, "{\"ok\":false,\"error\":\"unknown command\"}\n");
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
