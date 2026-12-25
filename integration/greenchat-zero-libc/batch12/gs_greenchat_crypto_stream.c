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

/* Streaming FIPS 180-4 SHA-256 via gs_gate_common.h */
#include "../../../selfhost-pure-gs/gates/gs_gate_common.h"
#define gs_hex_encode(src, n, dst) gs_hex_encode((src), (n), (u8 *)(dst))
typedef struct { gs_sha256_ctx inner; } sha256_stream_t;
static inline void sha256_init(sha256_stream_t *ctx) { gs_sha256_init(&ctx->inner); }
static inline void sha256_update(sha256_stream_t *ctx, const u8 *data, u64 len) { gs_sha256_update(&ctx->inner, data, len); }
static inline void sha256_final(sha256_stream_t *ctx, u8 out[32]) { gs_sha256_final(&ctx->inner, out); }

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
