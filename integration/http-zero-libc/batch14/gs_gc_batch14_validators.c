typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

/* Minimal Linux x86_64 syscalls (zero-libc, freestanding) */
static inline i64 sys_read(int fd, void *buf, u64 len) {
    i64 ret;
    __asm__ volatile("syscall"
                     : "=a"(ret)
                     : "a"(0L), "D"((i64)fd), "S"(buf), "d"(len)
                     : "rcx", "r11", "memory");
    return ret;
}

static inline i64 sys_write(int fd, const void *buf, u64 len) {
    i64 ret;
    __asm__ volatile("syscall"
                     : "=a"(ret)
                     : "a"(1L), "D"((i64)fd), "S"(buf), "d"(len)
                     : "rcx", "r11", "memory");
    return ret;
}

static inline __attribute__((noreturn)) void sys_exit(int code) {
    __asm__ volatile("syscall" : : "a"(231L), "D"((i64)code) : "rcx", "r11", "memory");
    __builtin_unreachable();
}

static u64 c_strlen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int c_streq(const char *a, const char *b) {
    while (*a && *a == *b) {
        a++;
        b++;
    }
    return *a == *b;
}

static void write_all(int fd, const void *buf, u64 len) {
    const u8 *p = (const u8 *)buf;
    while (len > 0) {
        i64 n = sys_write(fd, p, len);
        if (n <= 0) sys_exit(3);
        p += (u64)n;
        len -= (u64)n;
    }
}

static void write_str(int fd, const char *s) {
    write_all(fd, s, c_strlen(s));
}

#define MAX_STDIN (65536U)
#define MAX_U16   (65536U)

static u8 g_stdin[MAX_STDIN];
static u16 g_bufA[MAX_U16];
static u16 g_bufB[MAX_U16];
static u8 g_out[MAX_U16 * 4U];
static u16 g_emoji[1024U];
static u16 g_jstr[4096U];

/* Read entire stdin into g_stdin. Returns length, or -1 if exceeds MAX_STDIN. */
static i64 read_all_stdin(void) {
    u64 total = 0;
    for (;;) {
        if (total >= MAX_STDIN) {
            u8 probe;
            i64 r = sys_read(0, &probe, 1);
            if (r > 0) return -1;
            return (i64)total;
        }
        i64 n = sys_read(0, g_stdin + total, MAX_STDIN - total);
        if (n < 0) return -1;
        if (n == 0) break;
        total += (u64)n;
    }
    return (i64)total;
}

/* Decode UTF-8 bytes to UTF-16 code units (replacement char 0xFFFD on invalid). */
static u32 utf8_to_utf16(const u8 *src, u32 slen, u16 *dst, u32 dcap) {
    u32 i = 0, o = 0;
    while (i < slen) {
        u8 b0 = src[i];
        u32 cp = 0xFFFD;
        if (b0 < 0x80) {
            cp = b0;
            i += 1;
        } else if ((b0 & 0xE0) == 0xC0 && i + 1 < slen && (src[i + 1] & 0xC0) == 0x80) {
            cp = ((u32)(b0 & 0x1F) << 6) | (u32)(src[i + 1] & 0x3F);
            if (cp < 0x80) cp = 0xFFFD;
            i += 2;
        } else if ((b0 & 0xF0) == 0xE0 && i + 2 < slen &&
                   (src[i + 1] & 0xC0) == 0x80 && (src[i + 2] & 0xC0) == 0x80) {
            cp = ((u32)(b0 & 0x0F) << 12) | ((u32)(src[i + 1] & 0x3F) << 6) | (u32)(src[i + 2] & 0x3F);
            if (cp < 0x800 || (cp >= 0xD800 && cp <= 0xDFFF)) cp = 0xFFFD;
            i += 3;
        } else if ((b0 & 0xF8) == 0xF0 && i + 3 < slen &&
                   (src[i + 1] & 0xC0) == 0x80 && (src[i + 2] & 0xC0) == 0x80 &&
                   (src[i + 3] & 0xC0) == 0x80) {
            cp = ((u32)(b0 & 0x07) << 18) | ((u32)(src[i + 1] & 0x3F) << 12) |
                 ((u32)(src[i + 2] & 0x3F) << 6) | (u32)(src[i + 3] & 0x3F);
            if (cp < 0x10000 || cp > 0x10FFFF) cp = 0xFFFD;
            i += 4;
        } else {
            i += 1;
        }
        if (cp <= 0xFFFF) {
            if (o + 1 > dcap) return 0xFFFFFFFFU;
            dst[o++] = (u16)cp;
        } else {
            if (o + 2 > dcap) return 0xFFFFFFFFU;
            u32 v = cp - 0x10000;
            dst[o++] = (u16)(0xD800 + (v >> 10));
            dst[o++] = (u16)(0xDC00 + (v & 0x3FF));
        }
    }
    return o;
}

static u32 utf16_to_utf8(const u16 *src, u32 slen, u8 *dst, u32 dcap) {
    u32 i = 0, o = 0;
    while (i < slen) {
        u32 u = src[i++];
        if (u >= 0xD800 && u <= 0xDBFF && i < slen) {
            u32 lo = src[i];
            if (lo >= 0xDC00 && lo <= 0xDFFF) {
                i++;
                u = 0x10000 + (((u - 0xD800) << 10) | (lo - 0xDC00));
            }
        }
        if (u < 0x80) {
            if (o + 1 > dcap) return 0xFFFFFFFFU;
            dst[o++] = (u8)u;
        } else if (u < 0x800) {
            if (o + 2 > dcap) return 0xFFFFFFFFU;
            dst[o++] = (u8)(0xC0 | (u >> 6));
            dst[o++] = (u8)(0x80 | (u & 0x3F));
        } else if (u < 0x10000) {
            if (o + 3 > dcap) return 0xFFFFFFFFU;
            dst[o++] = (u8)(0xE0 | (u >> 12));
            dst[o++] = (u8)(0x80 | ((u >> 6) & 0x3F));
            dst[o++] = (u8)(0x80 | (u & 0x3F));
        } else {
            if (o + 4 > dcap) return 0xFFFFFFFFU;
            dst[o++] = (u8)(0xF0 | (u >> 18));
            dst[o++] = (u8)(0x80 | ((u >> 12) & 0x3F));
            dst[o++] = (u8)(0x80 | ((u >> 6) & 0x3F));
            dst[o++] = (u8)(0x80 | (u & 0x3F));
        }
    }
    return o;
}

/* ============================================================
 * Module 1: diag-redact.gs (sanitize, mask, redact)
 * ============================================================ */
static int d_is_ws(u16 u) {
    return (u >= 9 && u <= 13) || u == 32 || u == 160 || u == 5760 ||
           (u >= 8192 && u <= 8202) || u == 8232 || u == 8233 ||
           u == 8239 || u == 8287 || u == 12288 || u == 65279;
}
static int d_is_ctrl(u16 u) { return u <= 31 || u == 127; }
static int d_is_digit(u16 u) { return u >= 48 && u <= 57; }
static int d_is_alpha(u16 u) { return (u >= 65 && u <= 90) || (u >= 97 && u <= 122); }
static int d_is_alnum(u16 u) { return d_is_alpha(u) || d_is_digit(u); }
static int d_is_word(u16 u) { return d_is_alnum(u) || u == 95; }
static u16 d_lower(u16 u) { return (u >= 65 && u <= 90) ? (u16)(u + 32) : u; }
static int d_is_url_char(u16 u) { return !d_is_ws(u) && u != 34 && u != 39 && u != 60 && u != 62; }
static int d_is_email_local(u16 u) {
    return d_is_alnum(u) || u == 46 || u == 95 || u == 37 || u == 43 || u == 45;
}
static int d_is_email_domain(u16 u) { return d_is_alnum(u) || u == 46 || u == 45; }
static int d_is_blob_char(u16 u) {
    return d_is_alnum(u) || u == 43 || u == 61 || u == 95 || u == 45;
}
static int d_is_phone_sep(u16 u) {
    return d_is_ws(u) || u == 40 || u == 41 || u == 46 || u == 45;
}

static int d_emit_ascii(u16 *dst, u32 cap, u32 *w, const char *lit) {
    for (u32 k = 0; lit[k]; k++) {
        if (*w >= cap) return 1;
        dst[(*w)++] = (u16)(u8)lit[k];
    }
    return 0;
}

static int d_sanitize(const u16 *src, u32 len, u16 *dst, u32 cap, u32 *out_len) {
    u32 w = 0;
    int pend = 0;
    for (u32 i = 0; i < len; i++) {
        u16 u = src[i];
        if (d_is_ctrl(u) || d_is_ws(u)) {
            if (w > 0) pend = 1;
        } else {
            if (pend) {
                if (w + 2 > cap) return 1;
                dst[w++] = 32;
                dst[w++] = u;
                pend = 0;
            } else {
                if (w + 1 > cap) return 1;
                dst[w++] = u;
            }
        }
    }
    *out_len = w;
    return 0;
}

static u32 d_url_scheme_len(const u16 *src, u32 pos, u32 len) {
    if (pos + 8 <= len && d_lower(src[pos]) == 'h' && d_lower(src[pos + 1]) == 't' &&
        d_lower(src[pos + 2]) == 't' && d_lower(src[pos + 3]) == 'p' &&
        d_lower(src[pos + 4]) == 's' && src[pos + 5] == ':' &&
        src[pos + 6] == '/' && src[pos + 7] == '/') return 8;
    if (pos + 7 <= len && d_lower(src[pos]) == 'h' && d_lower(src[pos + 1]) == 't' &&
        d_lower(src[pos + 2]) == 't' && d_lower(src[pos + 3]) == 'p' &&
        src[pos + 4] == ':' && src[pos + 5] == '/' && src[pos + 6] == '/') return 7;
    if (pos + 6 <= len && d_lower(src[pos]) == 'w' && d_lower(src[pos + 1]) == 's' &&
        d_lower(src[pos + 2]) == 's' && src[pos + 3] == ':' &&
        src[pos + 4] == '/' && src[pos + 5] == '/') return 6;
    if (pos + 5 <= len && d_lower(src[pos]) == 'w' && d_lower(src[pos + 1]) == 's' &&
        src[pos + 2] == ':' && src[pos + 3] == '/' && src[pos + 4] == '/') return 5;
    return 0;
}

static int d_pass_url(const u16 *src, u32 len, u16 *dst, u32 cap, u32 *out_len) {
    u32 w = 0, i = 0;
    while (i < len) {
        u32 slen = 0;
        if ((i == 0 || !d_is_word(src[i - 1])) &&
            (slen = d_url_scheme_len(src, i, len)) > 0 &&
            i + slen < len && d_is_url_char(src[i + slen])) {
            u32 j = i + slen;
            while (j < len && d_is_url_char(src[j])) j++;
            if (d_emit_ascii(dst, cap, &w, "<url>")) return 1;
            i = j;
        } else {
            if (w >= cap) return 1;
            dst[w++] = src[i++];
        }
    }
    *out_len = w;
    return 0;
}

static i64 d_email_match_end(const u16 *src, u32 pos, u32 len) {
    if (!d_is_email_local(src[pos])) return -1;
    u32 lend = pos;
    while (lend < len && d_is_email_local(src[lend])) lend++;
    if (lend >= len || src[lend] != '@') return -1;
    u32 dstart = lend + 1;
    if (dstart + 3 > len) return -1;
    u32 dend = dstart;
    while (dend < len && d_is_email_domain(src[dend])) dend++;
    if (dend - dstart < 4) return -1;
    u32 alpha_run = 0;
    for (u32 k = dend; k > dstart; k--) {
        u32 idx = k - 1;
        u16 c = src[idx];
        if (d_is_alpha(c)) {
            alpha_run++;
        } else if (c == '.' && alpha_run >= 2 && idx > dstart) {
            return (i64)(idx + 1 + alpha_run);
        } else {
            alpha_run = 0;
        }
    }
    return -1;
}

static int d_pass_email(const u16 *src, u32 len, u16 *dst, u32 cap, u32 *out_len) {
    u32 w = 0, i = 0;
    while (i < len) {
        i64 mend = d_email_match_end(src, i, len);
        if (mend > (i64)i) {
            if (d_emit_ascii(dst, cap, &w, "e***@***")) return 1;
            i = (u32)mend;
        } else {
            if (w >= cap) return 1;
            dst[w++] = src[i++];
        }
    }
    *out_len = w;
    return 0;
}

static int d_pass_blob(const u16 *src, u32 len, u16 *dst, u32 cap, u32 *out_len) {
    u32 w = 0, i = 0;
    while (i < len) {
        if (!d_is_blob_char(src[i])) {
            if (w >= cap) return 1;
            dst[w++] = src[i++];
        } else {
            u32 end = i;
            while (end < len && d_is_blob_char(src[end])) end++;
            if (end - i >= 25) {
                if (d_emit_ascii(dst, cap, &w, "<blob>")) return 1;
                i = end;
            } else {
                if (w >= cap) return 1;
                dst[w++] = src[i++];
            }
        }
    }
    *out_len = w;
    return 0;
}

static i64 d_phone_match_end(const u16 *src, u32 pos, u32 len) {
    if (pos > 0 && d_is_alnum(src[pos - 1])) return -1;
    u32 p1 = (src[pos] == '+') ? pos + 1 : pos;
    if (p1 >= len || !d_is_digit(src[p1])) return -1;
    u32 digs = 0;
    u32 best = 0;
    for (u32 idx = p1; idx < len; idx++) {
        u16 c = src[idx];
        if (d_is_digit(c)) {
            digs++;
            int next_ok = (idx + 1 >= len || !d_is_alnum(src[idx + 1]));
            if (digs >= 7 && digs <= 15 && next_ok) best = idx + 1;
            if (digs >= 15) break;
        } else if (!d_is_phone_sep(c)) {
            break;
        }
    }
    return best > 0 ? (i64)best : -1;
}

static int d_pass_phone(const u16 *src, u32 len, u16 *dst, u32 cap, u32 *out_len) {
    u32 w = 0, i = 0;
    while (i < len) {
        i64 mend = d_phone_match_end(src, i, len);
        if (mend > (i64)i) {
            if (d_emit_ascii(dst, cap, &w, "#######")) return 1;
            i = (u32)mend;
        } else {
            if (w >= cap) return 1;
            dst[w++] = src[i++];
        }
    }
    *out_len = w;
    return 0;
}

static int d_pass_digits(const u16 *src, u32 len, u16 *dst, u32 cap, u32 *out_len) {
    u32 w = 0, i = 0;
    while (i < len) {
        if (!d_is_digit(src[i])) {
            if (w >= cap) return 1;
            dst[w++] = src[i++];
        } else {
            u32 end = i;
            while (end < len && d_is_digit(src[end])) end++;
            if (end - i >= 7) {
                if (d_emit_ascii(dst, cap, &w, "#######")) return 1;
                i = end;
            } else {
                if (w >= cap) return 1;
                dst[w++] = src[i++];
            }
        }
    }
    *out_len = w;
    return 0;
}

static int d_run_mask(u16 *bufA, u32 len, u16 *bufB, u32 cap, u32 *out_len) {
    u32 l1 = 0, l2 = 0, l3 = 0, l4 = 0, l5 = 0;
    if (d_pass_url(bufA, len, bufB, cap, &l1)) return 1;
    if (d_pass_email(bufB, l1, bufA, cap, &l2)) return 1;
    if (d_pass_blob(bufA, l2, bufB, cap, &l3)) return 1;
    if (d_pass_phone(bufB, l3, bufA, cap, &l4)) return 1;
    if (d_pass_digits(bufA, l4, bufB, cap, &l5)) return 1;
    *out_len = l5;
    return 0;
}

/* ============================================================
 * Module 2: crypto-stream.gs (FIPS 180-4 SHA-256 + backup code)
 * ============================================================ */
static const u32 SHA256_K[64] = {
    0x428a2f98U, 0x71374491U, 0xb5c0fbcfU, 0xe9b5dba5U, 0x3956c25bU, 0x59f111f1U, 0x923f82a4U, 0xab1c5ed5U,
    0xd807aa98U, 0x12835b01U, 0x243185beU, 0x550c7dc3U, 0x72be5d74U, 0x80deb1feU, 0x9bdc06a7U, 0xc19bf174U,
    0xe49b69c1U, 0xefbe4786U, 0x0fc19dc6U, 0x240ca1ccU, 0x2de92c6fU, 0x4a7484aaU, 0x5cb0a9dcU, 0x76f988daU,
    0x983e5152U, 0xa831c66dU, 0xb00327c8U, 0xbf597fc7U, 0xc6e00bf3U, 0xd5a79147U, 0x06ca6351U, 0x14292967U,
    0x27b70a85U, 0x2e1b2138U, 0x4d2c6dfcU, 0x53380d13U, 0x650a7354U, 0x766a0abbU, 0x81c2c92eU, 0x92722c85U,
    0xa2bfe8a1U, 0xa81a664bU, 0xc24b8b70U, 0xc76c51a3U, 0xd192e819U, 0xd6990624U, 0xf40e3585U, 0x106aa070U,
    0x19a4c116U, 0x1e376c08U, 0x2748774cU, 0x34b0bcb5U, 0x391c0cb3U, 0x4ed8aa4aU, 0x5b9cca4fU, 0x682e6ff3U,
    0x748f82eeU, 0x78a5636fU, 0x84c87814U, 0x8cc70208U, 0x90befffaU, 0xa4506cebU, 0xbef9a3f7U, 0xc67178f2U
};

static inline u32 rotr32(u32 x, u32 n) { return (x >> n) | (x << (32U - n)); }

typedef struct {
    u32 h[8];
    u32 pend[16];
    u32 plen;
    u32 tlo;
    u32 thi;
    int mode;
} Sha256Ctx;

static void sha256_init(Sha256Ctx *ctx, int mode) {
    ctx->h[0] = 0x6a09e667U;
    ctx->h[1] = 0xbb67ae85U;
    ctx->h[2] = 0x3c6ef372U;
    ctx->h[3] = 0xa54ff53aU;
    ctx->h[4] = 0x510e527fU;
    ctx->h[5] = 0x9b05688cU;
    ctx->h[6] = 0x1f83d9abU;
    ctx->h[7] = 0x5be0cd19U;
    for (u32 i = 0; i < 16; i++) ctx->pend[i] = 0;
    ctx->plen = 0;
    ctx->tlo = 0;
    ctx->thi = 0;
    ctx->mode = mode;
}

static void sha256_flush(Sha256Ctx *ctx) {
    u32 w[16];
    for (u32 i = 0; i < 16; i++) {
        w[i] = ctx->pend[i];
        ctx->pend[i] = 0;
    }
    u32 a = ctx->h[0], b = ctx->h[1], c = ctx->h[2], d = ctx->h[3];
    u32 e = ctx->h[4], f = ctx->h[5], g = ctx->h[6], h = ctx->h[7];
    for (u32 i = 0; i < 64; i++) {
        u32 j = i & 15U;
        u32 wi;
        if (i < 16) {
            wi = w[j];
        } else {
            u32 s0 = rotr32(w[(i - 15) & 15U], 7) ^ rotr32(w[(i - 15) & 15U], 18) ^ (w[(i - 15) & 15U] >> 3);
            u32 s1 = rotr32(w[(i - 2) & 15U], 17) ^ rotr32(w[(i - 2) & 15U], 19) ^ (w[(i - 2) & 15U] >> 10);
            wi = w[j] + s0 + w[(i - 7) & 15U] + s1;
            w[j] = wi;
        }
        u32 S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
        u32 ch = g ^ (e & (f ^ g));
        u32 t1 = h + S1 + ch + SHA256_K[i] + wi;
        u32 S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
        u32 maj = (a & b) | (c & (a | b));
        u32 t2 = S0 + maj;
        h = g; g = f; f = e; e = d + t1;
        d = c; c = b; b = a; a = t1 + t2;
    }
    ctx->h[0] += a; ctx->h[1] += b; ctx->h[2] += c; ctx->h[3] += d;
    ctx->h[4] += e; ctx->h[5] += f; ctx->h[6] += g; ctx->h[7] += h;
}

static void sha256_push_byte(Sha256Ctx *ctx, u8 b) {
    u32 widx = ctx->plen >> 2;
    u32 shift = 24U - 8U * (ctx->plen & 3U);
    ctx->pend[widx] |= ((u32)b) << shift;
    ctx->tlo += 1U;
    if (ctx->tlo == 0U) ctx->thi += 1U;
    ctx->plen += 1U;
    if (ctx->plen == 64U) {
        sha256_flush(ctx);
        ctx->plen = 0;
    }
}

static void sha256_feed(Sha256Ctx *ctx, const u8 *data, u32 n) {
    for (u32 i = 0; i < n; i++) {
        u8 b = data[i];
        if (ctx->mode == 1) {
            if (b == 45 || b == 32 || (b >= 9 && b <= 13)) continue;
            if (b >= 65 && b <= 90) b = (u8)(b + 32);
        }
        sha256_push_byte(ctx, b);
    }
}

static void sha256_finalize_hex(Sha256Ctx *ctx, char out_hex[66]) {
    u32 tlo = ctx->tlo, thi = ctx->thi;
    u32 widx = ctx->plen >> 2;
    u32 shift = 24U - 8U * (ctx->plen & 3U);
    ctx->pend[widx] |= 0x80U << shift;
    ctx->plen += 1U;
    if (ctx->plen == 64U) {
        sha256_flush(ctx);
        ctx->plen = 0;
    }
    if (ctx->plen > 56U) {
        sha256_flush(ctx);
        ctx->plen = 0;
    }
    ctx->pend[14] = (thi << 3) | (tlo >> 29);
    ctx->pend[15] = tlo << 3;
    sha256_flush(ctx);
    static const char HEX[] = "0123456789abcdef";
    for (u32 i = 0; i < 8; i++) {
        u32 v = ctx->h[i];
        for (u32 k = 0; k < 8; k++) {
            out_hex[i * 8 + k] = HEX[(v >> (28U - 4U * k)) & 0xFU];
        }
    }
    out_hex[64] = '\n';
    out_hex[65] = '\0';
}

/* ============================================================
 * Module 3: reaction-policy-json.gs
 * ============================================================ */
typedef struct {
    const u8 *s;
    u32 len;
    u32 pos;
    int err;
} JsonP;

static void jp_skip_ws(JsonP *p) {
    while (p->pos < p->len) {
        u8 c = p->s[p->pos];
        if (c == ' ' || c == '\t' || c == '\r' || c == '\n') p->pos++;
        else break;
    }
}

static int hex_val(u8 c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}

static int jp_parse_hex4(JsonP *p, u16 *out) {
    if (p->pos + 4 > p->len) return 0;
    u16 v = 0;
    for (int i = 0; i < 4; i++) {
        int h = hex_val(p->s[p->pos++]);
        if (h < 0) return 0;
        v = (u16)((v << 4) | (u16)h);
    }
    *out = v;
    return 1;
}

static int jp_parse_string(JsonP *p, u16 *dst, u32 dcap, u32 *out_len) {
    if (p->pos >= p->len || p->s[p->pos] != '"') { p->err = 1; return 0; }
    p->pos++;
    u32 o = 0;
    while (p->pos < p->len) {
        u8 c = p->s[p->pos++];
        if (c == '"') {
            if (out_len) *out_len = o;
            return 1;
        }
        if (c < 0x20) { p->err = 1; return 0; }
        if (c == '\\') {
            if (p->pos >= p->len) { p->err = 1; return 0; }
            u8 e = p->s[p->pos++];
            u16 u = 0;
            if (e == '"' || e == '\\' || e == '/') u = e;
            else if (e == 'b') u = '\b';
            else if (e == 'f') u = '\f';
            else if (e == 'n') u = '\n';
            else if (e == 'r') u = '\r';
            else if (e == 't') u = '\t';
            else if (e == 'u') {
                if (!jp_parse_hex4(p, &u)) { p->err = 1; return 0; }
            } else { p->err = 1; return 0; }
            if (dst) {
                if (o >= dcap) { p->err = 1; return 0; }
                dst[o++] = u;
            }
        } else if (c < 0x80) {
            if (dst) {
                if (o >= dcap) { p->err = 1; return 0; }
                dst[o++] = c;
            }
        } else {
            u32 start = p->pos - 1;
            u32 adv = 0;
            u32 cp = 0;
            if ((c & 0xE0) == 0xC0 && start + 1 < p->len && (p->s[start + 1] & 0xC0) == 0x80) {
                cp = ((u32)(c & 0x1F) << 6) | (u32)(p->s[start + 1] & 0x3F);
                if (cp < 0x80) { p->err = 1; return 0; }
                adv = 2;
            } else if ((c & 0xF0) == 0xE0 && start + 2 < p->len &&
                       (p->s[start + 1] & 0xC0) == 0x80 && (p->s[start + 2] & 0xC0) == 0x80) {
                cp = ((u32)(c & 0x0F) << 12) | ((u32)(p->s[start + 1] & 0x3F) << 6) |
                     (u32)(p->s[start + 2] & 0x3F);
                if (cp < 0x800 || (cp >= 0xD800 && cp <= 0xDFFF)) { p->err = 1; return 0; }
                adv = 3;
            } else if ((c & 0xF8) == 0xF0 && start + 3 < p->len &&
                       (p->s[start + 1] & 0xC0) == 0x80 && (p->s[start + 2] & 0xC0) == 0x80 &&
                       (p->s[start + 3] & 0xC0) == 0x80) {
                cp = ((u32)(c & 0x07) << 18) | ((u32)(p->s[start + 1] & 0x3F) << 12) |
                     ((u32)(p->s[start + 2] & 0x3F) << 6) | (u32)(p->s[start + 3] & 0x3F);
                if (cp < 0x10000 || cp > 0x10FFFF) { p->err = 1; return 0; }
                adv = 4;
            } else { p->err = 1; return 0; }
            p->pos = start + adv;
            if (dst) {
                if (cp <= 0xFFFF) {
                    if (o >= dcap) { p->err = 1; return 0; }
                    dst[o++] = (u16)cp;
                } else {
                    if (o + 2 > dcap) { p->err = 1; return 0; }
                    u32 v = cp - 0x10000;
                    dst[o++] = (u16)(0xD800 + (v >> 10));
                    dst[o++] = (u16)(0xDC00 + (v & 0x3FF));
                }
            }
        }
    }
    p->err = 1;
    return 0;
}

static int jp_match_lit(JsonP *p, const char *lit) {
    u64 n = c_strlen(lit);
    if (p->pos + n > p->len) { p->err = 1; return 0; }
    for (u64 i = 0; i < n; i++) {
        if (p->s[p->pos + i] != (u8)lit[i]) { p->err = 1; return 0; }
    }
    p->pos += (u32)n;
    return 1;
}

static int jp_parse_number(JsonP *p, int *out_nonzero) {
    u32 start = p->pos;
    if (p->pos < p->len && p->s[p->pos] == '-') p->pos++;
    if (p->pos >= p->len) { p->err = 1; return 0; }
    if (p->s[p->pos] == '0') {
        p->pos++;
    } else if (p->s[p->pos] >= '1' && p->s[p->pos] <= '9') {
        p->pos++;
        while (p->pos < p->len && p->s[p->pos] >= '0' && p->s[p->pos] <= '9') p->pos++;
    } else { p->err = 1; return 0; }
    if (p->pos < p->len && p->s[p->pos] == '.') {
        p->pos++;
        if (p->pos >= p->len || p->s[p->pos] < '0' || p->s[p->pos] > '9') { p->err = 1; return 0; }
        while (p->pos < p->len && p->s[p->pos] >= '0' && p->s[p->pos] <= '9') p->pos++;
    }
    u32 end_sig = p->pos;
    if (p->pos < p->len && (p->s[p->pos] == 'e' || p->s[p->pos] == 'E')) {
        p->pos++;
        if (p->pos < p->len && (p->s[p->pos] == '+' || p->s[p->pos] == '-')) p->pos++;
        if (p->pos >= p->len || p->s[p->pos] < '0' || p->s[p->pos] > '9') { p->err = 1; return 0; }
        while (p->pos < p->len && p->s[p->pos] >= '0' && p->s[p->pos] <= '9') p->pos++;
    }
    if (out_nonzero) {
        int nz = 0;
        for (u32 i = start; i < end_sig; i++) {
            if (p->s[i] >= '1' && p->s[i] <= '9') { nz = 1; break; }
        }
        *out_nonzero = nz;
    }
    return 1;
}

static int jp_skip_value(JsonP *p, int depth, int *out_truthy) {
    if (depth > 64) { p->err = 1; return 0; }
    jp_skip_ws(p);
    if (p->pos >= p->len) { p->err = 1; return 0; }
    u8 c = p->s[p->pos];
    if (c == '{') {
        p->pos++;
        jp_skip_ws(p);
        if (p->pos < p->len && p->s[p->pos] == '}') {
            p->pos++;
            if (out_truthy) *out_truthy = 1;
            return 1;
        }
        for (;;) {
            jp_skip_ws(p);
            if (!jp_parse_string(p, 0, 0, 0)) return 0;
            jp_skip_ws(p);
            if (p->pos >= p->len || p->s[p->pos] != ':') { p->err = 1; return 0; }
            p->pos++;
            if (!jp_skip_value(p, depth + 1, 0)) return 0;
            jp_skip_ws(p);
            if (p->pos >= p->len) { p->err = 1; return 0; }
            if (p->s[p->pos] == ',') { p->pos++; continue; }
            if (p->s[p->pos] == '}') { p->pos++; break; }
            p->err = 1; return 0;
        }
        if (out_truthy) *out_truthy = 1;
        return 1;
    }
    if (c == '[') {
        p->pos++;
        jp_skip_ws(p);
        if (p->pos < p->len && p->s[p->pos] == ']') {
            p->pos++;
            if (out_truthy) *out_truthy = 1;
            return 1;
        }
        for (;;) {
            if (!jp_skip_value(p, depth + 1, 0)) return 0;
            jp_skip_ws(p);
            if (p->pos >= p->len) { p->err = 1; return 0; }
            if (p->s[p->pos] == ',') { p->pos++; continue; }
            if (p->s[p->pos] == ']') { p->pos++; break; }
            p->err = 1; return 0;
        }
        if (out_truthy) *out_truthy = 1;
        return 1;
    }
    if (c == '"') {
        u32 start = p->pos;
        if (!jp_parse_string(p, 0, 0, 0)) return 0;
        if (out_truthy) *out_truthy = (p->pos - start > 2) ? 1 : 0;
        return 1;
    }
    if (c == 't') {
        if (!jp_match_lit(p, "true")) return 0;
        if (out_truthy) *out_truthy = 1;
        return 1;
    }
    if (c == 'f') {
        if (!jp_match_lit(p, "false")) return 0;
        if (out_truthy) *out_truthy = 0;
        return 1;
    }
    if (c == 'n') {
        if (!jp_match_lit(p, "null")) return 0;
        if (out_truthy) *out_truthy = 0;
        return 1;
    }
    if (c == '-' || (c >= '0' && c <= '9')) {
        return jp_parse_number(p, out_truthy);
    }
    p->err = 1;
    return 0;
}

static int u16_eq_ascii(const u16 *a, u32 alen, const char *lit) {
    u64 n = c_strlen(lit);
    if (alen != (u32)n) return 0;
    for (u32 i = 0; i < alen; i++) {
        if (a[i] != (u16)(u8)lit[i]) return 0;
    }
    return 1;
}

static int u16_eq(const u16 *a, u32 alen, const u16 *b, u32 blen) {
    if (alen != blen) return 0;
    for (u32 i = 0; i < alen; i++) {
        if (a[i] != b[i]) return 0;
    }
    return 1;
}

static int reaction_policy_allows(const u8 *json, u32 jlen, const u16 *emoji, u32 elen) {
    JsonP p = { json, jlen, 0, 0 };
    jp_skip_ws(&p);
    if (p.pos >= p.len || p.s[p.pos] != '{') return 1; /* fail-open non-object */
    p.pos++;

    int has_disabled = 0;
    int disabled_truthy = 0;
    int has_allowed = 0;
    int allowed_is_array = 0;
    int allowed_match = 0;

    jp_skip_ws(&p);
    if (p.pos < p.len && p.s[p.pos] == '}') {
        p.pos++;
    } else {
        for (;;) {
            jp_skip_ws(&p);
            u32 klen = 0;
            if (!jp_parse_string(&p, g_jstr, 4096U, &klen)) return 1;
            int is_dis = u16_eq_ascii(g_jstr, klen, "disabled");
            int is_all = u16_eq_ascii(g_jstr, klen, "allowed");
            jp_skip_ws(&p);
            if (p.pos >= p.len || p.s[p.pos] != ':') return 1;
            p.pos++;
            jp_skip_ws(&p);
            if (is_dis) {
                int tr = 0;
                if (!jp_skip_value(&p, 1, &tr)) return 1;
                has_disabled = 1;
                disabled_truthy = tr;
            } else if (is_all) {
                has_allowed = 1;
                allowed_match = 0;
                if (p.pos < p.len && p.s[p.pos] == '[') {
                    allowed_is_array = 1;
                    p.pos++;
                    jp_skip_ws(&p);
                    if (p.pos < p.len && p.s[p.pos] == ']') {
                        p.pos++;
                    } else {
                        for (;;) {
                            jp_skip_ws(&p);
                            if (p.pos < p.len && p.s[p.pos] == '"') {
                                u32 slen = 0;
                                if (!jp_parse_string(&p, g_jstr, 4096U, &slen)) return 1;
                                if (u16_eq(g_jstr, slen, emoji, elen)) allowed_match = 1;
                            } else {
                                if (!jp_skip_value(&p, 2, 0)) return 1;
                            }
                            jp_skip_ws(&p);
                            if (p.pos >= p.len) return 1;
                            if (p.s[p.pos] == ',') { p.pos++; continue; }
                            if (p.s[p.pos] == ']') { p.pos++; break; }
                            return 1;
                        }
                    }
                } else {
                    allowed_is_array = 0;
                    if (!jp_skip_value(&p, 1, 0)) return 1;
                }
            } else {
                if (!jp_skip_value(&p, 1, 0)) return 1;
            }
            jp_skip_ws(&p);
            if (p.pos >= p.len) return 1;
            if (p.s[p.pos] == ',') { p.pos++; continue; }
            if (p.s[p.pos] == '}') { p.pos++; break; }
            return 1;
        }
    }
    jp_skip_ws(&p);
    if (p.pos != p.len) return 1; /* malformed trailing bytes -> fail-open */
    if (has_disabled && disabled_truthy) return 0;
    if (!has_allowed || !allowed_is_array) return 1;
    return allowed_match ? 1 : 0;
}

static int parse_u32(const char *s, u32 *out) {
    if (!s[0]) return 0;
    u64 v = 0;
    for (u32 i = 0; s[i]; i++) {
        if (s[i] < '0' || s[i] > '9') return 0;
        v = v * 10 + (u64)(s[i] - '0');
        if (v > 0x7FFFFFFFU) return 0;
    }
    *out = (u32)v;
    return 1;
}

/* Referenced from gs_rt_fs.s / gs_rt_arena.s linkage */
int gs_main(int argc, char **argv) {
    if (argc < 2) {
        write_str(2, "ERR usage\n");
        return 2;
    }
    const char *cmd = argv[1];

    if (c_streq(cmd, "diag-sanitize")) {
        if (argc != 2) { write_str(2, "ERR argc\n"); return 2; }
        i64 n = read_all_stdin();
        if (n < 0) { write_str(2, "ERR stdin\n"); return 2; }
        u32 ulen = utf8_to_utf16(g_stdin, (u32)n, g_bufA, MAX_U16);
        if (ulen == 0xFFFFFFFFU) { write_str(2, "ERR cap\n"); return 2; }
        u32 olen = 0;
        if (d_sanitize(g_bufA, ulen, g_bufB, MAX_U16, &olen)) { write_str(2, "ERR cap\n"); return 2; }
        u32 blen = utf16_to_utf8(g_bufB, olen, g_out, MAX_U16 * 4U);
        if (blen == 0xFFFFFFFFU) { write_str(2, "ERR cap\n"); return 2; }
        write_all(1, g_out, blen);
        return 0;
    }

    if (c_streq(cmd, "diag-mask")) {
        if (argc != 2) { write_str(2, "ERR argc\n"); return 2; }
        i64 n = read_all_stdin();
        if (n < 0) { write_str(2, "ERR stdin\n"); return 2; }
        u32 ulen = utf8_to_utf16(g_stdin, (u32)n, g_bufA, MAX_U16);
        if (ulen == 0xFFFFFFFFU) { write_str(2, "ERR cap\n"); return 2; }
        u32 olen = 0;
        if (d_run_mask(g_bufA, ulen, g_bufB, MAX_U16, &olen)) { write_str(2, "ERR cap\n"); return 2; }
        u32 blen = utf16_to_utf8(g_bufB, olen, g_out, MAX_U16 * 4U);
        if (blen == 0xFFFFFFFFU) { write_str(2, "ERR cap\n"); return 2; }
        write_all(1, g_out, blen);
        return 0;
    }

    if (c_streq(cmd, "diag-redact")) {
        if (argc != 3) { write_str(2, "ERR argc\n"); return 2; }
        u32 max_chars = 0;
        if (!parse_u32(argv[2], &max_chars)) { write_str(2, "ERR max_chars\n"); return 2; }
        i64 n = read_all_stdin();
        if (n < 0) { write_str(2, "ERR stdin\n"); return 2; }
        u32 ulen = utf8_to_utf16(g_stdin, (u32)n, g_bufA, MAX_U16);
        if (ulen == 0xFFFFFFFFU) { write_str(2, "ERR cap\n"); return 2; }
        u32 slen = 0;
        if (d_sanitize(g_bufA, ulen, g_bufB, MAX_U16, &slen)) { write_str(2, "ERR cap\n"); return 2; }
        u32 olen = 0;
        if (d_run_mask(g_bufB, slen, g_bufA, MAX_U16, &olen)) { write_str(2, "ERR cap\n"); return 2; }
        if (olen > max_chars) olen = max_chars;
        u32 blen = utf16_to_utf8(g_bufA, olen, g_out, MAX_U16 * 4U);
        if (blen == 0xFFFFFFFFU) { write_str(2, "ERR cap\n"); return 2; }
        write_all(1, g_out, blen);
        return 0;
    }

    if (c_streq(cmd, "sha256-hex") || c_streq(cmd, "backup-code-hash")) {
        if (argc != 2) { write_str(2, "ERR argc\n"); return 2; }
        int mode = c_streq(cmd, "backup-code-hash") ? 1 : 0;
        Sha256Ctx ctx;
        sha256_init(&ctx, mode);
        for (;;) {
            i64 n = sys_read(0, g_stdin, MAX_STDIN);
            if (n < 0) { write_str(2, "ERR stdin\n"); return 2; }
            if (n == 0) break;
            sha256_feed(&ctx, g_stdin, (u32)n);
        }
        char hex[66];
        sha256_finalize_hex(&ctx, hex);
        write_all(1, hex, 65);
        return 0;
    }

    if (c_streq(cmd, "reaction-policy-json")) {
        if (argc != 3) { write_str(2, "ERR argc\n"); return 2; }
        i64 n = read_all_stdin();
        if (n < 0) { write_str(2, "ERR stdin\n"); return 2; }
        const u8 *earg = (const u8 *)argv[2];
        u32 elen = utf8_to_utf16(earg, (u32)c_strlen(argv[2]), g_emoji, 1024U);
        if (elen == 0xFFFFFFFFU) { write_str(2, "ERR emoji\n"); return 2; }
        int allow = reaction_policy_allows(g_stdin, (u32)n, g_emoji, elen);
        write_str(1, allow ? "1\n" : "0\n");
        return 0;
    }

    write_str(2, "ERR unknown_cmd\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile(
        "xor %%rbp, %%rbp\n"
        "mov (%%rsp), %%rdi\n"
        "lea 8(%%rsp), %%rsi\n"
        "and $-16, %%rsp\n"
        "call gs_main\n"
        "mov %%eax, %%edi\n"
        "mov $231, %%eax\n"
        "syscall\n"
        : : : "memory"
    );
}
