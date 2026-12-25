/* Zero-libc freestanding x86-64 TLS 1.3 (RFC 8446 / RFC 8448) verification probe.
 * Verifies:
 *   1. ClientHello & ServerHello wire framing + strict parser + HRR detection
 *   2. SHA-256, HMAC-SHA256, HKDF-Extract/Expand-Label & full TLS 1.3 key schedule
 *   3. AES-256-GCM FIPS 197 + NIST SP 800-38D Case 14 KATs
 *   4. TLS 1.3 record-layer encrypt/decrypt (AAD, inner CT, padding, nonce=iv^seq)
 *      and fail-closed tamper rejections (tag, seq, AAD).
 *
 * Build: gcc -nostdlib -ffreestanding -O2 -static -fno-stack-protector \
 *          -o tls13_handshake_probe.elf tls13_handshake_probe.c
 */
#include <stdint.h>
#include <stddef.h>

static long gs_sys1(long n, long a1) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
  return r;
}

static long gs_sys3(long n, long a1, long a2, long a3) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
  return r;
}

static void gs_memcpy(void *dst, const void *src, size_t n) {
  uint8_t *d = (uint8_t *)dst;
  const uint8_t *s = (const uint8_t *)src;
  for (size_t i = 0; i < n; i++) d[i] = s[i];
}

static void gs_memset(void *dst, uint8_t v, size_t n) {
  uint8_t *d = (uint8_t *)dst;
  for (size_t i = 0; i < n; i++) d[i] = v;
}

static int gs_memcmp(const void *a, const void *b, size_t n) {
  const uint8_t *x = (const uint8_t *)a;
  const uint8_t *y = (const uint8_t *)b;
  uint8_t diff = 0;
  for (size_t i = 0; i < n; i++) diff |= (uint8_t)(x[i] ^ y[i]);
  return diff == 0 ? 0 : 1;
}

static size_t gs_strlen(const char *s) {
  size_t n = 0;
  while (s[n]) n++;
  return n;
}

static void gs_write_str(const char *s) {
  gs_sys3(1, 1, (long)s, (long)gs_strlen(s));
}

static void gs_write_u32(uint32_t v) {
  char buf[16];
  int i = 0;
  if (v == 0) { buf[i++] = '0'; }
  else {
    char tmp[16];
    int t = 0;
    while (v > 0) { tmp[t++] = (char)('0' + (v % 10)); v /= 10; }
    while (t > 0) buf[i++] = tmp[--t];
  }
  gs_sys3(1, 1, (long)buf, i);
}

static uint32_t g_checks = 0;
static uint32_t g_fails = 0;

static void check(int cond, const char *name) {
  g_checks++;
  if (!cond) {
    g_fails++;
    gs_write_str("FAIL: ");
    gs_write_str(name);
    gs_write_str("\n");
  }
}

static int hex_val(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'a' && c <= 'f') return c - 'a' + 10;
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  return 0;
}

static void hex_decode(const char *hex, uint8_t *out, size_t nbytes) {
  for (size_t i = 0; i < nbytes; i++) {
    out[i] = (uint8_t)((hex_val(hex[i * 2]) << 4) | hex_val(hex[i * 2 + 1]));
  }
}

/* ---------- SHA-256 (FIPS 180-4) ---------- */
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

static uint32_t ror32(uint32_t x, int n) { return (x >> n) | (x << (32 - n)); }

static void sha256_block(uint32_t st[8], const uint8_t b[64]) {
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
  uint32_t a=st[0], c=st[2], d=st[3], e=st[4], f=st[5], g=st[6], h=st[7], bb=st[1];
  for (int i = 0; i < 64; i++) {
    uint32_t S1 = ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25);
    uint32_t ch = (e & f) ^ ((~e) & g);
    uint32_t t1 = h + S1 + ch + K256[i] + w[i];
    uint32_t S0 = ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22);
    uint32_t maj = (a & bb) ^ (a & c) ^ (bb & c);
    uint32_t t2 = S0 + maj;
    h = g; g = f; f = e; e = d + t1;
    d = c; c = bb; bb = a; a = t1 + t2;
  }
  st[0]+=a; st[1]+=bb; st[2]+=c; st[3]+=d;
  st[4]+=e; st[5]+=f; st[6]+=g; st[7]+=h;
}

static void sha256_once(const uint8_t *msg, size_t len, uint8_t out[32]) {
  uint32_t st[8] = {
    0x6a09e667u,0xbb67ae85u,0x3c6ef372u,0xa54ff53au,
    0x510e527fu,0x9b05688cu,0x1f83d9abu,0x5be0cd19u
  };
  uint8_t blk[64];
  size_t off = 0;
  while (len - off >= 64) {
    sha256_block(st, msg + off);
    off += 64;
  }
  size_t rem = len - off;
  gs_memset(blk, 0, 64);
  if (rem > 0) gs_memcpy(blk, msg + off, rem);
  blk[rem] = 0x80;
  if (rem > 55) {
    sha256_block(st, blk);
    gs_memset(blk, 0, 64);
  }
  uint64_t bits = (uint64_t)len * 8u;
  for (int i = 0; i < 8; i++) blk[63 - i] = (uint8_t)(bits >> (i * 8));
  sha256_block(st, blk);
  for (int i = 0; i < 8; i++) {
    out[i*4]   = (uint8_t)(st[i] >> 24);
    out[i*4+1] = (uint8_t)(st[i] >> 16);
    out[i*4+2] = (uint8_t)(st[i] >> 8);
    out[i*4+3] = (uint8_t)(st[i]);
  }
}

/* ---------- HMAC-SHA256 & HKDF (RFC 2104 / RFC 5869 / RFC 8446 §7.1) ---------- */
static void hmac_sha256(const uint8_t *key, size_t klen, const uint8_t *msg, size_t mlen, uint8_t out[32]) {
  uint8_t kb[64], buf[64 + 512], inner[32], obuf[64 + 32];
  gs_memset(kb, 0, 64);
  if (klen > 64) sha256_once(key, klen, kb);
  else if (klen > 0) gs_memcpy(kb, key, klen);
  for (int i = 0; i < 64; i++) buf[i] = (uint8_t)(kb[i] ^ 0x36);
  gs_memcpy(buf + 64, msg, mlen);
  sha256_once(buf, 64 + mlen, inner);
  for (int i = 0; i < 64; i++) obuf[i] = (uint8_t)(kb[i] ^ 0x5c);
  gs_memcpy(obuf + 64, inner, 32);
  sha256_once(obuf, 96, out);
}

static void hkdf_extract(const uint8_t *salt, size_t slen, const uint8_t *ikm, size_t ilen, uint8_t prk[32]) {
  uint8_t zero32[32];
  gs_memset(zero32, 0, 32);
  if (!salt || slen == 0) hmac_sha256(zero32, 32, ikm, ilen, prk);
  else hmac_sha256(salt, slen, ikm, ilen, prk);
}

static void hkdf_expand_label(const uint8_t secret[32], const char *label,
                              const uint8_t *ctx, size_t clen, uint8_t *out, size_t olen) {
  uint8_t info[320];
  size_t ll = gs_strlen(label);
  size_t p = 0;
  info[p++] = (uint8_t)((olen >> 8) & 0xff);
  info[p++] = (uint8_t)(olen & 0xff);
  info[p++] = (uint8_t)(6 + ll);
  gs_memcpy(info + p, "tls13 ", 6); p += 6;
  gs_memcpy(info + p, label, ll); p += ll;
  info[p++] = (uint8_t)clen;
  if (clen > 0) { gs_memcpy(info + p, ctx, clen); p += clen; }
  info[p++] = 1; /* counter = 0x01 (single SHA-256 block for olen <= 32) */
  uint8_t t[32];
  hmac_sha256(secret, 32, info, p, t);
  gs_memcpy(out, t, olen);
}

/* ---------- AES-256 (FIPS 197) + GCM (NIST SP 800-38D) ---------- */
static const uint8_t SBOX[256] = {
  0x63,0x7c,0x77,0x7b,0xf2,0x6b,0x6f,0xc5,0x30,0x01,0x67,0x2b,0xfe,0xd7,0xab,0x76,
  0xca,0x82,0xc9,0x7d,0xfa,0x59,0x47,0xf0,0xad,0xd4,0xa2,0xaf,0x9c,0xa4,0x72,0xc0,
  0xb7,0xfd,0x93,0x26,0x36,0x3f,0xf7,0xcc,0x34,0xa5,0xe5,0xf1,0x71,0xd8,0x31,0x15,
  0x04,0xc7,0x23,0xc3,0x18,0x96,0x05,0x9a,0x07,0x12,0x80,0xe2,0xeb,0x27,0xb2,0x75,
  0x09,0x83,0x2c,0x1a,0x1b,0x6e,0x5a,0xa0,0x52,0x3b,0xd6,0xb3,0x29,0xe3,0x2f,0x84,
  0x53,0xd1,0x00,0xed,0x20,0xfc,0xb1,0x5b,0x6a,0xcb,0xbe,0x39,0x4a,0x4c,0x58,0xcf,
  0xd0,0xef,0xaa,0xfb,0x43,0x4d,0x33,0x85,0x45,0xf9,0x02,0x7f,0x50,0x3c,0x9f,0xa8,
  0x51,0xa3,0x40,0x8f,0x92,0x9d,0x38,0xf5,0xbc,0xb6,0xda,0x21,0x10,0xff,0xf3,0xd2,
  0xcd,0x0c,0x13,0xec,0x5f,0x97,0x44,0x17,0xc4,0xa7,0x7e,0x3d,0x64,0x5d,0x19,0x73,
  0x60,0x81,0x4f,0xdc,0x22,0x2a,0x90,0x88,0x46,0xee,0xb8,0x14,0xde,0x5e,0x0b,0xdb,
  0xe0,0x32,0x3a,0x0a,0x49,0x06,0x24,0x5c,0xc2,0xd3,0xac,0x62,0x91,0x95,0xe4,0x79,
  0xe7,0xc8,0x37,0x6d,0x8d,0xd5,0x4e,0xa9,0x6c,0x56,0xf4,0xea,0x65,0x7a,0xae,0x08,
  0xba,0x78,0x25,0x2e,0x1c,0xa6,0xb4,0xc6,0xe8,0xdd,0x74,0x1f,0x4b,0xbd,0x8b,0x8a,
  0x70,0x3e,0xb5,0x66,0x48,0x03,0xf6,0x0e,0x61,0x35,0x57,0xb9,0x86,0xc1,0x1d,0x9e,
  0xe1,0xf8,0x98,0x11,0x69,0xd9,0x8e,0x94,0x9b,0x1e,0x87,0xe9,0xce,0x55,0x28,0xdf,
  0x8c,0xa1,0x89,0x0d,0xbf,0xe6,0x42,0x68,0x41,0x99,0x2d,0x0f,0xb0,0x54,0xbb,0x16
};

static uint8_t xtime(uint8_t x) { return (uint8_t)((x << 1) ^ ((x & 0x80) ? 0x1b : 0x00)); }

static void aes256_expand(const uint8_t key[32], uint8_t rk[240]) {
  static const uint8_t rcon[7] = { 0x01,0x02,0x04,0x08,0x10,0x20,0x40 };
  gs_memcpy(rk, key, 32);
  for (int i = 8; i < 60; i++) {
    uint8_t t[4];
    gs_memcpy(t, rk + (i - 1) * 4, 4);
    if (i % 8 == 0) {
      uint8_t tmp = t[0];
      t[0] = (uint8_t)(SBOX[t[1]] ^ rcon[(i / 8) - 1]);
      t[1] = SBOX[t[2]];
      t[2] = SBOX[t[3]];
      t[3] = SBOX[tmp];
    } else if (i % 8 == 4) {
      t[0] = SBOX[t[0]]; t[1] = SBOX[t[1]]; t[2] = SBOX[t[2]]; t[3] = SBOX[t[3]];
    }
    for (int j = 0; j < 4; j++) rk[i * 4 + j] = (uint8_t)(rk[(i - 8) * 4 + j] ^ t[j]);
  }
}

static void aes256_enc_block(const uint8_t rk[240], const uint8_t in[16], uint8_t out[16]) {
  uint8_t s[16];
  for (int i = 0; i < 16; i++) s[i] = (uint8_t)(in[i] ^ rk[i]);
  for (int r = 1; r <= 14; r++) {
    uint8_t t[16];
    for (int i = 0; i < 16; i++) s[i] = SBOX[s[i]];
    /* ShiftRows */
    t[0]=s[0]; t[1]=s[5]; t[2]=s[10]; t[3]=s[15];
    t[4]=s[4]; t[5]=s[9]; t[6]=s[14]; t[7]=s[3];
    t[8]=s[8]; t[9]=s[13]; t[10]=s[2]; t[11]=s[7];
    t[12]=s[12]; t[13]=s[1]; t[14]=s[6]; t[15]=s[11];
    if (r < 14) {
      for (int c = 0; c < 4; c++) {
        uint8_t *p = t + c * 4;
        uint8_t a0=p[0], a1=p[1], a2=p[2], a3=p[3];
        uint8_t x = (uint8_t)(a0 ^ a1 ^ a2 ^ a3);
        p[0] = (uint8_t)(a0 ^ x ^ xtime((uint8_t)(a0 ^ a1)));
        p[1] = (uint8_t)(a1 ^ x ^ xtime((uint8_t)(a1 ^ a2)));
        p[2] = (uint8_t)(a2 ^ x ^ xtime((uint8_t)(a2 ^ a3)));
        p[3] = (uint8_t)(a3 ^ x ^ xtime((uint8_t)(a3 ^ a0)));
      }
    }
    for (int i = 0; i < 16; i++) s[i] = (uint8_t)(t[i] ^ rk[r * 16 + i]);
  }
  gs_memcpy(out, s, 16);
}

static void ghash_mul(uint8_t x[16], const uint8_t h[16]) {
  uint8_t z[16], v[16];
  gs_memset(z, 0, 16);
  gs_memcpy(v, h, 16);
  for (int i = 0; i < 128; i++) {
    if (x[i / 8] & (0x80u >> (i % 8))) {
      for (int j = 0; j < 16; j++) z[j] ^= v[j];
    }
    int lsb = v[15] & 1;
    for (int j = 15; j > 0; j--) v[j] = (uint8_t)((v[j] >> 1) | ((v[j - 1] & 1) << 7));
    v[0] >>= 1;
    if (lsb) v[0] ^= 0xe1;
  }
  gs_memcpy(x, z, 16);
}

static void ghash_update(uint8_t y[16], const uint8_t h[16], const uint8_t *data, size_t len) {
  size_t off = 0;
  while (off < len) {
    uint8_t blk[16];
    gs_memset(blk, 0, 16);
    size_t n = (len - off >= 16) ? 16 : (len - off);
    gs_memcpy(blk, data + off, n);
    for (int i = 0; i < 16; i++) y[i] ^= blk[i];
    ghash_mul(y, h);
    off += n;
  }
}

static void aes256_gcm_tag(const uint8_t rk[240], const uint8_t h[16], const uint8_t j0[16],
                           const uint8_t *aad, size_t alen, const uint8_t *ct, size_t clen,
                           uint8_t tag[16]) {
  uint8_t y[16], lenb[16], s[16];
  gs_memset(y, 0, 16);
  if (alen > 0) ghash_update(y, h, aad, alen);
  if (clen > 0) ghash_update(y, h, ct, clen);
  uint64_t ab = (uint64_t)alen * 8u, cb = (uint64_t)clen * 8u;
  for (int i = 0; i < 8; i++) {
    lenb[7 - i] = (uint8_t)(ab >> (i * 8));
    lenb[15 - i] = (uint8_t)(cb >> (i * 8));
  }
  ghash_update(y, h, lenb, 16);
  aes256_enc_block(rk, j0, s);
  for (int i = 0; i < 16; i++) tag[i] = (uint8_t)(y[i] ^ s[i]);
}

static void inc32(uint8_t ctr[16]) {
  for (int i = 15; i >= 12; i--) {
    ctr[i] = (uint8_t)(ctr[i] + 1);
    if (ctr[i] != 0) break;
  }
}

static void aes256_gcm_crypt(const uint8_t rk[240], const uint8_t j0[16],
                             const uint8_t *in, uint8_t *out, size_t len) {
  uint8_t ctr[16], ks[16];
  gs_memcpy(ctr, j0, 16);
  size_t off = 0;
  while (off < len) {
    inc32(ctr);
    aes256_enc_block(rk, ctr, ks);
    size_t n = (len - off >= 16) ? 16 : (len - off);
    for (size_t i = 0; i < n; i++) out[off + i] = (uint8_t)(in[off + i] ^ ks[i]);
    off += n;
  }
}

static void aes256_gcm_seal(const uint8_t key[32], const uint8_t iv[12],
                            const uint8_t *aad, size_t alen,
                            const uint8_t *pt, size_t plen,
                            uint8_t *ct, uint8_t tag[16]) {
  uint8_t rk[240], zero[16], h[16], j0[16];
  aes256_expand(key, rk);
  gs_memset(zero, 0, 16);
  aes256_enc_block(rk, zero, h);
  gs_memcpy(j0, iv, 12);
  j0[12] = 0; j0[13] = 0; j0[14] = 0; j0[15] = 1;
  aes256_gcm_crypt(rk, j0, pt, ct, plen);
  aes256_gcm_tag(rk, h, j0, aad, alen, ct, plen, tag);
}

static int aes256_gcm_open(const uint8_t key[32], const uint8_t iv[12],
                           const uint8_t *aad, size_t alen,
                           const uint8_t *ct, size_t clen,
                           const uint8_t tag[16], uint8_t *pt) {
  uint8_t rk[240], zero[16], h[16], j0[16], calc[16];
  aes256_expand(key, rk);
  gs_memset(zero, 0, 16);
  aes256_enc_block(rk, zero, h);
  gs_memcpy(j0, iv, 12);
  j0[12] = 0; j0[13] = 0; j0[14] = 0; j0[15] = 1;
  aes256_gcm_tag(rk, h, j0, aad, alen, ct, clen, calc);
  if (gs_memcmp(calc, tag, 16) != 0) return 0;
  aes256_gcm_crypt(rk, j0, ct, pt, clen);
  return 1;
}

/* ---------- TLS 1.3 Nonce & Record Layer (RFC 8446 §5.2, §5.3) ---------- */
static void tls13_make_nonce(const uint8_t iv[12], uint64_t seq, uint8_t nonce[12]) {
  gs_memcpy(nonce, iv, 12);
  for (int i = 0; i < 8; i++) nonce[11 - i] ^= (uint8_t)((seq >> (i * 8)) & 0xffu);
}

static size_t tls13_seal_record(const uint8_t key[32], const uint8_t iv[12], uint64_t seq,
                                uint8_t inner_ct, const uint8_t *pt, size_t plen, size_t pad_len,
                                uint8_t *out_rec, size_t out_cap) {
  size_t inner_len = plen + 1 + pad_len;
  size_t ct_len = inner_len + 16;
  if (inner_len > 16384 || 5 + ct_len > out_cap) return 0;
  uint8_t inner[512];
  if (inner_len > sizeof(inner)) return 0;
  if (plen > 0) gs_memcpy(inner, pt, plen);
  inner[plen] = inner_ct;
  if (pad_len > 0) gs_memset(inner + plen + 1, 0, pad_len);
  out_rec[0] = 0x17; /* application_data */
  out_rec[1] = 0x03;
  out_rec[2] = 0x03;
  out_rec[3] = (uint8_t)((ct_len >> 8) & 0xff);
  out_rec[4] = (uint8_t)(ct_len & 0xff);
  uint8_t nonce[12];
  tls13_make_nonce(iv, seq, nonce);
  aes256_gcm_seal(key, nonce, out_rec, 5, inner, inner_len, out_rec + 5, out_rec + 5 + inner_len);
  return 5 + ct_len;
}

static int tls13_open_record(const uint8_t key[32], const uint8_t iv[12], uint64_t seq,
                             const uint8_t *rec, size_t rec_len,
                             uint8_t *out_ct, uint8_t *out_pt, size_t *out_plen) {
  if (rec_len < 5 + 1 + 16) return 0;
  if (rec[0] != 0x17 || rec[1] != 0x03 || rec[2] != 0x03) return 0;
  size_t declared = ((size_t)rec[3] << 8) | rec[4];
  if (declared + 5 != rec_len || declared > 16640) return 0;
  size_t inner_len = declared - 16;
  uint8_t nonce[12], inner[512];
  if (inner_len > sizeof(inner)) return 0;
  tls13_make_nonce(iv, seq, nonce);
  if (!aes256_gcm_open(key, nonce, rec, 5, rec + 5, inner_len, rec + 5 + inner_len, inner)) return 0;
  size_t end = inner_len;
  while (end > 0 && inner[end - 1] == 0) end--;
  if (end == 0) return 0;
  *out_ct = inner[end - 1];
  *out_plen = end - 1;
  if (end - 1 > 0) gs_memcpy(out_pt, inner, end - 1);
  return 1;
}

/* ---------- TLS 1.3 ClientHello / ServerHello Framing (RFC 8446 §4.1.2, §4.1.3) ---------- */
static void put_u16(uint8_t *p, uint16_t v) { p[0] = (uint8_t)(v >> 8); p[1] = (uint8_t)(v & 0xff); }
static uint16_t get_u16(const uint8_t *p) { return (uint16_t)(((uint16_t)p[0] << 8) | p[1]); }
static void put_u24(uint8_t *p, uint32_t v) {
  p[0] = (uint8_t)((v >> 16) & 0xff); p[1] = (uint8_t)((v >> 8) & 0xff); p[2] = (uint8_t)(v & 0xff);
}
static uint32_t get_u24(const uint8_t *p) {
  return ((uint32_t)p[0] << 16) | ((uint32_t)p[1] << 8) | p[2];
}

static size_t build_client_hello(uint8_t *buf, const uint8_t random[32],
                                 const uint8_t *sid, uint8_t sid_len,
                                 const uint8_t x25519_pub[32]) {
  uint8_t exts[128];
  size_t e = 0;
  /* supported_versions (0x002b): list len=2, 0x0304 */
  put_u16(exts + e, 43); e += 2; put_u16(exts + e, 3); e += 2;
  exts[e++] = 2; put_u16(exts + e, 0x0304); e += 2;
  /* supported_groups (0x000a): list len=2, x25519(29) */
  put_u16(exts + e, 10); e += 2; put_u16(exts + e, 4); e += 2;
  put_u16(exts + e, 2); e += 2; put_u16(exts + e, 29); e += 2;
  /* signature_algorithms (0x000d): list len=4, ecdsa_p256_sha256, ed25519 */
  put_u16(exts + e, 13); e += 2; put_u16(exts + e, 6); e += 2;
  put_u16(exts + e, 4); e += 2; put_u16(exts + e, 0x0403); e += 2; put_u16(exts + e, 0x0807); e += 2;
  /* psk_key_exchange_modes (0x002d): list len=1, psk_dhe_ke(1) */
  put_u16(exts + e, 45); e += 2; put_u16(exts + e, 2); e += 2;
  exts[e++] = 1; exts[e++] = 1;
  /* key_share (0x0033): client_shares len=36, group=29, key_len=32, pub */
  put_u16(exts + e, 51); e += 2; put_u16(exts + e, 38); e += 2;
  put_u16(exts + e, 36); e += 2; put_u16(exts + e, 29); e += 2; put_u16(exts + e, 32); e += 2;
  gs_memcpy(exts + e, x25519_pub, 32); e += 32;

  size_t p = 4;
  put_u16(buf + p, 0x0303); p += 2;
  gs_memcpy(buf + p, random, 32); p += 32;
  buf[p++] = sid_len;
  if (sid_len > 0) { gs_memcpy(buf + p, sid, sid_len); p += sid_len; }
  /* cipher_suites: TLS_AES_256_GCM_SHA384(0x1302), TLS_AES_128_GCM_SHA256(0x1301) */
  put_u16(buf + p, 4); p += 2;
  put_u16(buf + p, 0x1302); p += 2;
  put_u16(buf + p, 0x1301); p += 2;
  /* legacy_compression_methods: [0] */
  buf[p++] = 1; buf[p++] = 0;
  /* extensions */
  put_u16(buf + p, (uint16_t)e); p += 2;
  gs_memcpy(buf + p, exts, e); p += e;

  buf[0] = 1; /* client_hello */
  put_u24(buf + 1, (uint32_t)(p - 4));
  return p;
}

static int parse_client_hello(const uint8_t *buf, size_t len, uint8_t out_pub[32], int *out_has_tls13) {
  *out_has_tls13 = 0;
  if (len < 4 + 2 + 32 + 1) return 0;
  if (buf[0] != 1) return 0;
  if (get_u24(buf + 1) + 4 != len) return 0;
  size_t p = 4;
  if (get_u16(buf + p) != 0x0303) return 0;
  p += 2 + 32;
  uint8_t sid_len = buf[p++];
  if (p + sid_len + 2 > len) return 0;
  p += sid_len;
  uint16_t cs_len = get_u16(buf + p); p += 2;
  if (cs_len < 2 || (cs_len & 1) != 0 || p + cs_len + 1 > len) return 0;
  int has_suite = 0;
  for (uint16_t i = 0; i < cs_len; i += 2) {
    uint16_t s = get_u16(buf + p + i);
    if (s == 0x1301 || s == 0x1302 || s == 0x1303) has_suite = 1;
  }
  if (!has_suite) return 0;
  p += cs_len;
  uint8_t cm_len = buf[p++];
  if (cm_len < 1 || p + cm_len + 2 > len) return 0;
  p += cm_len;
  uint16_t ex_len = get_u16(buf + p); p += 2;
  if (p + ex_len != len) return 0;
  int got_pub = 0;
  size_t end = p + ex_len;
  while (p + 4 <= end) {
    uint16_t et = get_u16(buf + p);
    uint16_t el = get_u16(buf + p + 2);
    p += 4;
    if (p + el > end) return 0;
    if (et == 43 && el >= 3) {
      uint8_t vl = buf[p];
      for (uint8_t i = 0; i + 1 < vl && (size_t)i + 2 < el; i += 2) {
        if (get_u16(buf + p + 1 + i) == 0x0304) *out_has_tls13 = 1;
      }
    } else if (et == 51 && el >= 2) {
      uint16_t sl = get_u16(buf + p);
      if (sl + 2 <= el && sl >= 36) {
        if (get_u16(buf + p + 2) == 29 && get_u16(buf + p + 4) == 32) {
          gs_memcpy(out_pub, buf + p + 6, 32);
          got_pub = 1;
        }
      }
    }
    p += el;
  }
  return (p == end && *out_has_tls13 && got_pub) ? 1 : 0;
}

static size_t build_server_hello(uint8_t *buf, const uint8_t random[32],
                                 const uint8_t *sid, uint8_t sid_len,
                                 uint16_t suite, const uint8_t x25519_pub[32]) {
  uint8_t exts[64];
  size_t e = 0;
  put_u16(exts + e, 43); e += 2; put_u16(exts + e, 2); e += 2; put_u16(exts + e, 0x0304); e += 2;
  put_u16(exts + e, 51); e += 2; put_u16(exts + e, 36); e += 2;
  put_u16(exts + e, 29); e += 2; put_u16(exts + e, 32); e += 2;
  gs_memcpy(exts + e, x25519_pub, 32); e += 32;

  size_t p = 4;
  put_u16(buf + p, 0x0303); p += 2;
  gs_memcpy(buf + p, random, 32); p += 32;
  buf[p++] = sid_len;
  if (sid_len > 0) { gs_memcpy(buf + p, sid, sid_len); p += sid_len; }
  put_u16(buf + p, suite); p += 2;
  buf[p++] = 0; /* legacy_compression_method */
  put_u16(buf + p, (uint16_t)e); p += 2;
  gs_memcpy(buf + p, exts, e); p += e;

  buf[0] = 2; /* server_hello */
  put_u24(buf + 1, (uint32_t)(p - 4));
  return p;
}

static int parse_server_hello(const uint8_t *buf, size_t len, uint16_t *out_suite,
                              uint8_t out_pub[32], int *out_is_hrr) {
  static const uint8_t HRR_RANDOM[32] = {
    0xcf,0x21,0xad,0x74,0xe5,0x9a,0x61,0x11,0xbe,0x1d,0x8c,0x02,0x1e,0x65,0xb8,0x91,
    0xc2,0xa2,0x11,0x16,0x7a,0xbb,0x8c,0x5e,0x07,0x9e,0x09,0xe2,0xc8,0xa8,0x33,0x9c
  };
  *out_is_hrr = 0;
  if (len < 4 + 2 + 32 + 1 + 2 + 1 + 2) return 0;
  if (buf[0] != 2 || get_u24(buf + 1) + 4 != len) return 0;
  size_t p = 4;
  if (get_u16(buf + p) != 0x0303) return 0;
  p += 2;
  if (gs_memcmp(buf + p, HRR_RANDOM, 32) == 0) *out_is_hrr = 1;
  p += 32;
  uint8_t sid_len = buf[p++];
  if (p + sid_len + 5 > len) return 0;
  p += sid_len;
  *out_suite = get_u16(buf + p); p += 2;
  if (*out_suite != 0x1301 && *out_suite != 0x1302 && *out_suite != 0x1303) return 0;
  if (buf[p++] != 0) return 0;
  uint16_t ex_len = get_u16(buf + p); p += 2;
  if (p + ex_len != len) return 0;
  int has_v13 = 0, got_pub = 0;
  size_t end = p + ex_len;
  while (p + 4 <= end) {
    uint16_t et = get_u16(buf + p);
    uint16_t el = get_u16(buf + p + 2);
    p += 4;
    if (p + el > end) return 0;
    if (et == 43 && el == 2 && get_u16(buf + p) == 0x0304) has_v13 = 1;
    if (et == 51 && el == 36 && get_u16(buf + p) == 29 && get_u16(buf + p + 2) == 32) {
      gs_memcpy(out_pub, buf + p + 4, 32);
      got_pub = 1;
    }
    p += el;
  }
  return (p == end && has_v13 && got_pub) ? 1 : 0;
}

int c_main(int argc, char **argv) {
  (void)argc; (void)argv;

  /* 1. RFC 8448 §3 & RFC 8446 §4.1.3 SHA-256 / HKDF KATs */
  uint8_t empty_hash[32], exp_empty[32];
  sha256_once((const uint8_t *)"", 0, empty_hash);
  hex_decode("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", exp_empty, 32);
  check(gs_memcmp(empty_hash, exp_empty, 32) == 0, "sha256_empty_kat");

  uint8_t hrr_digest[32], exp_hrr[32];
  sha256_once((const uint8_t *)"HelloRetryRequest", 17, hrr_digest);
  hex_decode("cf21ad74e59a6111be1d8c021e65b891c2a211167abb8c5e079e09e2c8a8339c", exp_hrr, 32);
  check(gs_memcmp(hrr_digest, exp_hrr, 32) == 0, "rfc8446_hrr_magic_sha256");

  uint8_t zero32[32]; gs_memset(zero32, 0, 32);
  uint8_t early_secret[32], exp_early[32];
  hkdf_extract(NULL, 0, zero32, 32, early_secret);
  hex_decode("33ad0a1c607ec03b09e6cd9893680ce210adf300aa1f2660e1b22e10f170f92a", exp_early, 32);
  check(gs_memcmp(early_secret, exp_early, 32) == 0, "rfc8448_early_secret");

  uint8_t derived_early[32], exp_derived[32];
  hkdf_expand_label(early_secret, "derived", empty_hash, 32, derived_early, 32);
  hex_decode("6f2615a108c702c5678f54fc9dbab69716c076189c48250cebeac3576c3611ba", exp_derived, 32);
  check(gs_memcmp(derived_early, exp_derived, 32) == 0, "rfc8448_derived_secret");

  /* 2. ClientHello / ServerHello framing & strict parsing */
  uint8_t c_rand[32], s_rand[32], sid[8], c_pub[32], s_pub[32];
  for (int i = 0; i < 32; i++) { c_rand[i] = (uint8_t)(i + 1); s_rand[i] = (uint8_t)(0xa0 + i); c_pub[i] = (uint8_t)(0x10 + i); s_pub[i] = (uint8_t)(0x50 + i); }
  for (int i = 0; i < 8; i++) sid[i] = (uint8_t)(0xe0 + i);

  uint8_t ch[256], sh[256], parsed_pub[32];
  size_t ch_len = build_client_hello(ch, c_rand, sid, 8, c_pub);
  int has_tls13 = 0;
  check(parse_client_hello(ch, ch_len, parsed_pub, &has_tls13) == 1, "client_hello_parse_ok");
  check(has_tls13 == 1 && gs_memcmp(parsed_pub, c_pub, 32) == 0, "client_hello_keyshare_roundtrip");
  check(parse_client_hello(ch, ch_len - 1, parsed_pub, &has_tls13) == 0, "client_hello_truncated_reject");
  uint8_t bad_ch[256]; gs_memcpy(bad_ch, ch, ch_len); bad_ch[5] = 0x02; /* bad legacy_version */
  check(parse_client_hello(bad_ch, ch_len, parsed_pub, &has_tls13) == 0, "client_hello_bad_ver_reject");

  size_t sh_len = build_server_hello(sh, s_rand, sid, 8, 0x1302, s_pub);
  uint16_t parsed_suite = 0; int is_hrr = 0;
  check(parse_server_hello(sh, sh_len, &parsed_suite, parsed_pub, &is_hrr) == 1, "server_hello_parse_ok");
  check(parsed_suite == 0x1302 && is_hrr == 0 && gs_memcmp(parsed_pub, s_pub, 32) == 0, "server_hello_roundtrip");
  uint8_t hrr[256];
  size_t hrr_len = build_server_hello(hrr, hrr_digest, sid, 8, 0x1302, s_pub);
  check(parse_server_hello(hrr, hrr_len, &parsed_suite, parsed_pub, &is_hrr) == 1 && is_hrr == 1, "server_hello_hrr_detect");
  uint8_t bad_sh[256]; gs_memcpy(bad_sh, sh, sh_len); bad_sh[4 + 2 + 32 + 1 + 8 + 1] = 0xff; /* invalid suite */
  check(parse_server_hello(bad_sh, sh_len, &parsed_suite, parsed_pub, &is_hrr) == 0, "server_hello_bad_suite_reject");

  /* 3. Full TLS 1.3 Key Schedule chain from transcript(CH || SH) */
  uint8_t tx_buf[512], tx_hash[32], shared_secret[32];
  gs_memcpy(tx_buf, ch, ch_len);
  gs_memcpy(tx_buf + ch_len, sh, sh_len);
  sha256_once(tx_buf, ch_len + sh_len, tx_hash);
  for (int i = 0; i < 32; i++) shared_secret[i] = (uint8_t)(0x42 ^ i);

  uint8_t hs_secret[32], c_hs[32], s_hs[32], derived_hs[32], master_secret[32];
  uint8_t c_ap[32], s_ap[32], s_key[32], s_iv[12], c_key[32], c_iv[12], fin_key[32], verify_data[32];
  hkdf_extract(derived_early, 32, shared_secret, 32, hs_secret);
  hkdf_expand_label(hs_secret, "c hs traffic", tx_hash, 32, c_hs, 32);
  hkdf_expand_label(hs_secret, "s hs traffic", tx_hash, 32, s_hs, 32);
  hkdf_expand_label(hs_secret, "derived", empty_hash, 32, derived_hs, 32);
  hkdf_extract(derived_hs, 32, zero32, 32, master_secret);
  hkdf_expand_label(master_secret, "c ap traffic", tx_hash, 32, c_ap, 32);
  hkdf_expand_label(master_secret, "s ap traffic", tx_hash, 32, s_ap, 32);
  hkdf_expand_label(c_ap, "key", NULL, 0, c_key, 32);
  hkdf_expand_label(c_ap, "iv", NULL, 0, c_iv, 12);
  hkdf_expand_label(s_ap, "key", NULL, 0, s_key, 32);
  hkdf_expand_label(s_ap, "iv", NULL, 0, s_iv, 12);
  hkdf_expand_label(c_hs, "finished", NULL, 0, fin_key, 32);
  hmac_sha256(fin_key, 32, tx_hash, 32, verify_data);
  check(gs_memcmp(c_hs, s_hs, 32) != 0, "tls13_hs_secrets_distinct");
  check(gs_memcmp(c_ap, s_ap, 32) != 0, "tls13_ap_secrets_distinct");
  check(gs_memcmp(c_key, s_key, 32) != 0, "tls13_ap_keys_distinct");
  check(gs_memcmp(verify_data, zero32, 32) != 0, "tls13_finished_verify_data_nonzero");

  /* 4. FIPS 197 AES-256 & NIST SP 800-38D GCM Case 14 KATs */
  uint8_t rk[240], zero16[16], blk[16], exp_blk[16];
  gs_memset(zero16, 0, 16);
  aes256_expand(zero32, rk);
  aes256_enc_block(rk, zero16, blk);
  hex_decode("dc95c078a2408989ad48a21492842087", exp_blk, 16);
  check(gs_memcmp(blk, exp_blk, 16) == 0, "fips197_aes256_zero_kat");

  uint8_t zero12[12], ct14[16], tag14[16], exp_ct14[16], exp_tag14[16];
  gs_memset(zero12, 0, 12);
  aes256_gcm_seal(zero32, zero12, NULL, 0, zero16, 16, ct14, tag14);
  hex_decode("cea7403d4d606b6e074ec5d3baf39d18", exp_ct14, 16);
  hex_decode("d0d1c8a799996bf0265b98b5d48ab919", exp_tag14, 16);
  check(gs_memcmp(ct14, exp_ct14, 16) == 0, "nist_gcm_case14_ct");
  check(gs_memcmp(tag14, exp_tag14, 16) == 0, "nist_gcm_case14_tag");

  /* 5. TLS 1.3 Record-Layer Encrypt/Decrypt + Fail-Closed Tamper Tests */
  const uint8_t msg0[] = "GET /health HTTP/1.1\r\n\r\n";
  const uint8_t msg1[] = "pong";
  uint8_t rec0[256], rec1[256], dec[256], dec_ct = 0;
  size_t dec_len = 0;
  size_t r0_len = tls13_seal_record(c_key, c_iv, 0, 23, msg0, 24, 5, rec0, sizeof(rec0));
  check(r0_len == 5 + 24 + 1 + 5 + 16, "tls13_rec0_len_with_padding");
  check(tls13_open_record(c_key, c_iv, 0, rec0, r0_len, &dec_ct, dec, &dec_len) == 1 &&
        dec_ct == 23 && dec_len == 24 && gs_memcmp(dec, msg0, 24) == 0, "tls13_rec0_open_roundtrip");

  size_t r1_len = tls13_seal_record(s_key, s_iv, 1, 22, msg1, 4, 0, rec1, sizeof(rec1));
  check(r1_len == 5 + 4 + 1 + 16, "tls13_rec1_len_no_padding");
  check(tls13_open_record(s_key, s_iv, 1, rec1, r1_len, &dec_ct, dec, &dec_len) == 1 &&
        dec_ct == 22 && dec_len == 4 && gs_memcmp(dec, msg1, 4) == 0, "tls13_rec1_open_roundtrip");

  /* Fail-closed: wrong seq nonce */
  check(tls13_open_record(c_key, c_iv, 1, rec0, r0_len, &dec_ct, dec, &dec_len) == 0, "tls13_rec_wrong_seq_reject");
  /* Fail-closed: 1-bit tag tamper */
  uint8_t bad_rec[256]; gs_memcpy(bad_rec, rec0, r0_len); bad_rec[r0_len - 1] ^= 0x01;
  check(tls13_open_record(c_key, c_iv, 0, bad_rec, r0_len, &dec_ct, dec, &dec_len) == 0, "tls13_rec_tag_tamper_reject");
  /* Fail-closed: bad AAD header */
  gs_memcpy(bad_rec, rec0, r0_len); bad_rec[0] = 0x16;
  check(tls13_open_record(c_key, c_iv, 0, bad_rec, r0_len, &dec_ct, dec, &dec_len) == 0, "tls13_rec_bad_aad_reject");

  gs_write_str("TLS13_HANDSHAKE_PROBE=");
  gs_write_str(g_fails == 0 ? "PASS" : "FAIL");
  gs_write_str(" checks=");
  gs_write_u32(g_checks - g_fails);
  gs_write_str("/");
  gs_write_u32(g_checks);
  gs_write_str("\n");
  return g_fails == 0 ? 0 : 1;
}

__asm__(
  ".text\n"
  ".global _start\n"
  "_start:\n"
  "  xor %rbp, %rbp\n"
  "  mov (%rsp), %rdi\n"
  "  lea 8(%rsp), %rsi\n"
  "  and $-16, %rsp\n"
  "  call c_main\n"
  "  mov %rax, %rdi\n"
  "  mov $60, %rax\n"
  "  syscall\n"
);
