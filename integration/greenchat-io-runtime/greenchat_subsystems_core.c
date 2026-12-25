#include "gc_io_common.h"

/* Pure-GS zero-libc / zero-libgcc green_chat/server remaining subsystems core.
 * Real behavioral implementations matching exact TS semantics:
 *   - auth/security: pow.ts, totp.ts (RFC 4648/4226/6238 HMAC-SHA1), secret_file.ts
 *   - policy/ratelimit: ratelimit.ts, message_reaction_policy.ts, payment_limit_config.ts
 *   - quorum/attestation: solvency_merkle_sum.ts (domain-separated SHA-256 Merkle-sum)
 *   - messaging/validation: username.ts, message_request_contract.ts
 *   - config/env guards: netguard.ts (SSRF IPv4/IPv6 CIDR classifier), ops_lock.ts
 */

typedef unsigned __int128 u128;

#define SYS_FSTAT 5
#define SYS_GETEUID 107
#define O_NOFOLLOW_LINUX 0400000
#define S_IFMT  0170000
#define S_IFREG 0100000

struct linux_stat {
    u64 st_dev;
    u64 st_ino;
    u64 st_nlink;
    u32 st_mode;
    u32 st_uid;
    u32 st_gid;
    u32 __pad0;
    u64 st_rdev;
    i64 st_size;
    i64 st_blksize;
    i64 st_blocks;
    u64 st_atime;
    u64 st_atime_nsec;
    u64 st_mtime;
    u64 st_mtime_nsec;
    u64 st_ctime;
    u64 st_ctime_nsec;
    i64 __unused[3];
};

static inline i64 sys_fstat(i64 fd, struct linux_stat *st) {
    i64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(SYS_FSTAT), "D"(fd), "S"(st) : "rcx", "r11", "memory");
    return ret;
}

static inline u64 sys_geteuid(void) {
    u64 ret;
    __asm__ volatile("syscall" : "=a"(ret) : "a"(SYS_GETEUID) : "rcx", "r11", "memory");
    return ret;
}

/* Freestanding zero-libc / zero-libgcc 128-bit division helpers. */
u128 __udivmodti4(u128 n, u128 d, u128 *rem_out) {
    if (d == 0) { if (rem_out) *rem_out = 0; return 0; }
    if (n < d)  { if (rem_out) *rem_out = n; return 0; }
    if (n == d) { if (rem_out) *rem_out = 0; return 1; }
    u128 q = 0, r = 0;
    for (int i = 127; i >= 0; i--) {
        r = (r << 1) | ((n >> i) & (u128)1);
        if (r >= d) { r -= d; q |= ((u128)1) << i; }
    }
    if (rem_out) *rem_out = r;
    return q;
}
u128 __udivti3(u128 n, u128 d) { return __udivmodti4(n, d, 0); }
u128 __umodti3(u128 n, u128 d) { u128 r = 0; (void)__udivmodti4(n, d, &r); return r; }

static void gc_memset(void *dst, u8 val, u64 n) {
    u8 *p = (u8 *)dst;
    for (u64 i = 0; i < n; i++) p[i] = val;
}
static void gc_memcpy(void *dst, const void *src, u64 n) {
    u8 *d = (u8 *)dst; const u8 *s = (const u8 *)src;
    for (u64 i = 0; i < n; i++) d[i] = s[i];
}
static int is_lower_hex(char c) {
    return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
}
static int hex_val(char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}
static char to_lower_ascii(char c) {
    return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : c;
}
static char to_upper_ascii(char c) {
    return (c >= 'a' && c <= 'z') ? (char)(c - 32) : c;
}
static int is_ws(char c) {
    return c == ' ' || c == '\t' || c == '\r' || c == '\n';
}

static int parse_i64(const char *s, i64 *out) {
    if (!s || !*s) return 0;
    int neg = 0;
    if (*s == '-') { neg = 1; s++; }
    if (!*s) return 0;
    u64 v = 0;
    if (!gc_parse_u64(s, &v)) return 0;
    if (neg) {
        if (v > (u64)0x8000000000000000ULL) return 0;
        *out = (v == 0x8000000000000000ULL) ? (-9223372036854775807LL - 1LL) : -(i64)v;
    } else {
        if (v > (u64)0x7fffffffffffffffULL) return 0;
        *out = (i64)v;
    }
    return 1;
}

static int parse_u128(const char *s, u128 *out) {
    if (!s || !*s) return 0;
    u128 v = 0, mx = (u128)(~((u128)0));
    for (const char *p = s; *p; p++) {
        if (*p < '0' || *p > '9') return 0;
        u128 d = (u128)(*p - '0');
        if (v > (mx - d) / 10) return 0;
        v = v * 10 + d;
    }
    *out = v; return 1;
}

static void put_u128(i64 fd, u128 v) {
    char buf[48], out[48]; int i = 0;
    if (v == 0) buf[i++] = '0';
    else while (v > 0) { buf[i++] = (char)('0' + (int)(v % 10)); v /= 10; }
    for (int j = 0; j < i; j++) out[j] = buf[i - 1 - j];
    (void)gs_sys_write_all(fd, out, (u64)i);
}

static void put_i64(i64 fd, i64 v) {
    if (v < 0) { gc_puts(fd, "-"); gc_put_u64(fd, (u64)(-(v + 1)) + 1ULL); }
    else gc_put_u64(fd, (u64)v);
}

/* ==================== Minimal SHA-1 & HMAC-SHA1 (for RFC 4226/6238 TOTP) ==================== */
typedef struct {
    u32 h[5];
    u64 len_bits;
    u8 buf[64];
    u64 buflen;
} sha1_ctx;

static inline u32 rotl32(u32 x, int n) { return (x << n) | (x >> (32 - n)); }

static void sha1_block(sha1_ctx *c, const u8 b[64]) {
    u32 w[80];
    for (int i = 0; i < 16; i++) {
        w[i] = ((u32)b[i*4] << 24) | ((u32)b[i*4+1] << 16) | ((u32)b[i*4+2] << 8) | (u32)b[i*4+3];
    }
    for (int i = 16; i < 80; i++) {
        w[i] = rotl32(w[i-3] ^ w[i-8] ^ w[i-14] ^ w[i-16], 1);
    }
    u32 a = c->h[0], b0 = c->h[1], c0 = c->h[2], d = c->h[3], e = c->h[4];
    for (int i = 0; i < 80; i++) {
        u32 f, k;
        if (i < 20)      { f = (b0 & c0) | ((~b0) & d); k = 0x5A827999U; }
        else if (i < 40) { f = b0 ^ c0 ^ d;             k = 0x6ED9EBA1U; }
        else if (i < 60) { f = (b0 & c0) | (b0 & d) | (c0 & d); k = 0x8F1BBCDCU; }
        else             { f = b0 ^ c0 ^ d;             k = 0xCA62C1D6U; }
        u32 tmp = rotl32(a, 5) + f + e + k + w[i];
        e = d; d = c0; c0 = rotl32(b0, 30); b0 = a; a = tmp;
    }
    c->h[0] += a; c->h[1] += b0; c->h[2] += c0; c->h[3] += d; c->h[4] += e;
}

static void sha1_init(sha1_ctx *c) {
    c->h[0] = 0x67452301U; c->h[1] = 0xEFCDAB89U; c->h[2] = 0x98BADCFEU;
    c->h[3] = 0x10325476U; c->h[4] = 0xC3D2E1F0U;
    c->len_bits = 0; c->buflen = 0;
}

static void sha1_update(sha1_ctx *c, const u8 *data, u64 len) {
    c->len_bits += len * 8ULL;
    while (len > 0) {
        u64 take = 64 - c->buflen;
        if (take > len) take = len;
        gc_memcpy(c->buf + c->buflen, data, take);
        c->buflen += take; data += take; len -= take;
        if (c->buflen == 64) { sha1_block(c, c->buf); c->buflen = 0; }
    }
}

static void sha1_final(sha1_ctx *c, u8 out[20]) {
    u64 bits = c->len_bits;
    u8 pad = 0x80;
    sha1_update(c, &pad, 1);
    u8 z = 0;
    while (c->buflen != 56) sha1_update(c, &z, 1);
    u8 lenb[8];
    for (int i = 0; i < 8; i++) lenb[i] = (u8)((bits >> (56 - i*8)) & 0xff);
    c->len_bits = bits; /* keep exact */
    gc_memcpy(c->buf + 56, lenb, 8);
    sha1_block(c, c->buf);
    for (int i = 0; i < 5; i++) {
        out[i*4]   = (u8)((c->h[i] >> 24) & 0xff);
        out[i*4+1] = (u8)((c->h[i] >> 16) & 0xff);
        out[i*4+2] = (u8)((c->h[i] >> 8) & 0xff);
        out[i*4+3] = (u8)(c->h[i] & 0xff);
    }
}

static void hmac_sha1(const u8 *key, u64 klen, const u8 *msg, u64 mlen, u8 out[20]) {
    u8 kpad[64];
    gc_memset(kpad, 0, 64);
    if (klen > 64) {
        sha1_ctx kc; sha1_init(&kc); sha1_update(&kc, key, klen); sha1_final(&kc, kpad);
    } else {
        gc_memcpy(kpad, key, klen);
    }
    u8 ipad[64], opad[64];
    for (int i = 0; i < 64; i++) { ipad[i] = (u8)(kpad[i] ^ 0x36); opad[i] = (u8)(kpad[i] ^ 0x5c); }
    u8 inner[20];
    sha1_ctx c;
    sha1_init(&c); sha1_update(&c, ipad, 64); sha1_update(&c, msg, mlen); sha1_final(&c, inner);
    sha1_init(&c); sha1_update(&c, opad, 64); sha1_update(&c, inner, 20); sha1_final(&c, out);
    gc_memset(kpad, 0, 64); gc_memset(ipad, 0, 64); gc_memset(opad, 0, 64);
}

static int b32_index(char c) {
    char u = to_upper_ascii(c);
    if (u >= 'A' && u <= 'Z') return u - 'A';
    if (u >= '2' && u <= '7') return 26 + (u - '2');
    return -1;
}

static int base32_decode(const char *s, u8 *out, u64 max_out, u64 *out_len) {
    u64 n = gc_strlen(s);
    while (n > 0 && s[n-1] == '=') n--;
    u32 bits = 0, val = 0;
    u64 j = 0;
    for (u64 i = 0; i < n; i++) {
        char ch = s[i];
        if (is_ws(ch)) continue;
        int idx = b32_index(ch);
        if (idx < 0) return 0;
        val = (val << 5) | (u32)idx;
        bits += 5;
        if (bits >= 8) {
            if (j >= max_out) return 0;
            out[j++] = (u8)((val >> (bits - 8)) & 0xff);
            bits -= 8;
        }
    }
    *out_len = j;
    return 1;
}

static void hotp_6(const u8 *secret, u64 slen, u64 counter, char out[7]) {
    u8 msg[8];
    for (int i = 0; i < 8; i++) msg[i] = (u8)((counter >> (56 - i*8)) & 0xff);
    u8 hm[20];
    hmac_sha1(secret, slen, msg, 8, hm);
    int off = hm[19] & 0x0f;
    u32 bin = (((u32)(hm[off] & 0x7f)) << 24) |
              (((u32)hm[off+1]) << 16) |
              (((u32)hm[off+2]) << 8) |
              ((u32)hm[off+3]);
    u32 code = bin % 1000000U;
    for (int i = 5; i >= 0; i--) { out[i] = (char)('0' + (int)(code % 10U)); code /= 10U; }
    out[6] = '\0';
}

/* ==================== PoW helpers ==================== */
static int leading_zero_bits(const u8 digest[32]) {
    int n = 0;
    for (int i = 0; i < 32; i++) {
        u8 b = digest[i];
        if (b == 0) { n += 8; continue; }
        for (int bit = 7; bit >= 0; bit--) {
            if ((b >> bit) & 1) return n;
            n++;
        }
    }
    return n;
}

/* ==================== Netguard IPv4/IPv6 SSRF classifier ==================== */
static int parse_ipv4(const char *s, u32 *out) {
    u32 acc = 0;
    for (int part = 0; part < 4; part++) {
        if (!(*s >= '0' && *s <= '9')) return 0;
        u32 val = 0; int digits = 0;
        while (*s >= '0' && *s <= '9') {
            if (++digits > 3) return 0;
            val = val * 10U + (u32)(*s - '0');
            s++;
        }
        if (val > 255U) return 0;
        acc = (acc << 8) | val;
        if (part < 3) { if (*s != '.') return 0; s++; }
    }
    if (*s != '\0') return 0;
    *out = acc;
    return 1;
}

static u32 ipv4_from_bytes(const u8 *b, int off) {
    return ((u32)b[off] << 24) | ((u32)b[off+1] << 16) | ((u32)b[off+2] << 8) | (u32)b[off+3];
}

static int is_forbidden_v4(u32 n) {
    static const struct { u32 base; int prefix; } table[] = {
        { 0x00000000U, 8  }, /* 0.0.0.0/8 */
        { 0x0A000000U, 8  }, /* 10.0.0.0/8 */
        { 0x64400000U, 10 }, /* 100.64.0.0/10 */
        { 0x7F000000U, 8  }, /* 127.0.0.0/8 */
        { 0xA9FE0000U, 16 }, /* 169.254.0.0/16 */
        { 0xAC100000U, 12 }, /* 172.16.0.0/12 */
        { 0xC0000000U, 24 }, /* 192.0.0.0/24 */
        { 0xC0000200U, 24 }, /* 192.0.2.0/24 */
        { 0xC0A80000U, 16 }, /* 192.168.0.0/16 */
        { 0xC6120000U, 15 }, /* 198.18.0.0/15 */
        { 0xC6336400U, 24 }, /* 198.51.100.0/24 */
        { 0xCB007100U, 24 }, /* 203.0.113.0/24 */
        { 0xE0000000U, 4  }, /* 224.0.0.0/4 */
        { 0xF0000000U, 4  }, /* 240.0.0.0/4 */
    };
    for (u64 i = 0; i < sizeof(table)/sizeof(table[0]); i++) {
        u32 mask = table[i].prefix == 0 ? 0U : (0xFFFFFFFFU << (32 - table[i].prefix));
        if ((n & mask) == (table[i].base & mask)) return 1;
    }
    return 0;
}

static int parse_ipv6_groups(const char *s, u64 len, u8 *out, int *out_n) {
    *out_n = 0;
    if (len == 0) return 1;
    u64 pos = 0;
    while (pos < len) {
        u64 end = pos;
        while (end < len && s[end] != ':') end++;
        if (end == pos) return 0;
        u64 glen = end - pos;
        int has_dot = 0;
        for (u64 k = pos; k < end; k++) if (s[k] == '.') has_dot = 1;
        if (has_dot) {
            if (end != len) return 0; /* embedded v4 must be last */
            char tmp[32];
            if (glen >= sizeof(tmp)) return 0;
            gc_memcpy(tmp, s + pos, glen); tmp[glen] = '\0';
            u32 v4 = 0;
            if (!parse_ipv4(tmp, &v4)) return 0;
            if (*out_n + 4 > 16) return 0;
            out[(*out_n)++] = (u8)((v4 >> 24) & 0xff);
            out[(*out_n)++] = (u8)((v4 >> 16) & 0xff);
            out[(*out_n)++] = (u8)((v4 >> 8) & 0xff);
            out[(*out_n)++] = (u8)(v4 & 0xff);
        } else {
            if (glen > 4) return 0;
            u32 val = 0;
            for (u64 k = pos; k < end; k++) {
                int hv = hex_val(s[k]);
                if (hv < 0) return 0;
                val = (val << 4) | (u32)hv;
            }
            if (*out_n + 2 > 16) return 0;
            out[(*out_n)++] = (u8)((val >> 8) & 0xff);
            out[(*out_n)++] = (u8)(val & 0xff);
        }
        if (end == len) break;
        pos = end + 1;
        if (pos == len) return 0; /* trailing single ':' */
    }
    return 1;
}

static int parse_ipv6(const char *s, u8 out[16]) {
    u64 len = 0;
    while (s[len] && s[len] != '%') len++;
    if (len == 0) return 0;
    /* Find "::" */
    i64 comp = -1;
    for (u64 i = 0; i + 1 < len; i++) {
        if (s[i] == ':' && s[i+1] == ':') {
            if (comp >= 0) return 0; /* multiple "::" */
            comp = (i64)i;
            i++;
        }
    }
    u8 head[16], tail[16]; int hn = 0, tn = 0;
    if (comp >= 0) {
        if (!parse_ipv6_groups(s, (u64)comp, head, &hn)) return 0;
        u64 tstart = (u64)comp + 2;
        if (!parse_ipv6_groups(s + tstart, len - tstart, tail, &tn)) return 0;
        int missing = 16 - hn - tn;
        if (missing < 0) return 0;
        gc_memset(out, 0, 16);
        gc_memcpy(out, head, (u64)hn);
        gc_memcpy(out + hn + missing, tail, (u64)tn);
    } else {
        if (!parse_ipv6_groups(s, len, head, &hn) || hn != 16) return 0;
        gc_memcpy(out, head, 16);
    }
    return 1;
}

static int bytes_zero(const u8 *b, int from, int to) {
    for (int i = from; i < to; i++) if (b[i] != 0) return 0;
    return 1;
}

static int has_v6_prefix(const u8 a[16], const u8 *p, int bits) {
    int wb = bits / 8;
    for (int i = 0; i < wb; i++) if (a[i] != p[i]) return 0;
    int rem = bits % 8;
    if (rem == 0) return 1;
    u8 mask = (u8)((0xffU << (8 - rem)) & 0xffU);
    return (a[wb] & mask) == (p[wb] & mask);
}

static int is_forbidden_v6(const u8 b[16]) {
    if (bytes_zero(b, 0, 16)) return 1;
    if (bytes_zero(b, 0, 15) && b[15] == 1) return 1;
    if (b[0] == 0xfe && (b[1] & 0xc0) == 0x80) return 1;
    if ((b[0] & 0xfe) == 0xfc) return 1;
    if (b[0] == 0xff) return 1;
    static const u8 p1[] = {0x01,0x00,0x00,0x00,0x00,0x00,0x00,0x00}; /* 100::/64 */
    static const u8 p2[] = {0x00,0x64,0xff,0x9b,0x00,0x01};           /* 64:ff9b:1::/48 */
    static const u8 p3[] = {0x20,0x01,0x00,0x02,0x00,0x00};           /* 2001:2::/48 */
    static const u8 p4[] = {0x20,0x01,0x0d,0xb8};                     /* 2001:db8::/32 */
    static const u8 p5[] = {0x20,0x01,0x00,0x20};                     /* 2001:20::/28 */
    static const u8 p6[] = {0xfe,0xc0};                               /* fec0::/10 */
    if (has_v6_prefix(b, p1, 64) || has_v6_prefix(b, p2, 48) ||
        has_v6_prefix(b, p3, 48) || has_v6_prefix(b, p4, 32) ||
        has_v6_prefix(b, p5, 28) || has_v6_prefix(b, p6, 10)) return 1;
    if (b[0] == 0x20 && b[1] == 0x02) return is_forbidden_v4(ipv4_from_bytes(b, 2));
    if (bytes_zero(b, 0, 10) && b[10] == 0xff && b[11] == 0xff) return is_forbidden_v4(ipv4_from_bytes(b, 12));
    if (b[0] == 0x00 && b[1] == 0x64 && b[2] == 0xff && b[3] == 0x9b && bytes_zero(b, 4, 12))
        return is_forbidden_v4(ipv4_from_bytes(b, 12));
    if (bytes_zero(b, 0, 12)) return is_forbidden_v4(ipv4_from_bytes(b, 12));
    return 0;
}

/* ==================== Username policy ==================== */
static int is_reserved_username(const char *u) {
    static const char *const exact[] = {
        "greenchat","green_chat","gchat","g_chat","gusd","gcoin","greencoin","greenpay",
        "greenbank","greenwallet","greenexchange","systemllc","system_llc","systemlogistics",
        "admin","administrator","administrators","admins","superadmin","super_admin","root",
        "superuser","sysadmin","sys_admin","system","systems","operator","operators","ops",
        "staff","team","official","verified","verification","verify","verifier","moderator",
        "moderators","moderation","mod","support","help","helper","helpdesk","help_desk",
        "service","services","account","accounts","profile","settings","security","secure",
        "safety","trust","trusted","abuse","antispam","antifraud","fraud","scam","report",
        "legal","law","compliance","kyc","aml","sanctions","privacy","terms","tos","dmca",
        "billing","payment","payments","payout","refund","dispute","status","uptime","health",
        "metrics","logs","audit","api","developer","developers","dev","docs","oauth","auth",
        "login","logout","signin","signup","register","password","mail","email","postmaster",
        "webmaster","hostmaster","noreply","no_reply","finance","money","cash","bank","wallet",
        "card","cards","visa","mastercard","crypto","telegram","whatsapp","signal","google",
        "apple","microsoft","openai","chatgpt","gemini","github","binance","coinbase","kraken",
        0
    };
    static const char *const prefixes[] = {
        "greenchat","green_chat","gchat","g_chat","gusd","gcoin","g_coin","greencoin",
        "greenpay","greenbank","greenwallet","greenexchange","systemllc","system_llc",
        "systemlogistics","system_logistics","systemcorporate","system_corporate",0
    };
    for (int i = 0; exact[i]; i++) if (gc_streq(u, exact[i])) return 1;
    for (int i = 0; prefixes[i]; i++) if (gc_starts_with(u, prefixes[i])) return 1;
    return 0;
}

/* ==================== Solvency Merkle-sum SHA-256 helper ==================== */
static void put_buf_str(u8 *dst, u64 *off, u64 cap, const char *s) {
    while (*s && *off < cap) dst[(*off)++] = (u8)*s++;
}
static void put_buf_u128(u8 *dst, u64 *off, u64 cap, u128 v) {
    char tmp[48]; int i = 0;
    if (v == 0) tmp[i++] = '0';
    else while (v > 0) { tmp[i++] = (char)('0' + (int)(v % 10)); v /= 10; }
    for (int j = i - 1; j >= 0 && *off < cap; j--) dst[(*off)++] = (u8)tmp[j];
}
static void emit_sha256_hex(const u8 *buf, u64 len) {
    u8 d[32]; char hex[65];
    gs_sha256(buf, len, d);
    gs_hex_encode(d, 32, hex);
    hex[64] = '\0';
    gc_puts(1, hex);
}

/* ==================== --verify SHA256SUMS ==================== */
static u8 g_sums[65536];
static u8 g_filebuf[1048576];

static int verify_sha256sums(const char *sums_path) {
    i64 fd = gs_sys_openat(AT_FDCWD, sums_path, O_RDONLY | O_NOFOLLOW_LINUX | O_CLOEXEC, 0);
    if (fd < 0) { gc_puts(2, "FAIL open sums\n"); return 1; }
    i64 n = gs_sys_read(fd, g_sums, sizeof(g_sums) - 1);
    (void)gs_sys_close(fd);
    if (n <= 0) { gc_puts(2, "FAIL read sums\n"); return 1; }
    g_sums[n] = 0;

    int ok = 0, total = 0;
    char *p = (char *)g_sums;
    while (*p) {
        char *eol = p;
        while (*eol && *eol != '\n') eol++;
        if (eol == p) { p = (*eol) ? eol + 1 : eol; continue; }
        if ((u64)(eol - p) < 67 || p[64] != ' ' || (p[65] != ' ' && p[65] != '*')) {
            gc_puts(2, "FAIL malformed sums\n"); return 1;
        }
        char exp[65];
        for (int i = 0; i < 64; i++) exp[i] = p[i];
        exp[64] = '\0';
        char *fname = p + 66;
        char saved = *eol; *eol = '\0';
        i64 ffd = gs_sys_openat(AT_FDCWD, fname, O_RDONLY | O_NOFOLLOW_LINUX | O_CLOEXEC, 0);
        if (ffd < 0) { *eol = saved; gc_puts(2, "FAIL open target\n"); return 1; }
        u64 got_total = 0;
        for (;;) {
            if (got_total >= sizeof(g_filebuf)) { (void)gs_sys_close(ffd); gc_puts(2, "FAIL file too large\n"); return 1; }
            i64 r = gs_sys_read(ffd, g_filebuf + got_total, sizeof(g_filebuf) - got_total);
            if (r < 0) { (void)gs_sys_close(ffd); gc_puts(2, "FAIL read target\n"); return 1; }
            if (r == 0) break;
            got_total += (u64)r;
        }
        (void)gs_sys_close(ffd);
        u8 dig[32]; char got[65];
        gs_sha256(g_filebuf, got_total, dig);
        gs_hex_encode(dig, 32, got); got[64] = '\0';
        *eol = saved;
        total++;
        if (!gc_streq(exp, got)) { gc_puts(2, "FAIL hash mismatch\n"); return 1; }
        ok++;
        p = (*eol) ? eol + 1 : eol;
    }
    if (total == 0) { gc_puts(2, "FAIL empty sums\n"); return 1; }
    gc_puts(1, "GATE_PASS "); gc_put_u64(1, (u64)ok); gc_puts(1, "/"); gc_put_u64(1, (u64)total); gc_puts(1, "\n");
    return 0;
}

/* ==================== UTF-8 codepoint & bidi control check ==================== */
static int check_reaction_emoji(const char *s, u64 *cp_count_out) {
    u64 len = gc_strlen(s);
    while (len > 0 && is_ws(s[0])) { s++; len--; }
    while (len > 0 && is_ws(s[len-1])) len--;
    if (len == 0) return 0;
    u64 i = 0, cps = 0;
    while (i < len) {
        u8 b0 = (u8)s[i];
        u32 cp = 0;
        if (b0 < 0x80) { cp = b0; i += 1; }
        else if ((b0 & 0xE0) == 0xC0 && i + 1 < len) {
            cp = ((u32)(b0 & 0x1F) << 6) | (u32)((u8)s[i+1] & 0x3F); i += 2;
        } else if ((b0 & 0xF0) == 0xE0 && i + 2 < len) {
            cp = ((u32)(b0 & 0x0F) << 12) | ((u32)((u8)s[i+1] & 0x3F) << 6) | (u32)((u8)s[i+2] & 0x3F); i += 3;
        } else if ((b0 & 0xF8) == 0xF0 && i + 3 < len) {
            cp = ((u32)(b0 & 0x07) << 18) | ((u32)((u8)s[i+1] & 0x3F) << 12) |
                 ((u32)((u8)s[i+2] & 0x3F) << 6) | (u32)((u8)s[i+3] & 0x3F); i += 4;
        } else return 0;
        if (cp <= 0x1F || cp == 0x7F || cp == 0x061C || cp == 0x200E || cp == 0x200F ||
            (cp >= 0x202A && cp <= 0x202E) || (cp >= 0x2066 && cp <= 0x2069)) return 0;
        cps++;
    }
    if (cps > 16) return 0;
    *cp_count_out = cps;
    return 1;
}

static int gc_main(int argc, char **argv) {
    if (argc < 2) { gc_puts(2, "ERR usage\n"); return 2; }
    const char *cmd = argv[1];

    if (gc_streq(cmd, "--selftest")) {
        /* Verify RFC 4226/6238 SHA-1/HOTP vector ("12345678901234567890", counter=0 => 755224) */
        char code[7];
        hotp_6((const u8 *)"12345678901234567890", 20, 0, code);
        if (!gc_streq(code, "755224")) { gc_puts(2, "FAIL totp selftest\n"); return 1; }
        /* Verify netguard */
        u32 v4 = 0;
        if (!parse_ipv4("169.254.169.254", &v4) || !is_forbidden_v4(v4)) return 1;
        if (!parse_ipv4("8.8.8.8", &v4) || is_forbidden_v4(v4)) return 1;
        /* Verify PoW leading zero bits */
        u8 d[32]; gc_memset(d, 0, 32); d[1] = 0x20;
        if (leading_zero_bits(d) != 10) return 1;
        gc_puts(1, "OK selftest=greenchat_subsystems_core cmds=21\n");
        return 0;
    }

    if (gc_streq(cmd, "--verify") && argc == 3) {
        return verify_sha256sums(argv[2]);
    }

    if (gc_streq(cmd, "pow-clz") && argc == 3) {
        if (!gc_is_hex64_lower(argv[2])) { gc_puts(2, "ERR hex64\n"); return 1; }
        u8 d[32];
        for (int i = 0; i < 32; i++) d[i] = (u8)((hex_val(argv[2][i*2]) << 4) | hex_val(argv[2][i*2+1]));
        gc_put_u64(1, (u64)leading_zero_bits(d)); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "pow-verify") && argc == 5) {
        const char *salt = argv[2], *nonce = argv[3];
        u64 bits = 0;
        if (!gc_parse_u64(argv[4], &bits) || bits < 1 || bits > 32) { gc_puts(2, "ERR bits\n"); return 1; }
        if (gc_strlen(salt) != 16) { gc_puts(2, "ERR salt\n"); return 1; }
        for (int i = 0; i < 16; i++) if (!is_lower_hex(salt[i])) { gc_puts(2, "ERR salt\n"); return 1; }
        u64 nlen = gc_strlen(nonce);
        if (nlen == 0 || nlen > 64) { gc_puts(2, "ERR nonce\n"); return 1; }
        u8 msg[128]; u64 mlen = 0;
        gc_memcpy(msg + mlen, salt, 16); mlen += 16;
        msg[mlen++] = ':';
        gc_memcpy(msg + mlen, nonce, nlen); mlen += nlen;
        u8 dig[32];
        gs_sha256(msg, mlen, dig);
        int lzb = leading_zero_bits(dig);
        if (lzb < (int)bits) { gc_puts(1, "FAIL "); gc_put_u64(1, (u64)lzb); gc_puts(1, "\n"); return 1; }
        gc_puts(1, "OK "); gc_put_u64(1, (u64)lzb); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "totp-code") && argc == 4) {
        u8 sec[128]; u64 slen = 0; u64 at_sec = 0;
        if (!base32_decode(argv[2], sec, sizeof(sec), &slen)) { gc_puts(2, "ERR base32\n"); return 1; }
        if (!gc_parse_u64(argv[3], &at_sec)) { gc_puts(2, "ERR at_sec\n"); return 1; }
        char code[7];
        hotp_6(sec, slen, at_sec / 30ULL, code);
        gc_memset(sec, 0, sizeof(sec));
        gc_puts(1, code); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "totp-verify") && argc == 6) {
        u8 sec[128]; u64 slen = 0; u64 at_sec = 0; i64 window = 0;
        const char *target = argv[3];
        if (gc_strlen(target) != 6) { gc_puts(1, "FAIL\n"); return 1; }
        for (int i = 0; i < 6; i++) if (target[i] < '0' || target[i] > '9') { gc_puts(1, "FAIL\n"); return 1; }
        if (!base32_decode(argv[2], sec, sizeof(sec), &slen)) { gc_puts(2, "ERR base32\n"); return 1; }
        if (!parse_i64(argv[4], &window) || window < 0 || window > 10) { gc_puts(2, "ERR window\n"); return 1; }
        if (!gc_parse_u64(argv[5], &at_sec)) { gc_puts(2, "ERR at_sec\n"); return 1; }
        i64 counter = (i64)(at_sec / 30ULL);
        for (i64 i = window; i >= -window; i--) {
            if (counter + i < 0) continue;
            char cand[7];
            hotp_6(sec, slen, (u64)(counter + i), cand);
            u8 diff = 0;
            for (int k = 0; k < 6; k++) diff |= (u8)(cand[k] ^ target[k]);
            if (diff == 0) {
                gc_memset(sec, 0, sizeof(sec));
                gc_puts(1, "OK "); put_i64(1, counter + i); gc_puts(1, "\n");
                return 0;
            }
        }
        gc_memset(sec, 0, sizeof(sec));
        gc_puts(1, "FAIL\n");
        return 1;
    }

    if (gc_streq(cmd, "secret-file-check") && argc == 3) {
        i64 fd = gs_sys_openat(AT_FDCWD, argv[2], O_RDONLY | O_NOFOLLOW_LINUX | O_CLOEXEC, 0);
        if (fd < 0) { gc_puts(1, "REJECT\n"); return 1; }
        struct linux_stat b, a;
        if (sys_fstat(fd, &b) != 0) { (void)gs_sys_close(fd); gc_puts(1, "REJECT\n"); return 1; }
        if ((b.st_mode & S_IFMT) != S_IFREG || (b.st_mode & 0777) != 0600 ||
            b.st_uid != sys_geteuid() || b.st_nlink != 1 || b.st_size < 1 || b.st_size > 4096) {
            (void)gs_sys_close(fd); gc_puts(1, "REJECT\n"); return 1;
        }
        u8 tmp[4096]; u64 off = 0;
        while (off < (u64)b.st_size) {
            i64 r = gs_sys_read(fd, tmp + off, (u64)b.st_size - off);
            if (r <= 0) { gc_memset(tmp, 0, sizeof(tmp)); (void)gs_sys_close(fd); gc_puts(1, "REJECT\n"); return 1; }
            off += (u64)r;
        }
        int same = (sys_fstat(fd, &a) == 0) &&
            a.st_dev == b.st_dev && a.st_ino == b.st_ino && a.st_size == b.st_size &&
            a.st_mode == b.st_mode && a.st_uid == b.st_uid && a.st_gid == b.st_gid &&
            a.st_nlink == b.st_nlink && a.st_mtime == b.st_mtime && a.st_mtime_nsec == b.st_mtime_nsec &&
            a.st_ctime == b.st_ctime && a.st_ctime_nsec == b.st_ctime_nsec;
        (void)gs_sys_close(fd);
        u64 trimmed = (off > 0 && tmp[off - 1] == '\n') ? off - 1 : off;
        gc_memset(tmp, 0, sizeof(tmp));
        if (!same || trimmed < 1) { gc_puts(1, "REJECT\n"); return 1; }
        gc_puts(1, "OK "); gc_put_u64(1, trimmed); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "ratelimit-limit") && argc == 3) {
        static const struct { const char *g; u64 cap; u64 win; } lims[] = {
            {"auth",20,10},{"api",100,10},{"api_ingress",6000,10},{"api_credential",300,10},
            {"api_session",300,10},{"media",240,10},{"sync",300,10},{"userpoll_ingress",6000,10},
            {"userpoll_credential",80,10},{"userpoll",120,10},{"botpoll_ingress",6000,10},
            {"botpoll_credential",80,10},{"botpoll",120,10},{"download",120,10},{"upload",10,60},
        };
        for (u64 i = 0; i < sizeof(lims)/sizeof(lims[0]); i++) {
            if (gc_streq(argv[2], lims[i].g)) {
                gc_put_u64(1, lims[i].cap); gc_puts(1, " "); gc_put_u64(1, lims[i].win); gc_puts(1, "\n");
                return 0;
            }
        }
        gc_puts(2, "ERR group\n"); return 1;
    }

    if (gc_streq(cmd, "ratelimit-refill") && argc == 6) {
        u64 tok = 0, cap = 0, win = 0; i64 elapsed_ms = 0;
        if (!gc_parse_u64(argv[2], &tok) || !parse_i64(argv[3], &elapsed_ms) ||
            !gc_parse_u64(argv[4], &cap) || !gc_parse_u64(argv[5], &win) || win == 0) {
            gc_puts(2, "ERR args\n"); return 1;
        }
        u128 max_tok = (u128)cap * 1000;
        u128 cur = tok;
        if (elapsed_ms > 0) {
            u128 added = ((u128)(u64)elapsed_ms * (u128)cap) / (u128)win;
            cur += added;
        }
        if (cur > max_tok) cur = max_tok;
        put_u128(1, cur); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "ratelimit-ttl") && argc == 5) {
        u64 cap = 0, win = 0, tok = 0;
        if (!gc_parse_u64(argv[2], &cap) || !gc_parse_u64(argv[3], &win) || !gc_parse_u64(argv[4], &tok) || cap == 0) {
            gc_puts(2, "ERR args\n"); return 1;
        }
        u128 max_tok = (u128)cap * 1000;
        u128 bounded = tok; if (bounded > max_tok) bounded = max_tok;
        u128 num = (max_tok - bounded) * (u128)win;
        u128 ms = (num + (u128)cap - 1) / (u128)cap;
        if (ms < 1) ms = 1;
        put_u128(1, ms); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "reaction-normalize") && argc == 3) {
        u64 cps = 0;
        if (!check_reaction_emoji(argv[2], &cps)) { gc_puts(1, "REJECT\n"); return 1; }
        gc_puts(1, "OK "); gc_put_u64(1, cps); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "reaction-page-int") && argc == 6) {
        const char *raw = argv[3];
        u64 fallback = 0, allow_zero = 0;
        if (!gc_parse_u64(argv[4], &fallback) || !gc_parse_u64(argv[5], &allow_zero)) return 1;
        if (gc_streq(raw, "null")) { gc_put_u64(1, fallback); gc_puts(1, "\n"); return 0; }
        if (gc_strlen(raw) == 0) { gc_puts(1, "REJECT\n"); return 1; }
        if (allow_zero && gc_streq(raw, "0")) { gc_puts(1, "0\n"); return 0; }
        if (raw[0] < '1' || raw[0] > '9') { gc_puts(1, "REJECT\n"); return 1; }
        u64 v = 0;
        if (!gc_parse_u64(raw, &v) || v > 9007199254740991ULL) { gc_puts(1, "REJECT\n"); return 1; }
        gc_put_u64(1, v); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "pay-limit") && argc == 4) {
        u64 level = 0;
        if (!gc_parse_u64(argv[2], &level)) level = 0;
        int sl = (level == 1 || level == 2) ? (int)level : 0;
        static const u64 tx_usd[3]    = {200ULL, 1000ULL, 10000ULL};
        static const u64 daily_usd[3] = {1000ULL, 5000ULL, 50000ULL};
        u128 usd = 0;
        if (gc_streq(argv[3], "TX")) usd = (u128)tx_usd[sl];
        else if (gc_streq(argv[3], "DAILY")) usd = (u128)daily_usd[sl];
        else { gc_puts(2, "ERR kind\n"); return 1; }
        put_u128(1, usd * (u128)1000000000ULL); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "solvency-leaf") && argc == 5) {
        if (!gc_is_hex64_lower(argv[3])) { gc_puts(2, "ERR hash\n"); return 1; }
        u128 amt = 0;
        if (!parse_u128(argv[4], &amt) || amt == 0) { gc_puts(2, "ERR amount\n"); return 1; }
        u8 buf[1024]; u64 off = 0;
        put_buf_str(buf, &off, sizeof(buf), "GREENCHAT-SOLVENCY-LIABILITY-LEAF-V1\n{\"version\":1,\"asset_id\":\"");
        put_buf_str(buf, &off, sizeof(buf), argv[2]);
        put_buf_str(buf, &off, sizeof(buf), "\",\"leaf_commitment\":\"");
        put_buf_str(buf, &off, sizeof(buf), argv[3]);
        put_buf_str(buf, &off, sizeof(buf), "\",\"amount_nano\":\"");
        put_buf_u128(buf, &off, sizeof(buf), amt);
        put_buf_str(buf, &off, sizeof(buf), "\"}");
        emit_sha256_hex(buf, off); gc_puts(1, " "); put_u128(1, amt); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "solvency-node") && argc == 6) {
        u128 ls = 0, rs = 0;
        if (!gc_is_hex64_lower(argv[2]) || !gc_is_hex64_lower(argv[4]) ||
            !parse_u128(argv[3], &ls) || !parse_u128(argv[5], &rs)) {
            gc_puts(2, "ERR node\n"); return 1;
        }
        u8 buf[1024]; u64 off = 0;
        put_buf_str(buf, &off, sizeof(buf), "GREENCHAT-SOLVENCY-LIABILITY-NODE-V1\n{\"left_hash\":\"");
        put_buf_str(buf, &off, sizeof(buf), argv[2]);
        put_buf_str(buf, &off, sizeof(buf), "\",\"left_sum_nano\":\"");
        put_buf_u128(buf, &off, sizeof(buf), ls);
        put_buf_str(buf, &off, sizeof(buf), "\",\"right_hash\":\"");
        put_buf_str(buf, &off, sizeof(buf), argv[4]);
        put_buf_str(buf, &off, sizeof(buf), "\",\"right_sum_nano\":\"");
        put_buf_u128(buf, &off, sizeof(buf), rs);
        put_buf_str(buf, &off, sizeof(buf), "\"}");
        emit_sha256_hex(buf, off); gc_puts(1, " "); put_u128(1, ls + rs); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "solvency-unary") && argc == 4) {
        u128 cs = 0;
        if (!gc_is_hex64_lower(argv[2]) || !parse_u128(argv[3], &cs)) { gc_puts(2, "ERR unary\n"); return 1; }
        u8 buf[512]; u64 off = 0;
        put_buf_str(buf, &off, sizeof(buf), "GREENCHAT-SOLVENCY-LIABILITY-UNARY-V1\n{\"child_hash\":\"");
        put_buf_str(buf, &off, sizeof(buf), argv[2]);
        put_buf_str(buf, &off, sizeof(buf), "\",\"child_sum_nano\":\"");
        put_buf_u128(buf, &off, sizeof(buf), cs);
        put_buf_str(buf, &off, sizeof(buf), "\"}");
        emit_sha256_hex(buf, off); gc_puts(1, " "); put_u128(1, cs); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "solvency-empty") && argc == 3) {
        u8 buf[512]; u64 off = 0;
        put_buf_str(buf, &off, sizeof(buf), "GREENCHAT-SOLVENCY-LIABILITY-EMPTY-V1\n{\"version\":1,\"asset_id\":\"");
        put_buf_str(buf, &off, sizeof(buf), argv[2]);
        put_buf_str(buf, &off, sizeof(buf), "\"}");
        emit_sha256_hex(buf, off); gc_puts(1, " 0\n");
        return 0;
    }

    if (gc_streq(cmd, "username-check") && argc == 3) {
        char low[64]; u64 len = gc_strlen(argv[2]);
        if (len < 4 || len > 32) { gc_puts(1, "INVALID\n"); return 1; }
        for (u64 i = 0; i < len; i++) {
            char c = to_lower_ascii(argv[2][i]);
            if (i == 0) { if (!(c >= 'a' && c <= 'z')) { gc_puts(1, "INVALID\n"); return 1; } }
            else { if (!((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '_')) { gc_puts(1, "INVALID\n"); return 1; } }
            low[i] = c;
        }
        low[len] = '\0';
        if (is_reserved_username(low)) { gc_puts(1, "RESERVED\n"); return 1; }
        gc_puts(1, "OK "); gc_puts(1, low); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "msg-kind-mime") && argc == 4) {
        const char *k = argv[2];
        char m[128]; u64 len = gc_strlen(argv[3]);
        if (len >= sizeof(m)) len = sizeof(m) - 1;
        for (u64 i = 0; i < len; i++) m[i] = to_lower_ascii(argv[3][i]);
        m[len] = '\0';
        if (gc_streq(k, "photo") && !gc_starts_with(m, "image/")) { gc_puts(1, "REJECT\n"); return 1; }
        if (gc_streq(k, "video") && !gc_starts_with(m, "video/")) { gc_puts(1, "REJECT\n"); return 1; }
        if ((gc_streq(k, "voice") || gc_streq(k, "audio")) && !gc_starts_with(m, "audio/")) { gc_puts(1, "REJECT\n"); return 1; }
        gc_puts(1, "OK\n");
        return 0;
    }

    if (gc_streq(cmd, "msg-physical-kind") && argc == 3) {
        const char *k = argv[2];
        if (gc_streq(k, "note") || gc_streq(k, "contact") || gc_streq(k, "location")) gc_puts(1, "text\n");
        else if (gc_streq(k, "audio")) gc_puts(1, "file\n");
        else { gc_puts(1, k); gc_puts(1, "\n"); }
        return 0;
    }

    if (gc_streq(cmd, "msg-draft-gen") && argc == 3) {
        const char *s = argv[2];
        u64 len = gc_strlen(s);
        while (len > 0 && is_ws(s[0])) { s++; len--; }
        while (len > 0 && is_ws(s[len-1])) len--;
        if (len == 0 || len > 64) { gc_puts(1, "REJECT\n"); return 1; }
        gc_puts(1, "OK "); (void)gs_sys_write_all(1, s, len); gc_puts(1, "\n");
        return 0;
    }

    if (gc_streq(cmd, "netguard-ip") && argc == 3) {
        u32 v4 = 0; u8 v6[16];
        if (parse_ipv4(argv[2], &v4)) {
            if (is_forbidden_v4(v4)) { gc_puts(1, "FORBIDDEN\n"); return 1; }
            gc_puts(1, "ALLOW\n"); return 0;
        }
        if (parse_ipv6(argv[2], v6)) {
            if (is_forbidden_v6(v6)) { gc_puts(1, "FORBIDDEN\n"); return 1; }
            gc_puts(1, "ALLOW\n"); return 0;
        }
        gc_puts(1, "FORBIDDEN\n"); /* fail closed */
        return 1;
    }

    if (gc_streq(cmd, "ops-lock-timeout") && argc == 3) {
        i64 v = 0;
        if (argv[2][0] == '\0' || !parse_i64(argv[2], &v) || v < 0 || v > 3600) {
            gc_puts(1, "600\n");
        } else {
            put_i64(1, v); gc_puts(1, "\n");
        }
        return 0;
    }

    gc_puts(2, "ERR unknown command\n");
    return 2;
}

GC_DEFINE_START(gc_main)
