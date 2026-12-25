/*
 * Standalone zero-libc ELF64 migration of GreenChat verify-totp.mjs
 * Mirrors /srv/projects/green_chat/server/src/core/totp.ts
 * Pure SHA-1, HMAC-SHA1, Base32 (RFC 4648), HOTP (RFC 4226), TOTP (RFC 6238)
 * Linked with selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_write 1

static long sc3(long n, long a1, long a2, long a3) {
    long r;
    __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
    return r;
}
static size_t my_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int my_streq(const char *a, const char *b) {
    while (*a && *b) { if (*a != *b) return 0; a++; b++; } return *a == *b;
}
static void write_str(int fd, const char *s) { sc3(SYS_write, fd, (long)s, (long)my_strlen(s)); }
static void write_i64(int fd, int64_t v) {
    char buf[24]; size_t n = 0; uint64_t u;
    if (v < 0) { buf[n++] = '-'; u = (uint64_t)(-(v + 1)) + 1ULL; } else u = (uint64_t)v;
    if (u == 0) buf[n++] = '0';
    else { char t[24]; size_t k = 0; while (u > 0) { t[k++] = (char)('0' + (u % 10u)); u /= 10u; } while (k > 0) buf[n++] = t[--k]; }
    sc3(SYS_write, fd, (long)buf, (long)n);
}
static int parse_i64(const char *s, int64_t *out) {
    if (!s || !*s) return 0;
    int neg = 0; if (*s == '-') { neg = 1; s++; } if (!*s) return 0;
    uint64_t v = 0;
    while (*s) {
        if (*s < '0' || *s > '9') return 0;
        v = v * 10ULL + (uint64_t)(*s - '0'); s++;
    }
    *out = neg ? -(int64_t)v : (int64_t)v;
    return 1;
}

/* SHA-1 */
typedef struct { uint32_t h[5]; uint64_t total; uint8_t buf[64]; size_t blen; } sha1_ctx;
static uint32_t rotl32(uint32_t x, int n) { return (x << n) | (x >> (32 - n)); }
static void sha1_init(sha1_ctx *c) {
    c->h[0]=0x67452301u; c->h[1]=0xefcdab89u; c->h[2]=0x98badcfeu; c->h[3]=0x10325476u; c->h[4]=0xc3d2e1f0u;
    c->total = 0; c->blen = 0;
}
static void sha1_block(sha1_ctx *c, const uint8_t b[64]) {
    uint32_t w[80];
    for (int i = 0; i < 16; i++)
        w[i] = ((uint32_t)b[i*4]<<24)|((uint32_t)b[i*4+1]<<16)|((uint32_t)b[i*4+2]<<8)|b[i*4+3];
    for (int i = 16; i < 80; i++) w[i] = rotl32(w[i-3]^w[i-8]^w[i-14]^w[i-16], 1);
    uint32_t a=c->h[0],bb=c->h[1],cc=c->h[2],d=c->h[3],e=c->h[4];
    for (int i = 0; i < 80; i++) {
        uint32_t f, k;
        if (i < 20) { f = (bb&cc)|((~bb)&d); k = 0x5a827999u; }
        else if (i < 40) { f = bb^cc^d; k = 0x6ed9eba1u; }
        else if (i < 60) { f = (bb&cc)|(bb&d)|(cc&d); k = 0x8f1bbcdcu; }
        else { f = bb^cc^d; k = 0xca62c1d6u; }
        uint32_t t = rotl32(a, 5) + f + e + k + w[i];
        e=d; d=cc; cc=rotl32(bb, 30); bb=a; a=t;
    }
    c->h[0]+=a; c->h[1]+=bb; c->h[2]+=cc; c->h[3]+=d; c->h[4]+=e;
}
static void sha1_update(sha1_ctx *c, const uint8_t *d, size_t n) {
    c->total += n;
    for (size_t i = 0; i < n; i++) {
        c->buf[c->blen++] = d[i];
        if (c->blen == 64) { sha1_block(c, c->buf); c->blen = 0; }
    }
}
static void sha1_final(sha1_ctx *c, uint8_t out[20]) {
    uint64_t bits = c->total * 8ULL;
    uint8_t p = 0x80; sha1_update(c, &p, 1);
    p = 0; while (c->blen != 56) sha1_update(c, &p, 1);
    uint8_t lb[8]; for (int i = 0; i < 8; i++) lb[i] = (uint8_t)(bits >> (56 - i * 8));
    sha1_update(c, lb, 8);
    for (int i = 0; i < 5; i++) {
        out[i*4]   = (uint8_t)(c->h[i] >> 24);
        out[i*4+1] = (uint8_t)(c->h[i] >> 16);
        out[i*4+2] = (uint8_t)(c->h[i] >> 8);
        out[i*4+3] = (uint8_t)(c->h[i]);
    }
}
static void hmac_sha1(const uint8_t *key, size_t klen, const uint8_t *msg, size_t mlen, uint8_t out[20]) {
    uint8_t kblk[64];
    for (int i = 0; i < 64; i++) kblk[i] = 0;
    if (klen > 64) { sha1_ctx kc; sha1_init(&kc); sha1_update(&kc, key, klen); sha1_final(&kc, kblk); }
    else { for (size_t i = 0; i < klen; i++) kblk[i] = key[i]; }
    uint8_t ipad[64], opad[64];
    for (int i = 0; i < 64; i++) { ipad[i] = (uint8_t)(kblk[i] ^ 0x36); opad[i] = (uint8_t)(kblk[i] ^ 0x5c); }
    uint8_t inner[20];
    sha1_ctx ic; sha1_init(&ic); sha1_update(&ic, ipad, 64); sha1_update(&ic, msg, mlen); sha1_final(&ic, inner);
    sha1_ctx oc; sha1_init(&oc); sha1_update(&oc, opad, 64); sha1_update(&oc, inner, 20); sha1_final(&oc, out);
}

static const char B32[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
static int is_ws(char c) { return c==' '||c=='\t'||c=='\n'||c=='\r'||c=='\v'||c=='\f'; }
static int b32_val(char c) {
    if (c>='a'&&c<='z') c = (char)(c - 32);
    for (int i = 0; i < 32; i++) if (B32[i] == c) return i;
    return -1;
}
static size_t b32_encode(const uint8_t *in, size_t len, char *out) {
    uint32_t val = 0; int bits = 0; size_t o = 0;
    for (size_t i = 0; i < len; i++) {
        val = (val << 8) | in[i]; bits += 8;
        while (bits >= 5) { out[o++] = B32[(val >> (bits - 5)) & 31]; bits -= 5; }
    }
    if (bits > 0) out[o++] = B32[(val << (5 - bits)) & 31];
    out[o] = '\0'; return o;
}
static int b32_decode(const char *s, uint8_t *out, size_t cap, size_t *out_len) {
    size_t len = my_strlen(s);
    while (len > 0 && s[len - 1] == '=') len--;
    uint32_t val = 0; int bits = 0; size_t o = 0;
    for (size_t i = 0; i < len; i++) {
        char ch = s[i];
        if ((uint8_t)ch == 0xc2 && i+1 < len && (uint8_t)s[i+1] == 0xa0) { i++; continue; }
        if (is_ws(ch)) continue;
        int idx = b32_val(ch);
        if (idx < 0) return 0;
        val = (val << 5) | (uint32_t)idx; bits += 5;
        if (bits >= 8) { if (o >= cap) return 0; out[o++] = (uint8_t)((val >> (bits - 8)) & 0xff); bits -= 8; }
    }
    *out_len = o; return 1;
}
static void hotp_6(const uint8_t *secret, size_t slen, uint64_t counter, char out[7]) {
    uint8_t buf[8], mac[20];
    for (int i = 0; i < 8; i++) buf[i] = (uint8_t)(counter >> (56 - i * 8));
    hmac_sha1(secret, slen, buf, 8, mac);
    int off = mac[19] & 0x0f;
    uint32_t bin = ((uint32_t)(mac[off]&0x7f)<<24)|((uint32_t)mac[off+1]<<16)|((uint32_t)mac[off+2]<<8)|mac[off+3];
    uint32_t code = bin % 1000000u;
    for (int i = 5; i >= 0; i--) { out[i] = (char)('0' + (code % 10u)); code /= 10u; }
    out[6] = '\0';
}

static int run_selftest(void) {
    int ok = 0; char out[64]; uint8_t raw[64]; size_t rlen = 0;
    b32_encode((const uint8_t *)"foobar", 6, out);
    if (my_streq(out, "MZXW6YTBOI")) ok++;
    if (b32_decode("MZXW6YTBOI====", raw, sizeof(raw), &rlen) && rlen == 6 && raw[0]=='f' && raw[5]=='r') ok++;
    const uint8_t *sec = (const uint8_t *)"12345678901234567890";
    hotp_6(sec, 20, 0, out); if (my_streq(out, "755224")) ok++;
    hotp_6(sec, 20, 1, out); if (my_streq(out, "287082")) ok++;
    hotp_6(sec, 20, 1234567890ULL / 30ULL, out); if (my_streq(out, "005924")) ok++;
    if (ok == 5) { write_str(1, "SELFTEST_OK=5/5\n"); return 0; }
    write_str(2, "SELFTEST_FAIL\n"); return 1;
}

int gs_main(int argc, char **argv) {
    if (argc < 2) return 2;
    if (my_streq(argv[1], "--selftest")) return run_selftest();
    if (my_streq(argv[1], "--b32-enc")) {
        if (argc != 3) return 2;
        char out[512]; b32_encode((const uint8_t *)argv[2], my_strlen(argv[2]), out);
        write_str(1, out); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--totp")) {
        if (argc != 4) return 2;
        int64_t ts = 0; if (!parse_i64(argv[3], &ts) || ts < 0) return 2;
        uint8_t sec[256]; size_t slen = 0;
        if (!b32_decode(argv[2], sec, sizeof(sec), &slen)) { write_str(1, "ERR\n"); return 0; }
        char code[7]; hotp_6(sec, slen, (uint64_t)ts / 30ULL, code);
        write_str(1, code); write_str(1, "\n"); return 0;
    }
    if (my_streq(argv[1], "--verify-step")) {
        if (argc != 6) return 2;
        int64_t win = 0, ts = 0;
        if (!parse_i64(argv[4], &win) || !parse_i64(argv[5], &ts) || win < 0 || ts < 0) return 2;
        const char *cstr = argv[3];
        while (is_ws(*cstr)) cstr++;
        size_t clen = my_strlen(cstr);
        while (clen > 0 && is_ws(cstr[clen - 1])) clen--;
        if (clen != 6) { write_str(1, "NULL\n"); return 0; }
        for (int i = 0; i < 6; i++) if (cstr[i] < '0' || cstr[i] > '9') { write_str(1, "NULL\n"); return 0; }
        uint8_t sec[256]; size_t slen = 0;
        if (!b32_decode(argv[2], sec, sizeof(sec), &slen)) { write_str(1, "ERR\n"); return 0; }
        int64_t ctr = ts / 30LL;
        for (int64_t i = win; i >= -win; i--) {
            if (ctr + i < 0) continue;
            char cand[7]; hotp_6(sec, slen, (uint64_t)(ctr + i), cand);
            int diff = 0; for (int k = 0; k < 6; k++) diff |= (cand[k] ^ cstr[k]);
            if (diff == 0) { write_i64(1, ctr + i); write_str(1, "\n"); return 0; }
        }
        write_str(1, "NULL\n"); return 0;
    }
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile ("mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n and $-16, %rsp\n call gs_main\n mov %eax, %edi\n mov $231, %eax\n syscall\n");
}
