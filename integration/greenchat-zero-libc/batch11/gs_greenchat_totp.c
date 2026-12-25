/*
 * gs_greenchat_totp.c
 *
 * Standalone zero-libc ELF64 RFC 6238 TOTP / RFC 4226 HOTP / RFC 4648 Base32
 * verifier matching /srv/projects/green_chat/server/src/core/totp.ts.
 *
 * Links selfhost-pure-gs/runtime/gs_rt_{arena,fs,json,crypto}.s.
 * No libc, no dynamic linker, no heap allocation.
 */

typedef unsigned long  u64;
typedef unsigned int   u32;
typedef unsigned char  u8;
typedef long           i64;

extern void gs_hex_encode(const u8 *in, u64 len, char *out);

#define PERIOD_SEC 30ULL
#define MAX_SECRET 128U
#define MAX_B32    256U

/* Raw Linux x86_64 syscalls */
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

static void c_memset(void *dst, u8 val, u64 len) {
    u8 *p = (u8 *)dst;
    for (u64 i = 0; i < len; i++) p[i] = val;
}

static void c_memcpy(void *dst, const void *src, u64 len) {
    u8 *pd = (u8 *)dst;
    const u8 *ps = (const u8 *)src;
    for (u64 i = 0; i < len; i++) pd[i] = ps[i];
}

static void write_i64(int fd, i64 v) {
    char tmp[24];
    u64 pos = 0;
    u64 uv;
    if (v < 0) {
        write_all(fd, "-", 1);
        uv = (u64)(-(v + 1)) + 1ULL;
    } else {
        uv = (u64)v;
    }
    if (uv == 0) {
        write_all(fd, "0", 1);
        return;
    }
    while (uv > 0) {
        u64 q = uv / 10ULL;
        u64 r = uv - q * 10ULL;
        tmp[pos++] = (char)('0' + r);
        uv = q;
    }
    char out[24];
    for (u64 i = 0; i < pos; i++) out[i] = tmp[pos - 1 - i];
    write_all(fd, out, pos);
}

static int parse_i64_strict(const char *s, i64 *out) {
    u64 n = c_strlen(s);
    if (n == 0 || n > 20) return 0;
    u64 i = 0;
    int neg = 0;
    if (s[0] == '-') {
        neg = 1;
        i = 1;
        if (n == 1) return 0;
    }
    if (n - i > 1 && s[i] == '0') return 0;
    u64 v = 0;
    for (; i < n; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        u64 d = (u64)(s[i] - '0');
        u64 lim = neg ? 9223372036854775808ULL : 9223372036854775807ULL;
        if (v > (lim - d) / 10ULL) return 0;
        v = v * 10ULL + d;
    }
    if (neg) {
        if (v == 9223372036854775808ULL) *out = (-9223372036854775807LL - 1LL);
        else *out = -(i64)v;
    } else {
        *out = (i64)v;
    }
    return 1;
}

/* FIPS 180-4 SHA-1 */
static inline u32 rotl32(u32 x, u32 n) {
    return (x << n) | (x >> (32U - n));
}

typedef struct {
    u32 h[5];
    u64 bitlen;
    u8  buf[64];
    u32 buflen;
} sha1_ctx_t;

static void sha1_block(sha1_ctx_t *ctx, const u8 block[64]) {
    u32 w[80];
    for (int i = 0; i < 16; i++) {
        w[i] = ((u32)block[i * 4] << 24) |
               ((u32)block[i * 4 + 1] << 16) |
               ((u32)block[i * 4 + 2] << 8) |
               ((u32)block[i * 4 + 3]);
    }
    for (int i = 16; i < 80; i++) {
        w[i] = rotl32(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    }
    u32 a = ctx->h[0];
    u32 b = ctx->h[1];
    u32 c = ctx->h[2];
    u32 d = ctx->h[3];
    u32 e = ctx->h[4];
    for (int i = 0; i < 80; i++) {
        u32 f, k;
        if (i < 20)      { f = (b & c) | ((~b) & d); k = 0x5A827999U; }
        else if (i < 40) { f = b ^ c ^ d;            k = 0x6ED9EBA1U; }
        else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8F1BBCDCU; }
        else             { f = b ^ c ^ d;            k = 0xCA62C1D6U; }
        u32 tmp = rotl32(a, 5) + f + e + k + w[i];
        e = d; d = c; c = rotl32(b, 30); b = a; a = tmp;
    }
    ctx->h[0] += a; ctx->h[1] += b; ctx->h[2] += c; ctx->h[3] += d; ctx->h[4] += e;
}

static void sha1_init(sha1_ctx_t *ctx) {
    ctx->h[0] = 0x67452301U;
    ctx->h[1] = 0xEFCDAB89U;
    ctx->h[2] = 0x98BADCFEU;
    ctx->h[3] = 0x10325476U;
    ctx->h[4] = 0xC3D2E1F0U;
    ctx->bitlen = 0;
    ctx->buflen = 0;
}

static void sha1_update(sha1_ctx_t *ctx, const u8 *data, u64 len) {
    for (u64 i = 0; i < len; i++) {
        ctx->buf[ctx->buflen++] = data[i];
        ctx->bitlen += 8ULL;
        if (ctx->buflen == 64U) {
            sha1_block(ctx, ctx->buf);
            ctx->buflen = 0;
        }
    }
}

static void sha1_final(sha1_ctx_t *ctx, u8 out[20]) {
    ctx->buf[ctx->buflen++] = 0x80U;
    if (ctx->buflen > 56U) {
        while (ctx->buflen < 64U) ctx->buf[ctx->buflen++] = 0;
        sha1_block(ctx, ctx->buf);
        ctx->buflen = 0;
    }
    while (ctx->buflen < 56U) ctx->buf[ctx->buflen++] = 0;
    for (int i = 0; i < 8; i++) {
        ctx->buf[56 + i] = (u8)((ctx->bitlen >> (56 - i * 8)) & 0xffULL);
    }
    sha1_block(ctx, ctx->buf);
    for (int i = 0; i < 5; i++) {
        out[i * 4]     = (u8)((ctx->h[i] >> 24) & 0xffU);
        out[i * 4 + 1] = (u8)((ctx->h[i] >> 16) & 0xffU);
        out[i * 4 + 2] = (u8)((ctx->h[i] >> 8) & 0xffU);
        out[i * 4 + 3] = (u8)(ctx->h[i] & 0xffU);
    }
}

static void sha1_oneshot(const u8 *data, u64 len, u8 out[20]) {
    sha1_ctx_t ctx;
    sha1_init(&ctx);
    sha1_update(&ctx, data, len);
    sha1_final(&ctx, out);
}

/* RFC 2104 HMAC-SHA1 */
static void hmac_sha1(const u8 *key, u64 key_len, const u8 *msg, u64 msg_len, u8 out[20]) {
    u8 kblock[64];
    u8 ipad[64];
    u8 opad[64];
    c_memset(kblock, 0, 64);
    if (key_len > 64) {
        sha1_oneshot(key, key_len, kblock);
    } else {
        c_memcpy(kblock, key, key_len);
    }
    for (int i = 0; i < 64; i++) {
        ipad[i] = (u8)(kblock[i] ^ 0x36U);
        opad[i] = (u8)(kblock[i] ^ 0x5cU);
    }
    u8 inner[20];
    sha1_ctx_t ctx;
    sha1_init(&ctx);
    sha1_update(&ctx, ipad, 64);
    sha1_update(&ctx, msg, msg_len);
    sha1_final(&ctx, inner);

    sha1_init(&ctx);
    sha1_update(&ctx, opad, 64);
    sha1_update(&ctx, inner, 20);
    sha1_final(&ctx, out);
}

/* RFC 4648 Base32 decode matching totp.ts: uppercase, ignore whitespace & trailing '=' */
static int b32_char_val(char c) {
    if (c >= 'a' && c <= 'z') c = (char)(c - 'a' + 'A');
    if (c >= 'A' && c <= 'Z') return (int)(c - 'A');
    if (c >= '2' && c <= '7') return (int)(c - '2' + 26);
    return -1;
}

static int is_ws(char c) {
    return c == ' ' || c == '\t' || c == '\r' || c == '\n';
}

static int base32_decode(const char *in, u8 *out, u64 out_cap, u64 *out_len) {
    u64 n = c_strlen(in);
    /* Strip trailing whitespace and '=' (matching .replace(/=+$/g,"").replace(/\s+/g,"")) */
    char clean[MAX_B32];
    u64 clen = 0;
    for (u64 i = 0; i < n; i++) {
        if (is_ws(in[i])) continue;
        if (clen + 1 >= MAX_B32) return 0;
        clean[clen++] = in[i];
    }
    while (clen > 0 && clean[clen - 1] == '=') clen--;

    u32 bits = 0;
    u32 value = 0;
    u64 pos = 0;
    for (u64 i = 0; i < clen; i++) {
        int idx = b32_char_val(clean[i]);
        if (idx < 0) return 0;
        value = (value << 5) | (u32)idx;
        bits += 5;
        if (bits >= 8) {
            if (pos >= out_cap) return 0;
            out[pos++] = (u8)((value >> (bits - 8)) & 0xffU);
            bits -= 8;
        }
    }
    *out_len = pos;
    return 1;
}

/* HOTP(K, counter) -> 6-digit ASCII code */
static void compute_hotp(const u8 *secret, u64 secret_len, i64 counter, char out[7]) {
    u8 msg[8];
    u64 uc = (u64)counter;
    for (int i = 0; i < 8; i++) {
        msg[i] = (u8)((uc >> (56 - i * 8)) & 0xffULL);
    }
    u8 mac[20];
    hmac_sha1(secret, secret_len, msg, 8, mac);
    u32 offset = (u32)(mac[19] & 0x0fU);
    u32 bin = (((u32)mac[offset] & 0x7fU) << 24) |
              (((u32)mac[offset + 1] & 0xffU) << 16) |
              (((u32)mac[offset + 2] & 0xffU) << 8) |
              (((u32)mac[offset + 3] & 0xffU));
    u32 code = bin % 1000000U;
    for (int i = 5; i >= 0; i--) {
        u32 q = code / 10U;
        u32 r = code - q * 10U;
        out[i] = (char)('0' + r);
        code = q;
    }
    out[6] = '\0';
}

/* Constant-time 6-byte equality */
static int ct_eq6(const char a[6], const char b[6]) {
    u8 diff = 0;
    for (int i = 0; i < 6; i++) {
        diff |= (u8)(a[i] ^ b[i]);
    }
    return diff == 0;
}

static int is_six_digits(const char *s, char out[7]) {
    /* Trim ASCII whitespace */
    u64 n = c_strlen(s);
    u64 lo = 0, hi = n;
    while (lo < hi && is_ws(s[lo])) lo++;
    while (hi > lo && is_ws(s[hi - 1])) hi--;
    if (hi - lo != 6) return 0;
    for (u64 i = 0; i < 6; i++) {
        char c = s[lo + i];
        if (c < '0' || c > '9') return 0;
        out[i] = c;
    }
    out[6] = '\0';
    return 1;
}

static i64 floor_div_period(i64 at_sec) {
    if (at_sec >= 0) return at_sec / (i64)PERIOD_SEC;
    return -(((-at_sec - 1) / (i64)PERIOD_SEC) + 1);
}

/* Percent-encoding for otpauth:// label and params (unreserved: A-Z a-z 0-9 - _ . ~) */
static void write_pct(int fd, const char *s) {
    static const char hex[] = "0123456789ABCDEF";
    for (u64 i = 0; s[i]; i++) {
        u8 c = (u8)s[i];
        int unres = (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') ||
                    (c >= '0' && c <= '9') || c == '-' || c == '_' ||
                    c == '.' || c == '~';
        if (unres) {
            write_all(fd, (const char *)&c, 1);
        } else {
            char esc[3] = { '%', hex[(c >> 4) & 0x0f], hex[c & 0x0f] };
            write_all(fd, esc, 3);
        }
    }
}

static int run_selftest(void) {
    int passed = 0;

    /* 1. SHA-1("abc") */
    u8 d[20];
    char hex[41];
    sha1_oneshot((const u8 *)"abc", 3, d);
    gs_hex_encode(d, 20, hex);
    hex[40] = '\0';
    if (!c_streq(hex, "a9993e364706816aba3e25717850c26c9cd0d89d")) return 10;
    passed++;

    /* 2. RFC 4226 Appendix D HOTP vector (secret="12345678901234567890", counter=0..2) */
    const u8 rfc_key[20] = "12345678901234567890";
    char code[7];
    compute_hotp(rfc_key, 20, 0, code);
    if (!c_streq(code, "755224")) return 11;
    compute_hotp(rfc_key, 20, 1, code);
    if (!c_streq(code, "287082")) return 12;
    compute_hotp(rfc_key, 20, 2, code);
    if (!c_streq(code, "359152")) return 13;
    passed++;

    /* 3. RFC 6238 Appendix B TOTP vector (t=59 -> step=1 -> 287082) */
    i64 step = floor_div_period(59);
    if (step != 1) return 14;
    compute_hotp(rfc_key, 20, step, code);
    if (!c_streq(code, "287082")) return 15;
    passed++;

    /* 4. Base32 decode of GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ -> "12345678901234567890" */
    u8 sec[MAX_SECRET];
    u64 slen = 0;
    if (!base32_decode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", sec, sizeof(sec), &slen)) return 16;
    if (slen != 20) return 17;
    compute_hotp(sec, slen, 0, code);
    if (!c_streq(code, "755224")) return 18;
    passed++;

    /* 5. Case-insensitive + padding + whitespace base32 */
    if (!base32_decode("gezd gnbv gy3t qojq gezd gnbv gy3t qojq====", sec, sizeof(sec), &slen)) return 19;
    if (slen != 20) return 20;
    passed++;

    /* 6. Invalid base32 rejected */
    if (base32_decode("INVALID!189", sec, sizeof(sec), &slen)) return 21;
    passed++;

    /* 7. Constant-time compare */
    if (!ct_eq6("123456", "123456")) return 22;
    if (ct_eq6("123456", "123457")) return 23;
    passed++;

    write_str(1, "{\"ok\":true,\"selftest\":");
    write_i64(1, passed);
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

    if (c_streq(argv[1], "--b32-decode")) {
        if (argc != 3) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid args\"}\n");
            return 1;
        }
        u8 sec[MAX_SECRET];
        u64 slen = 0;
        if (!base32_decode(argv[2], sec, sizeof(sec), &slen)) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid base32\"}\n");
            return 1;
        }
        char hex[MAX_SECRET * 2 + 1];
        gs_hex_encode(sec, slen, hex);
        hex[slen * 2] = '\0';
        write_str(1, "{\"ok\":true,\"hex\":\"");
        write_str(1, hex);
        write_str(1, "\",\"len\":");
        write_i64(1, (i64)slen);
        write_str(1, "}\n");
        return 0;
    }

    if (c_streq(argv[1], "--hotp")) {
        if (argc != 4) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid args\"}\n");
            return 1;
        }
        u8 sec[MAX_SECRET];
        u64 slen = 0;
        i64 counter = 0;
        if (!base32_decode(argv[2], sec, sizeof(sec), &slen) || !parse_i64_strict(argv[3], &counter) || counter < 0) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid input\"}\n");
            return 1;
        }
        char code[7];
        compute_hotp(sec, slen, counter, code);
        write_str(1, "{\"ok\":true,\"code\":\"");
        write_str(1, code);
        write_str(1, "\",\"counter\":");
        write_i64(1, counter);
        write_str(1, "}\n");
        return 0;
    }

    if (c_streq(argv[1], "--code")) {
        if (argc != 4) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid args\"}\n");
            return 1;
        }
        u8 sec[MAX_SECRET];
        u64 slen = 0;
        i64 at_sec = 0;
        if (!base32_decode(argv[2], sec, sizeof(sec), &slen) || !parse_i64_strict(argv[3], &at_sec) || at_sec < 0) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid input\"}\n");
            return 1;
        }
        i64 step = floor_div_period(at_sec);
        char code[7];
        compute_hotp(sec, slen, step, code);
        write_str(1, "{\"ok\":true,\"code\":\"");
        write_str(1, code);
        write_str(1, "\",\"step\":");
        write_i64(1, step);
        write_str(1, "}\n");
        return 0;
    }

    if (c_streq(argv[1], "--verify-step")) {
        if (argc != 6) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid args\"}\n");
            return 1;
        }
        u8 sec[MAX_SECRET];
        u64 slen = 0;
        char target[7];
        i64 window = 0;
        i64 at_sec = 0;
        if (!base32_decode(argv[2], sec, sizeof(sec), &slen)) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid base32\"}\n");
            return 1;
        }
        if (!parse_i64_strict(argv[4], &window) || window < 0 || window > 10) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid window\"}\n");
            return 1;
        }
        if (!parse_i64_strict(argv[5], &at_sec) || at_sec < 0) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid timestamp\"}\n");
            return 1;
        }
        if (!is_six_digits(argv[3], target)) {
            write_str(1, "{\"ok\":false,\"step\":null}\n");
            return 1;
        }
        i64 base = floor_div_period(at_sec);
        for (i64 i = window; i >= -window; i--) {
            i64 s = base + i;
            if (s < 0) continue;
            char cand[7];
            compute_hotp(sec, slen, s, cand);
            if (ct_eq6(cand, target)) {
                write_str(1, "{\"ok\":true,\"step\":");
                write_i64(1, s);
                write_str(1, "}\n");
                return 0;
            }
        }
        write_str(1, "{\"ok\":false,\"step\":null}\n");
        return 1;
    }

    if (c_streq(argv[1], "--otpauth")) {
        if (argc != 5) {
            write_str(1, "{\"ok\":false,\"error\":\"invalid args\"}\n");
            return 1;
        }
        write_str(1, "{\"ok\":true,\"url\":\"otpauth://totp/");
        write_pct(1, argv[2]);
        write_str(1, "%3A");
        write_pct(1, argv[3]);
        write_str(1, "?secret=");
        write_pct(1, argv[4]);
        write_str(1, "&issuer=");
        write_pct(1, argv[2]);
        write_str(1, "&algorithm=SHA1&digits=6&period=30\"}\n");
        return 0;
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
