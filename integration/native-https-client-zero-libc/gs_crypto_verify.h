/*
 * gs_crypto_verify.h — Freestanding zero-libc cryptographic verification library
 * for gs_https_fetch.elf (X.509 signature chain + TLS 1.3 CertificateVerify).
 *
 * Supported algorithms:
 *   - SHA-384 / SHA-512 (FIPS 180-4; SHA-256 provided by gs_https_fetch.c)
 *   - Ed25519 (RFC 8032): keygen, sign (selftest), strict canonical verify
 *   - ECDSA P-256 / secp256r1 (FIPS 186-4 / SEC1): on-curve check, strict verify
 *   - RSA-PSS (RFC 8017 8.1.2, MGF1-SHA256/384/512, up to 4096-bit modulus)
 *   - RSA PKCS#1 v1.5 (RFC 8017 8.2.2, SHA-256/384/512, for real CA chains)
 *
 * Zero libc, zero heap allocation, strict fail-closed error handling.
 */
#ifndef GS_CRYPTO_VERIFY_H
#define GS_CRYPTO_VERIFY_H

#include <stdint.h>
#include <stddef.h>

/* ---------- SHA-512 & SHA-384 (FIPS 180-4) ---------- */
static const uint64_t K512[80] = {
  0x428a2f98d728ae22ULL,0x7137449123ef65cdULL,0xb5c0fbcfec4d3b2fULL,0xe9b5dba58189dbbcULL,
  0x3956c25bf348b538ULL,0x59f111f1b605d019ULL,0x923f82a4af194f9bULL,0xab1c5ed5da6d8118ULL,
  0xd807aa98a3030242ULL,0x12835b0145706fbeULL,0x243185be4ee4b28cULL,0x550c7dc3d5ffb4e2ULL,
  0x72be5d74f27b896fULL,0x80deb1fe3b1696b1ULL,0x9bdc06a725c71235ULL,0xc19bf174cf692694ULL,
  0xe49b69c19ef14ad2ULL,0xefbe4786384f25e3ULL,0x0fc19dc68b8cd5b5ULL,0x240ca1cc77ac9c65ULL,
  0x2de92c6f592b0275ULL,0x4a7484aa6ea6e483ULL,0x5cb0a9dcbd41fbd4ULL,0x76f988da831153b5ULL,
  0x983e5152ee66dfabULL,0xa831c66d2db43210ULL,0xb00327c898fb213fULL,0xbf597fc7beef0ee4ULL,
  0xc6e00bf33da88fc2ULL,0xd5a79147930aa725ULL,0x06ca6351e003826fULL,0x142929670a0e6e70ULL,
  0x27b70a8546d22ffcULL,0x2e1b21385c26c926ULL,0x4d2c6dfc5ac42aedULL,0x53380d139d95b3dfULL,
  0x650a73548baf63deULL,0x766a0abb3c77b2a8ULL,0x81c2c92e47edaee6ULL,0x92722c851482353bULL,
  0xa2bfe8a14cf10364ULL,0xa81a664bbc423001ULL,0xc24b8b70d0f89791ULL,0xc76c51a30654be30ULL,
  0xd192e819d6ef5218ULL,0xd69906245565a910ULL,0xf40e35855771202aULL,0x106aa07032bbd1b8ULL,
  0x19a4c116b8d2d0c8ULL,0x1e376c085141ab53ULL,0x2748774cdf8eeb99ULL,0x34b0bcb5e19b48a8ULL,
  0x391c0cb3c5c95a63ULL,0x4ed8aa4ae3418acbULL,0x5b9cca4f7763e373ULL,0x682e6ff3d6b2b8a3ULL,
  0x748f82ee5defb2fcULL,0x78a5636f43172f60ULL,0x84c87814a1f0ab72ULL,0x8cc702081a6439ecULL,
  0x90befffa23631e28ULL,0xa4506cebde82bde9ULL,0xbef9a3f7b2c67915ULL,0xc67178f2e372532bULL,
  0xca273eceea26619cULL,0xd186b8c721c0c207ULL,0xeada7dd6cde0eb1eULL,0xf57d4f7fee6ed178ULL,
  0x06f067aa72176fbaULL,0x0a637dc5a2c898a6ULL,0x113f9804bef90daeULL,0x1b710b35131c471bULL,
  0x28db77f523047d84ULL,0x32caab7b40c72493ULL,0x3c9ebe0a15c9bebcULL,0x431d67c49c100d4cULL,
  0x4cc5d4becb3e42b6ULL,0x597f299cfc657e2aULL,0x5fcb6fab3ad6faecULL,0x6c44198c4a475817ULL
};

static inline uint64_t ror64(uint64_t x, int n) { return (x >> n) | (x << (64 - n)); }

static void sha512_block(uint64_t st[8], const uint8_t b[128]) {
  uint64_t w[80];
  for (int i = 0; i < 16; i++) {
    w[i] = ((uint64_t)b[i*8+0] << 56) | ((uint64_t)b[i*8+1] << 48) |
           ((uint64_t)b[i*8+2] << 40) | ((uint64_t)b[i*8+3] << 32) |
           ((uint64_t)b[i*8+4] << 24) | ((uint64_t)b[i*8+5] << 16) |
           ((uint64_t)b[i*8+6] << 8)  |  (uint64_t)b[i*8+7];
  }
  for (int i = 16; i < 80; i++) {
    uint64_t s0 = ror64(w[i-15], 1) ^ ror64(w[i-15], 8) ^ (w[i-15] >> 7);
    uint64_t s1 = ror64(w[i-2], 19) ^ ror64(w[i-2], 61) ^ (w[i-2] >> 6);
    w[i] = w[i-16] + s0 + w[i-7] + s1;
  }
  uint64_t a=st[0],b_=st[1],c=st[2],d=st[3],e=st[4],f=st[5],g=st[6],h=st[7];
  for (int i = 0; i < 80; i++) {
    uint64_t S1 = ror64(e, 14) ^ ror64(e, 18) ^ ror64(e, 41);
    uint64_t ch = (e & f) ^ ((~e) & g);
    uint64_t t1 = h + S1 + ch + K512[i] + w[i];
    uint64_t S0 = ror64(a, 28) ^ ror64(a, 34) ^ ror64(a, 39);
    uint64_t maj = (a & b_) ^ (a & c) ^ (b_ & c);
    uint64_t t2 = S0 + maj;
    h=g; g=f; f=e; e=d+t1; d=c; c=b_; b_=a; a=t1+t2;
  }
  st[0]+=a; st[1]+=b_; st[2]+=c; st[3]+=d; st[4]+=e; st[5]+=f; st[6]+=g; st[7]+=h;
}

static void sha512_core(const uint64_t iv[8], const uint8_t *msg, size_t len, uint8_t out[64]) {
  uint64_t st[8];
  for (int i = 0; i < 8; i++) st[i] = iv[i];
  size_t off = 0;
  while (len - off >= 128) {
    sha512_block(st, msg + off);
    off += 128;
  }
  uint8_t tail[256];
  gs_memset(tail, 0, sizeof(tail));
  size_t rem = len - off;
  if (rem) gs_memcpy(tail, msg + off, rem);
  tail[rem] = 0x80;
  size_t total_tail = (rem + 1 + 16 <= 128) ? 128 : 256;
  uint64_t bits_lo = (uint64_t)len * 8;
  uint64_t bits_hi = (uint64_t)len >> 61;
  for (int i = 0; i < 8; i++) {
    tail[total_tail - 16 + i] = (uint8_t)(bits_hi >> (56 - i * 8));
    tail[total_tail - 8  + i] = (uint8_t)(bits_lo >> (56 - i * 8));
  }
  sha512_block(st, tail);
  if (total_tail == 256) sha512_block(st, tail + 128);
  for (int i = 0; i < 8; i++) {
    for (int j = 0; j < 8; j++) out[i*8 + j] = (uint8_t)(st[i] >> (56 - j * 8));
  }
}

static void sha512_once(const uint8_t *msg, size_t len, uint8_t out[64]) {
  static const uint64_t IV[8] = {
    0x6a09e667f3bcc908ULL,0xbb67ae8584caa73bULL,0x3c6ef372fe94f82bULL,0xa54ff53a5f1d36f1ULL,
    0x510e527fade682d1ULL,0x9b05688c2b3e6c1fULL,0x1f83d9abfb41bd6bULL,0x5be0cd19137e2179ULL
  };
  sha512_core(IV, msg, len, out);
}

static void sha384_once(const uint8_t *msg, size_t len, uint8_t out[48]) {
  static const uint64_t IV[8] = {
    0xcbbb9d5dc1059ed8ULL,0x629a292a367cd507ULL,0x9159015a3070dd17ULL,0x152fecd8f70e5939ULL,
    0x67332667ffc00b31ULL,0x8eb44a8768581511ULL,0xdb0c2e0d64f98fa7ULL,0x47b5481dbefa4fa4ULL
  };
  uint8_t full[64];
  sha512_core(IV, msg, len, full);
  gs_memcpy(out, full, 48);
}

#define GS_HASH_SHA256 1
#define GS_HASH_SHA384 2
#define GS_HASH_SHA512 3

static size_t gs_hash_len(int alg) {
  if (alg == GS_HASH_SHA256) return 32;
  if (alg == GS_HASH_SHA384) return 48;
  if (alg == GS_HASH_SHA512) return 64;
  return 0;
}

static int gs_hash_once(int alg, const uint8_t *msg, size_t len, uint8_t out[64]) {
  if (alg == GS_HASH_SHA256) { sha256_once(msg, len, out); return 1; }
  if (alg == GS_HASH_SHA384) { sha384_once(msg, len, out); return 1; }
  if (alg == GS_HASH_SHA512) { sha512_once(msg, len, out); return 1; }
  return 0;
}

/* ---------- Ed25519 (RFC 8032) ---------- */
typedef int64_t fe25[16]; /* TweetNaCl-style 16-limb radix 2^16 field element mod 2^255-19 */

static void fe25_set0(fe25 o) { for (int i=0;i<16;i++) o[i]=0; }
static void fe25_set1(fe25 o) { fe25_set0(o); o[0]=1; }
static void fe25_copy(fe25 o, const fe25 a) { for (int i=0;i<16;i++) o[i]=a[i]; }

static void fe25_car(fe25 o) {
  int64_t c;
  for (int i = 0; i < 16; i++) {
    o[i] += (1LL << 16);
    c = o[i] >> 16;
    o[(i+1) * (i<15)] += c - 1 + 37 * (c - 1) * (i == 15);
    o[i] -= c << 16;
  }
}

static void fe25_sel(fe25 p, fe25 q, int b) {
  int64_t c = ~(int64_t)(b - 1);
  for (int i = 0; i < 16; i++) {
    int64_t t = c & (p[i] ^ q[i]);
    p[i] ^= t;
    q[i] ^= t;
  }
}

static void fe25_pack(uint8_t o[32], const fe25 n) {
  fe25 t, m;
  fe25_copy(t, n);
  fe25_car(t); fe25_car(t); fe25_car(t);
  for (int j = 0; j < 2; j++) {
    m[0] = t[0] - 0xffed;
    for (int i = 1; i < 15; i++) {
      m[i] = t[i] - 0xffff - ((m[i-1] >> 16) & 1);
      m[i-1] &= 0xffff;
    }
    m[15] = t[15] - 0x7fff - ((m[14] >> 16) & 1);
    int b = (int)((m[15] >> 16) & 1);
    m[14] &= 0xffff;
    fe25_sel(t, m, 1 - b);
  }
  for (int i = 0; i < 16; i++) {
    o[2*i]   = (uint8_t)(t[i] & 0xff);
    o[2*i+1] = (uint8_t)(t[i] >> 8);
  }
}

static void fe25_unpack(fe25 o, const uint8_t n[32]) {
  for (int i = 0; i < 16; i++) o[i] = (int64_t)n[2*i] + ((int64_t)n[2*i+1] << 8);
  o[15] &= 0x7fff;
}

static int fe25_is_canonical_y(const uint8_t s[32]) {
  /* Reject non-canonical y >= 2^255 - 19 (ignoring sign bit at s[31] bit 7) */
  uint8_t y[32];
  for (int i = 0; i < 32; i++) y[i] = s[i];
  y[31] &= 0x7f;
  static const uint8_t P[32] = {
    0xed,0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff,
    0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff,0xff,0x7f
  };
  for (int i = 31; i >= 0; i--) {
    if (y[i] < P[i]) return 1;
    if (y[i] > P[i]) return 0;
  }
  return 0; /* y == p is non-canonical */
}

static void fe25_add(fe25 o, const fe25 a, const fe25 b) { for (int i=0;i<16;i++) o[i]=a[i]+b[i]; }
static void fe25_sub(fe25 o, const fe25 a, const fe25 b) { for (int i=0;i<16;i++) o[i]=a[i]-b[i]; }

static void fe25_mul(fe25 o, const fe25 a, const fe25 b) {
  int64_t t[31];
  for (int i = 0; i < 31; i++) t[i] = 0;
  for (int i = 0; i < 16; i++)
    for (int j = 0; j < 16; j++)
      t[i+j] += a[i] * b[j];
  for (int i = 0; i < 15; i++) t[i] += 38 * t[i+16];
  for (int i = 0; i < 16; i++) o[i] = t[i];
  fe25_car(o); fe25_car(o);
}

static void fe25_sq(fe25 o, const fe25 a) { fe25_mul(o, a, a); }

static void fe25_inv(fe25 o, const fe25 i) {
  fe25 c; fe25_copy(c, i);
  for (int a = 253; a >= 0; a--) {
    fe25_sq(c, c);
    if (a != 2 && a != 4) fe25_mul(c, c, i);
  }
  fe25_copy(o, c);
}

static void fe25_pow2523(fe25 o, const fe25 i) {
  fe25 c; fe25_copy(c, i);
  for (int a = 250; a >= 0; a--) {
    fe25_sq(c, c);
    if (a != 1) fe25_mul(c, c, i);
  }
  fe25_copy(o, c);
}

static uint8_t fe25_par(const fe25 a) {
  uint8_t d[32]; fe25_pack(d, a); return d[0] & 1;
}

static int fe25_neq(const fe25 a, const fe25 b) {
  uint8_t c[32], d[32];
  fe25_pack(c, a); fe25_pack(d, b);
  return gs_memcmp(c, d, 32) != 0;
}

/* d = -121665/121666 mod p, 2*d mod p, sqrt(-1) mod p, base point (Bx, By) */
static const fe25 ED_D  = {0x78a3,0x1359,0x4dca,0x75eb,0xd8ab,0x4141,0x0a4d,0x0070,0xe898,0x7779,0x4079,0x8cc7,0xfe73,0x2b6f,0x6cee,0x5203};
static const fe25 ED_D2 = {0xf159,0x26b2,0x9b94,0xebd6,0xb156,0x8283,0x149a,0x00e0,0xd130,0xeef3,0x80f2,0x198e,0xfce7,0x56df,0xd9dc,0x2406};
static const fe25 ED_I  = {0xa0b0,0x4a0e,0x1b27,0xc4ee,0xe478,0xad2f,0x1806,0x2f43,0xd7a7,0x3dfb,0x0099,0x2b4d,0xdf0b,0x4fc1,0x2480,0x2b83};
static const fe25 ED_BX = {0xd51a,0x8f25,0x2d60,0xc956,0xa7b2,0x9525,0xc760,0x692c,0xdc5c,0xfdd6,0xe231,0xc0a4,0x53fe,0xcd6e,0x36d3,0x2169};
static const fe25 ED_BY = {0x6658,0x6666,0x6666,0x6666,0x6666,0x6666,0x6666,0x6666,0x6666,0x6666,0x6666,0x6666,0x6666,0x6666,0x6666,0x6666};

static const uint64_t ED_L[32] = {
  0xed,0xd3,0xf5,0x5c,0x1a,0x63,0x12,0x58,0xd6,0x9c,0xf7,0xa2,0xde,0xf9,0xde,0x14,
  0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x00,0x10
};

static int ed25519_sc_is_lt_l(const uint8_t s[32]) {
  for (int i = 31; i >= 0; i--) {
    if (s[i] < (uint8_t)ED_L[i]) return 1;
    if (s[i] > (uint8_t)ED_L[i]) return 0;
  }
  return 0; /* s == L rejected */
}

static void ed25519_modL(uint8_t r[32], int64_t x[64]) {
  int64_t carry;
  for (int i = 63; i >= 32; i--) {
    carry = 0;
    for (int j = i - 32; j < i - 12; j++) {
      x[j] += carry - 16 * x[i] * (int64_t)ED_L[j - (i - 32)];
      carry = (x[j] + 128) >> 8;
      x[j] -= carry * 256;
    }
    x[i - 12] += carry;
    x[i] = 0;
  }
  carry = 0;
  for (int j = 0; j < 32; j++) {
    x[j] += carry - (x[31] >> 4) * (int64_t)ED_L[j];
    carry = x[j] >> 8;
    x[j] &= 255;
  }
  for (int j = 0; j < 32; j++) x[j] -= carry * (int64_t)ED_L[j];
  for (int i = 0; i < 32; i++) {
    x[i+1] += x[i] >> 8;
    r[i] = (uint8_t)(x[i] & 255);
  }
}

static void ed25519_reduce(uint8_t r[64]) {
  int64_t x[64];
  for (int i = 0; i < 64; i++) x[i] = (int64_t)r[i];
  for (int i = 0; i < 64; i++) r[i] = 0;
  ed25519_modL(r, x);
}

static void ed25519_pt_add(fe25 p[4], fe25 q[4]) {
  fe25 a, b, c, d, e, f, g, h, t;
  fe25_sub(a, p[1], p[0]); fe25_sub(t, q[1], q[0]); fe25_mul(a, a, t);
  fe25_add(b, p[0], p[1]); fe25_add(t, q[0], q[1]); fe25_mul(b, b, t);
  fe25_mul(c, p[3], q[3]); fe25_mul(c, c, ED_D2);
  fe25_mul(d, p[2], q[2]); fe25_add(d, d, d);
  fe25_sub(e, b, a); fe25_sub(f, d, c); fe25_add(g, d, c); fe25_add(h, b, a);
  fe25_mul(p[0], e, f); fe25_mul(p[1], h, g); fe25_mul(p[2], g, f); fe25_mul(p[3], e, h);
}

static void ed25519_pt_cswap(fe25 p[4], fe25 q[4], int b) {
  for (int i = 0; i < 4; i++) fe25_sel(p[i], q[i], b);
}

static void ed25519_pt_pack(uint8_t r[32], fe25 p[4]) {
  fe25 tx, ty, zi;
  fe25_inv(zi, p[2]);
  fe25_mul(tx, p[0], zi);
  fe25_mul(ty, p[1], zi);
  fe25_pack(r, ty);
  r[31] ^= (uint8_t)(fe25_par(tx) << 7);
}

static void ed25519_scalarmult(fe25 p[4], fe25 q[4], const uint8_t s[32]) {
  fe25_set0(p[0]); fe25_set1(p[1]); fe25_set1(p[2]); fe25_set0(p[3]);
  for (int i = 255; i >= 0; i--) {
    int b = (s[i/8] >> (i & 7)) & 1;
    ed25519_pt_cswap(p, q, b);
    ed25519_pt_add(q, p);
    ed25519_pt_add(p, p);
    ed25519_pt_cswap(p, q, b);
  }
}

static void ed25519_scalarbase(fe25 p[4], const uint8_t s[32]) {
  fe25 q[4];
  fe25_copy(q[0], ED_BX);
  fe25_copy(q[1], ED_BY);
  fe25_set1(q[2]);
  fe25_mul(q[3], ED_BX, ED_BY);
  ed25519_scalarmult(p, q, s);
}

static int ed25519_unpackneg(fe25 r[4], const uint8_t p[32]) {
  if (!fe25_is_canonical_y(p)) return -1;
  fe25 t, chk, num, den, den2, den4, den6;
  fe25_set1(r[2]);
  fe25_unpack(r[1], p);
  fe25_sq(num, r[1]);
  fe25_mul(den, num, ED_D);
  fe25_sub(num, num, r[2]);
  fe25_add(den, r[2], den);
  fe25_sq(den2, den);
  fe25_sq(den4, den2);
  fe25_mul(den6, den4, den2);
  fe25_mul(t, den6, num);
  fe25_mul(t, t, den);
  fe25_pow2523(t, t);
  fe25_mul(t, t, num);
  fe25_mul(t, t, den);
  fe25_mul(t, t, den);
  fe25_mul(r[0], t, den);
  fe25_sq(chk, r[0]);
  fe25_mul(chk, chk, den);
  if (fe25_neq(chk, num)) fe25_mul(r[0], r[0], ED_I);
  fe25_sq(chk, r[0]);
  fe25_mul(chk, chk, den);
  if (fe25_neq(chk, num)) return -1;
  if (fe25_par(r[0]) == (p[31] >> 7)) fe25_sub(r[0], (fe25){0}, r[0]);
  fe25_mul(r[3], r[0], r[1]);
  return 0;
}

static void ed25519_pubkey(const uint8_t seed[32], uint8_t pub[32]) {
  uint8_t d[64];
  sha512_once(seed, 32, d);
  d[0] &= 248; d[31] &= 127; d[31] |= 64;
  fe25 p[4];
  ed25519_scalarbase(p, d);
  ed25519_pt_pack(pub, p);
}

static int ed25519_sign(const uint8_t seed[32], const uint8_t pub[32],
                        const uint8_t *msg, size_t mlen, uint8_t sig[64]) {
  if (mlen > 4096) return 0;
  uint8_t d[64], buf[4192], r[64], h[64];
  sha512_once(seed, 32, d);
  d[0] &= 248; d[31] &= 127; d[31] |= 64;
  gs_memcpy(buf, d + 32, 32);
  if (mlen) gs_memcpy(buf + 32, msg, mlen);
  sha512_once(buf, 32 + mlen, r);
  ed25519_reduce(r);
  fe25 p[4];
  ed25519_scalarbase(p, r);
  ed25519_pt_pack(sig, p);

  gs_memcpy(buf, sig, 32);
  gs_memcpy(buf + 32, pub, 32);
  if (mlen) gs_memcpy(buf + 64, msg, mlen);
  sha512_once(buf, 64 + mlen, h);
  ed25519_reduce(h);

  int64_t x[64];
  for (int i = 0; i < 64; i++) x[i] = 0;
  for (int i = 0; i < 32; i++) x[i] = (int64_t)r[i];
  for (int i = 0; i < 32; i++)
    for (int j = 0; j < 32; j++)
      x[i+j] += (int64_t)h[i] * (int64_t)d[j];
  ed25519_modL(sig + 32, x);
  return 1;
}

static int ed25519_verify(const uint8_t pub[32], const uint8_t sig[64],
                          const uint8_t *msg, size_t mlen) {
  if (mlen > 8192) return 0;
  if (!ed25519_sc_is_lt_l(sig + 32)) return 0; /* canonical S < L */
  if (!fe25_is_canonical_y(sig)) return 0;      /* canonical R.y < p */
  fe25 p[4], q[4];
  if (ed25519_unpackneg(q, pub) != 0) return 0;
  static uint8_t hbuf[8256];
  gs_memcpy(hbuf, sig, 32);
  gs_memcpy(hbuf + 32, pub, 32);
  if (mlen) gs_memcpy(hbuf + 64, msg, mlen);
  uint8_t h[64];
  sha512_once(hbuf, 64 + mlen, h);
  ed25519_reduce(h);
  ed25519_scalarmult(p, q, h);
  ed25519_scalarbase(q, sig + 32);
  ed25519_pt_add(p, q);
  uint8_t t[32];
  ed25519_pt_pack(t, p);
  return gs_memcmp(t, sig, 32) == 0 ? 1 : 0;
}

/* ---------- ECDSA P-256 (secp256r1, FIPS 186-4) ---------- */
typedef struct { uint64_t d[4]; } u256;

static const u256 P256_P = {{ 0xffffffffffffffffULL, 0x00000000ffffffffULL, 0x0000000000000000ULL, 0xffffffff00000001ULL }};
static const u256 P256_N = {{ 0xf3b9cac2fc632551ULL, 0xbce6faada7179e84ULL, 0xffffffffffffffffULL, 0xffffffff00000000ULL }};
static const u256 P256_B = {{ 0x3bce3c3e27d2604bULL, 0x651d06b0cc53b0f6ULL, 0xb3ebbd55769886bcULL, 0x5ac635d8aa3a93e7ULL }};
static const u256 P256_GX = {{ 0xf4a13945d898c296ULL, 0x77037d812deb33a0ULL, 0xf8bce6e563a440f2ULL, 0x6b17d1f2e12c4247ULL }};
static const u256 P256_GY = {{ 0xcbb6406837bf51f5ULL, 0x2bce33576b315eceULL, 0x8ee7eb4a7c0f9e16ULL, 0x4fe342e2fe1a7f9bULL }};

static void u256_from_be(u256 *r, const uint8_t b[32]) {
  for (int i = 0; i < 4; i++) {
    int o = (3 - i) * 8;
    r->d[i] = ((uint64_t)b[o]<<56)|((uint64_t)b[o+1]<<48)|((uint64_t)b[o+2]<<40)|((uint64_t)b[o+3]<<32)|
              ((uint64_t)b[o+4]<<24)|((uint64_t)b[o+5]<<16)|((uint64_t)b[o+6]<<8)|(uint64_t)b[o+7];
  }
}

static int u256_is_zero(const u256 *a) {
  return (a->d[0]|a->d[1]|a->d[2]|a->d[3]) == 0;
}

static int u256_cmp(const u256 *a, const u256 *b) {
  for (int i = 3; i >= 0; i--) {
    if (a->d[i] < b->d[i]) return -1;
    if (a->d[i] > b->d[i]) return 1;
  }
  return 0;
}

static uint64_t u256_add_raw(u256 *r, const u256 *a, const u256 *b) {
  __uint128_t c = 0;
  for (int i = 0; i < 4; i++) {
    __uint128_t t = (__uint128_t)a->d[i] + b->d[i] + c;
    r->d[i] = (uint64_t)t;
    c = t >> 64;
  }
  return (uint64_t)c;
}

static uint64_t u256_sub_raw(u256 *r, const u256 *a, const u256 *b) {
  __uint128_t br = 0;
  for (int i = 0; i < 4; i++) {
    __uint128_t t = (__uint128_t)a->d[i] - b->d[i] - br;
    r->d[i] = (uint64_t)t;
    br = (t >> 127) & 1;
  }
  return (uint64_t)br;
}

static void u256_mod_add(u256 *r, const u256 *a, const u256 *b, const u256 *m) {
  u256 t;
  uint64_t c = u256_add_raw(&t, a, b);
  if (c || u256_cmp(&t, m) >= 0) u256_sub_raw(&t, &t, m);
  *r = t;
}

static void u256_mod_sub(u256 *r, const u256 *a, const u256 *b, const u256 *m) {
  u256 t;
  if (u256_sub_raw(&t, a, b)) u256_add_raw(&t, &t, m);
  *r = t;
}

static void u256_mod_mul(u256 *r, const u256 *a, const u256 *b, const u256 *m) {
  /* Double-and-add mod m? Too slow? Use 512-bit product + bit-shift reduction (256 iters, tiny & exact). */
  uint64_t p[8] = {0};
  for (int i = 0; i < 4; i++) {
    __uint128_t c = 0;
    for (int j = 0; j < 4; j++) {
      __uint128_t t = (__uint128_t)a->d[i] * b->d[j] + p[i+j] + c;
      p[i+j] = (uint64_t)t;
      c = t >> 64;
    }
    p[i+4] = (uint64_t)c;
  }
  u256 acc = {{0,0,0,0}};
  for (int bit = 511; bit >= 0; bit--) {
    uint64_t c = u256_add_raw(&acc, &acc, &acc);
    uint64_t bval = (p[bit/64] >> (bit & 63)) & 1;
    if (bval) c += u256_add_raw(&acc, &acc, &(u256){{1,0,0,0}});
    if (c || u256_cmp(&acc, m) >= 0) u256_sub_raw(&acc, &acc, m);
  }
  *r = acc;
}

static void u256_mod_sq(u256 *r, const u256 *a, const u256 *m) { u256_mod_mul(r, a, a, m); }

static void u256_mod_pow(u256 *r, const u256 *a, const u256 *e, const u256 *m) {
  u256 res = {{1,0,0,0}}, base = *a;
  for (int bit = 0; bit < 256; bit++) {
    if ((e->d[bit/64] >> (bit & 63)) & 1) u256_mod_mul(&res, &res, &base, m);
    u256_mod_sq(&base, &base, m);
  }
  *r = res;
}

static void u256_mod_inv(u256 *r, const u256 *a, const u256 *m) {
  /* m - 2 (both P256_P and P256_N are prime) */
  u256 e = *m;
  u256_sub_raw(&e, &e, &(u256){{2,0,0,0}});
  u256_mod_pow(r, a, &e, m);
}

typedef struct { u256 x, y, z; } p256_jac;

static int p256_on_curve(const u256 *x, const u256 *y) {
  if (u256_cmp(x, &P256_P) >= 0 || u256_cmp(y, &P256_P) >= 0) return 0;
  u256 lhs, rhs, t;
  u256_mod_sq(&lhs, y, &P256_P);
  u256_mod_sq(&rhs, x, &P256_P);
  u256_mod_mul(&rhs, &rhs, x, &P256_P);
  u256_mod_add(&t, x, x, &P256_P);
  u256_mod_add(&t, &t, x, &P256_P);
  u256_mod_sub(&rhs, &rhs, &t, &P256_P);
  u256_mod_add(&rhs, &rhs, &P256_B, &P256_P);
  return u256_cmp(&lhs, &rhs) == 0;
}

static void p256_jac_double(p256_jac *r, const p256_jac *p) {
  if (u256_is_zero(&p->z) || u256_is_zero(&p->y)) {
    gs_memset(r, 0, sizeof(*r)); return;
  }
  u256 delta, gamma, beta, alpha, t1, t2, x3, y3, z3;
  u256_mod_sq(&delta, &p->z, &P256_P);
  u256_mod_sq(&gamma, &p->y, &P256_P);
  u256_mod_mul(&beta, &p->x, &gamma, &P256_P);
  u256_mod_sub(&t1, &p->x, &delta, &P256_P);
  u256_mod_add(&t2, &p->x, &delta, &P256_P);
  u256_mod_mul(&alpha, &t1, &t2, &P256_P);
  u256_mod_add(&t1, &alpha, &alpha, &P256_P);
  u256_mod_add(&alpha, &t1, &alpha, &P256_P); /* 3*(x-z^2)*(x+z^2) */

  u256_mod_sq(&x3, &alpha, &P256_P);
  u256_mod_add(&t1, &beta, &beta, &P256_P);
  u256_mod_add(&t1, &t1, &t1, &P256_P); /* 4*beta */
  u256_mod_add(&t2, &t1, &t1, &P256_P); /* 8*beta */
  u256_mod_sub(&x3, &x3, &t2, &P256_P);

  u256_mod_add(&z3, &p->y, &p->z, &P256_P);
  u256_mod_sq(&z3, &z3, &P256_P);
  u256_mod_sub(&z3, &z3, &gamma, &P256_P);
  u256_mod_sub(&z3, &z3, &delta, &P256_P);

  u256_mod_sub(&y3, &t1, &x3, &P256_P);
  u256_mod_mul(&y3, &alpha, &y3, &P256_P);
  u256_mod_sq(&t2, &gamma, &P256_P);
  u256_mod_add(&t2, &t2, &t2, &P256_P);
  u256_mod_add(&t2, &t2, &t2, &P256_P);
  u256_mod_add(&t2, &t2, &t2, &P256_P); /* 8*gamma^2 */
  u256_mod_sub(&y3, &y3, &t2, &P256_P);

  r->x = x3; r->y = y3; r->z = z3;
}

static void p256_jac_add(p256_jac *r, const p256_jac *p, const p256_jac *q) {
  if (u256_is_zero(&p->z)) { *r = *q; return; }
  if (u256_is_zero(&q->z)) { *r = *p; return; }
  u256 z1z1, z2z2, u1, u2, s1, s2, h, i, j, rr, v, t;
  u256_mod_sq(&z1z1, &p->z, &P256_P);
  u256_mod_sq(&z2z2, &q->z, &P256_P);
  u256_mod_mul(&u1, &p->x, &z2z2, &P256_P);
  u256_mod_mul(&u2, &q->x, &z1z1, &P256_P);
  u256_mod_mul(&t, &q->z, &z2z2, &P256_P);
  u256_mod_mul(&s1, &p->y, &t, &P256_P);
  u256_mod_mul(&t, &p->z, &z1z1, &P256_P);
  u256_mod_mul(&s2, &q->y, &t, &P256_P);
  if (u256_cmp(&u1, &u2) == 0) {
    if (u256_cmp(&s1, &s2) == 0) { p256_jac_double(r, p); return; }
    gs_memset(r, 0, sizeof(*r)); return;
  }
  u256_mod_sub(&h, &u2, &u1, &P256_P);
  u256_mod_add(&i, &h, &h, &P256_P);
  u256_mod_sq(&i, &i, &P256_P);
  u256_mod_mul(&j, &h, &i, &P256_P);
  u256_mod_sub(&rr, &s2, &s1, &P256_P);
  u256_mod_add(&rr, &rr, &rr, &P256_P);
  u256_mod_mul(&v, &u1, &i, &P256_P);

  u256_mod_sq(&r->x, &rr, &P256_P);
  u256_mod_sub(&r->x, &r->x, &j, &P256_P);
  u256_mod_add(&t, &v, &v, &P256_P);
  u256_mod_sub(&r->x, &r->x, &t, &P256_P);

  u256_mod_sub(&t, &v, &r->x, &P256_P);
  u256_mod_mul(&r->y, &rr, &t, &P256_P);
  u256_mod_mul(&t, &s1, &j, &P256_P);
  u256_mod_add(&t, &t, &t, &P256_P);
  u256_mod_sub(&r->y, &r->y, &t, &P256_P);

  u256_mod_add(&r->z, &p->z, &q->z, &P256_P);
  u256_mod_sq(&r->z, &r->z, &P256_P);
  u256_mod_sub(&r->z, &r->z, &z1z1, &P256_P);
  u256_mod_sub(&r->z, &r->z, &z2z2, &P256_P);
  u256_mod_mul(&r->z, &r->z, &h, &P256_P);
}

static void p256_jac_mul(p256_jac *r, const p256_jac *p, const u256 *k) {
  p256_jac res; gs_memset(&res, 0, sizeof(res));
  for (int bit = 255; bit >= 0; bit--) {
    p256_jac_double(&res, &res);
    if ((k->d[bit/64] >> (bit & 63)) & 1) p256_jac_add(&res, &res, p);
  }
  *r = res;
}

static int p256_ecdsa_verify_hash(const uint8_t pub_xy[64], const uint8_t *hash, size_t hlen,
                                  const uint8_t *r_be, size_t rlen,
                                  const uint8_t *s_be, size_t slen) {
  if (rlen == 0 || rlen > 32 || slen == 0 || slen > 32 || hlen < 32) return 0;
  uint8_t rb[32], sb[32];
  gs_memset(rb, 0, 32); gs_memset(sb, 0, 32);
  gs_memcpy(rb + (32 - rlen), r_be, rlen);
  gs_memcpy(sb + (32 - slen), s_be, slen);
  u256 r, s, z, qx, qy;
  u256_from_be(&r, rb);
  u256_from_be(&s, sb);
  u256_from_be(&z, hash); /* leftmost 256 bits per FIPS 186-4 */
  if (u256_cmp(&z, &P256_N) >= 0) u256_sub_raw(&z, &z, &P256_N);
  if (u256_is_zero(&r) || u256_cmp(&r, &P256_N) >= 0) return 0;
  if (u256_is_zero(&s) || u256_cmp(&s, &P256_N) >= 0) return 0;
  u256_from_be(&qx, pub_xy);
  u256_from_be(&qy, pub_xy + 32);
  if (!p256_on_curve(&qx, &qy)) return 0;

  u256 w, u1, u2;
  u256_mod_inv(&w, &s, &P256_N);
  u256_mod_mul(&u1, &z, &w, &P256_N);
  u256_mod_mul(&u2, &r, &w, &P256_N);

  p256_jac g = { P256_GX, P256_GY, {{1,0,0,0}} };
  p256_jac q = { qx, qy, {{1,0,0,0}} };
  p256_jac p1, p2, pt;
  p256_jac_mul(&p1, &g, &u1);
  p256_jac_mul(&p2, &q, &u2);
  p256_jac_add(&pt, &p1, &p2);
  if (u256_is_zero(&pt.z)) return 0;

  u256 zi, zi2, x;
  u256_mod_inv(&zi, &pt.z, &P256_P);
  u256_mod_sq(&zi2, &zi, &P256_P);
  u256_mod_mul(&x, &pt.x, &zi2, &P256_P);
  if (u256_cmp(&x, &P256_N) >= 0) u256_sub_raw(&x, &x, &P256_N);
  return u256_cmp(&x, &r) == 0;
}

/* ---------- ECDSA P-384 (secp384r1, FIPS 186-4) ---------- */
typedef struct { uint64_t d[6]; } u384;

static const u384 P384_P = {{
  0x00000000ffffffffULL, 0xffffffff00000000ULL, 0xfffffffffffffffeULL,
  0xffffffffffffffffULL, 0xffffffffffffffffULL, 0xffffffffffffffffULL
}};
static const u384 P384_N = {{
  0xecec196accc52973ULL, 0x581a0db248b0a77aULL, 0xc7634d81f4372ddfULL,
  0xffffffffffffffffULL, 0xffffffffffffffffULL, 0xffffffffffffffffULL
}};
static const u384 P384_B = {{
  0x2a85c8edd3ec2aefULL, 0xc656398d8a2ed19dULL, 0x0314088f5013875aULL,
  0x181d9c6efe814112ULL, 0x988e056be3f82d19ULL, 0xb3312fa7e23ee7e4ULL
}};
static const u384 P384_GX = {{
  0x3a545e3872760ab7ULL, 0x5502f25dbf55296cULL, 0x59f741e082542a38ULL,
  0x6e1d3b628ba79b98ULL, 0x8eb1c71ef320ad74ULL, 0xaa87ca22be8b0537ULL
}};
static const u384 P384_GY = {{
  0x7a431d7c90ea0e5fULL, 0x0a60b1ce1d7e819dULL, 0xe9da3113b5f0b8c0ULL,
  0xf8f41dbd289a147cULL, 0x5d9e98bf9292dc29ULL, 0x3617de4a96262c6fULL
}};

static void u384_from_be(u384 *r, const uint8_t b[48]) {
  for (int i = 0; i < 6; i++) {
    uint64_t w = 0;
    for (int j = 0; j < 8; j++) w = (w << 8) | b[(5 - i) * 8 + j];
    r->d[i] = w;
  }
}

static int u384_is_zero(const u384 *a) {
  return (a->d[0] | a->d[1] | a->d[2] | a->d[3] | a->d[4] | a->d[5]) == 0;
}

static int u384_cmp(const u384 *a, const u384 *b) {
  for (int i = 5; i >= 0; i--) {
    if (a->d[i] < b->d[i]) return -1;
    if (a->d[i] > b->d[i]) return 1;
  }
  return 0;
}

static uint64_t u384_add_raw(u384 *r, const u384 *a, const u384 *b) {
  __uint128_t c = 0;
  for (int i = 0; i < 6; i++) {
    __uint128_t s = (__uint128_t)a->d[i] + b->d[i] + c;
    r->d[i] = (uint64_t)s;
    c = s >> 64;
  }
  return (uint64_t)c;
}

static uint64_t u384_sub_raw(u384 *r, const u384 *a, const u384 *b) {
  __uint128_t br = 0;
  for (int i = 0; i < 6; i++) {
    __uint128_t d = (__uint128_t)a->d[i] - b->d[i] - br;
    r->d[i] = (uint64_t)d;
    br = (d >> 64) & 1;
  }
  return (uint64_t)br;
}

static void u384_mod_add(u384 *r, const u384 *a, const u384 *b, const u384 *m) {
  u384 t;
  uint64_t c = u384_add_raw(&t, a, b);
  if (c || u384_cmp(&t, m) >= 0) u384_sub_raw(&t, &t, m);
  *r = t;
}

static void u384_mod_sub(u384 *r, const u384 *a, const u384 *b, const u384 *m) {
  u384 t;
  if (u384_sub_raw(&t, a, b)) u384_add_raw(&t, &t, m);
  *r = t;
}

static void u384_mod_mul(u384 *r, const u384 *a, const u384 *b, const u384 *m) {
  uint64_t p[12] = {0};
  for (int i = 0; i < 6; i++) {
    __uint128_t c = 0;
    for (int j = 0; j < 6; j++) {
      __uint128_t t = (__uint128_t)a->d[i] * b->d[j] + p[i+j] + c;
      p[i+j] = (uint64_t)t;
      c = t >> 64;
    }
    p[i+6] = (uint64_t)c;
  }
  u384 acc = {{0,0,0,0,0,0}};
  for (int bit = 767; bit >= 0; bit--) {
    uint64_t c = u384_add_raw(&acc, &acc, &acc);
    uint64_t bval = (p[bit/64] >> (bit & 63)) & 1;
    if (bval) c += u384_add_raw(&acc, &acc, &(u384){{1,0,0,0,0,0}});
    if (c || u384_cmp(&acc, m) >= 0) u384_sub_raw(&acc, &acc, m);
  }
  *r = acc;
}

static void u384_mod_sq(u384 *r, const u384 *a, const u384 *m) { u384_mod_mul(r, a, a, m); }

static void u384_mod_pow(u384 *r, const u384 *a, const u384 *e, const u384 *m) {
  u384 res = {{1,0,0,0,0,0}}, base = *a;
  for (int bit = 0; bit < 384; bit++) {
    if ((e->d[bit/64] >> (bit & 63)) & 1) u384_mod_mul(&res, &res, &base, m);
    u384_mod_sq(&base, &base, m);
  }
  *r = res;
}

static void u384_mod_inv(u384 *r, const u384 *a, const u384 *m) {
  u384 e = *m;
  u384_sub_raw(&e, &e, &(u384){{2,0,0,0,0,0}});
  u384_mod_pow(r, a, &e, m);
}

typedef struct { u384 x, y, z; } p384_jac;

static int p384_on_curve(const u384 *x, const u384 *y) {
  if (u384_cmp(x, &P384_P) >= 0 || u384_cmp(y, &P384_P) >= 0) return 0;
  u384 lhs, rhs, t;
  u384_mod_sq(&lhs, y, &P384_P);
  u384_mod_sq(&rhs, x, &P384_P);
  u384_mod_mul(&rhs, &rhs, x, &P384_P);
  u384_mod_add(&t, x, x, &P384_P);
  u384_mod_add(&t, &t, x, &P384_P);
  u384_mod_sub(&rhs, &rhs, &t, &P384_P);
  u384_mod_add(&rhs, &rhs, &P384_B, &P384_P);
  return u384_cmp(&lhs, &rhs) == 0;
}

static void p384_jac_double(p384_jac *r, const p384_jac *p) {
  if (u384_is_zero(&p->z) || u384_is_zero(&p->y)) {
    gs_memset(r, 0, sizeof(*r)); return;
  }
  u384 delta, gamma, beta, alpha, t1, t2, x3, y3, z3;
  u384_mod_sq(&delta, &p->z, &P384_P);
  u384_mod_sq(&gamma, &p->y, &P384_P);
  u384_mod_mul(&beta, &p->x, &gamma, &P384_P);
  u384_mod_sub(&t1, &p->x, &delta, &P384_P);
  u384_mod_add(&t2, &p->x, &delta, &P384_P);
  u384_mod_mul(&alpha, &t1, &t2, &P384_P);
  u384_mod_add(&t1, &alpha, &alpha, &P384_P);
  u384_mod_add(&alpha, &t1, &alpha, &P384_P); /* 3*(x-z^2)*(x+z^2) */

  u384_mod_sq(&x3, &alpha, &P384_P);
  u384_mod_add(&t1, &beta, &beta, &P384_P);
  u384_mod_add(&t1, &t1, &t1, &P384_P); /* 4*beta */
  u384_mod_add(&t2, &t1, &t1, &P384_P); /* 8*beta */
  u384_mod_sub(&x3, &x3, &t2, &P384_P);

  u384_mod_add(&z3, &p->y, &p->z, &P384_P);
  u384_mod_sq(&z3, &z3, &P384_P);
  u384_mod_sub(&z3, &z3, &gamma, &P384_P);
  u384_mod_sub(&z3, &z3, &delta, &P384_P);

  u384_mod_sub(&y3, &t1, &x3, &P384_P);
  u384_mod_mul(&y3, &alpha, &y3, &P384_P);
  u384_mod_sq(&t2, &gamma, &P384_P);
  u384_mod_add(&t2, &t2, &t2, &P384_P);
  u384_mod_add(&t2, &t2, &t2, &P384_P);
  u384_mod_add(&t2, &t2, &t2, &P384_P); /* 8*gamma^2 */
  u384_mod_sub(&y3, &y3, &t2, &P384_P);

  r->x = x3; r->y = y3; r->z = z3;
}

static void p384_jac_add(p384_jac *r, const p384_jac *p, const p384_jac *q) {
  if (u384_is_zero(&p->z)) { *r = *q; return; }
  if (u384_is_zero(&q->z)) { *r = *p; return; }
  u384 z1z1, z2z2, u1, u2, s1, s2, h, i, j, rr, v, t;
  u384_mod_sq(&z1z1, &p->z, &P384_P);
  u384_mod_sq(&z2z2, &q->z, &P384_P);
  u384_mod_mul(&u1, &p->x, &z2z2, &P384_P);
  u384_mod_mul(&u2, &q->x, &z1z1, &P384_P);
  u384_mod_mul(&t, &q->z, &z2z2, &P384_P);
  u384_mod_mul(&s1, &p->y, &t, &P384_P);
  u384_mod_mul(&t, &p->z, &z1z1, &P384_P);
  u384_mod_mul(&s2, &q->y, &t, &P384_P);
  if (u384_cmp(&u1, &u2) == 0) {
    if (u384_cmp(&s1, &s2) == 0) { p384_jac_double(r, p); return; }
    gs_memset(r, 0, sizeof(*r)); return;
  }
  u384_mod_sub(&h, &u2, &u1, &P384_P);
  u384_mod_add(&i, &h, &h, &P384_P);
  u384_mod_sq(&i, &i, &P384_P);
  u384_mod_mul(&j, &h, &i, &P384_P);
  u384_mod_sub(&rr, &s2, &s1, &P384_P);
  u384_mod_add(&rr, &rr, &rr, &P384_P);
  u384_mod_mul(&v, &u1, &i, &P384_P);

  u384_mod_sq(&r->x, &rr, &P384_P);
  u384_mod_sub(&r->x, &r->x, &j, &P384_P);
  u384_mod_add(&t, &v, &v, &P384_P);
  u384_mod_sub(&r->x, &r->x, &t, &P384_P);

  u384_mod_sub(&t, &v, &r->x, &P384_P);
  u384_mod_mul(&r->y, &rr, &t, &P384_P);
  u384_mod_mul(&t, &s1, &j, &P384_P);
  u384_mod_add(&t, &t, &t, &P384_P);
  u384_mod_sub(&r->y, &r->y, &t, &P384_P);

  u384_mod_add(&r->z, &p->z, &q->z, &P384_P);
  u384_mod_sq(&r->z, &r->z, &P384_P);
  u384_mod_sub(&r->z, &r->z, &z1z1, &P384_P);
  u384_mod_sub(&r->z, &r->z, &z2z2, &P384_P);
  u384_mod_mul(&r->z, &r->z, &h, &P384_P);
}

static void p384_jac_mul(p384_jac *r, const p384_jac *p, const u384 *k) {
  p384_jac res; gs_memset(&res, 0, sizeof(res));
  for (int bit = 383; bit >= 0; bit--) {
    p384_jac_double(&res, &res);
    if ((k->d[bit/64] >> (bit & 63)) & 1) p384_jac_add(&res, &res, p);
  }
  *r = res;
}

static int p384_ecdsa_verify_hash(const uint8_t pub_xy[96], const uint8_t *hash, size_t hlen,
                                  const uint8_t *r_be, size_t rlen,
                                  const uint8_t *s_be, size_t slen) {
  if (rlen == 0 || rlen > 48 || slen == 0 || slen > 48 || hlen < 32) return 0;
  uint8_t rb[48], sb[48], zb[48];
  gs_memset(rb, 0, 48); gs_memset(sb, 0, 48); gs_memset(zb, 0, 48);
  gs_memcpy(rb + (48 - rlen), r_be, rlen);
  gs_memcpy(sb + (48 - slen), s_be, slen);
  /* Per FIPS 186-4: leftmost 384 bits if hlen >= 48; else left-pad hash with zeros */
  if (hlen >= 48) {
    gs_memcpy(zb, hash, 48);
  } else {
    gs_memcpy(zb + (48 - hlen), hash, hlen);
  }
  u384 r, s, z, qx, qy;
  u384_from_be(&r, rb);
  u384_from_be(&s, sb);
  u384_from_be(&z, zb);
  if (u384_cmp(&z, &P384_N) >= 0) u384_sub_raw(&z, &z, &P384_N);
  if (u384_is_zero(&r) || u384_cmp(&r, &P384_N) >= 0) return 0;
  if (u384_is_zero(&s) || u384_cmp(&s, &P384_N) >= 0) return 0;
  u384_from_be(&qx, pub_xy);
  u384_from_be(&qy, pub_xy + 48);
  if (!p384_on_curve(&qx, &qy)) return 0;

  u384 w, u1, u2;
  u384_mod_inv(&w, &s, &P384_N);
  u384_mod_mul(&u1, &z, &w, &P384_N);
  u384_mod_mul(&u2, &r, &w, &P384_N);

  p384_jac g = { P384_GX, P384_GY, {{1,0,0,0,0,0}} };
  p384_jac q = { qx, qy, {{1,0,0,0,0,0}} };
  p384_jac p1, p2, pt;
  p384_jac_mul(&p1, &g, &u1);
  p384_jac_mul(&p2, &q, &u2);
  p384_jac_add(&pt, &p1, &p2);
  if (u384_is_zero(&pt.z)) return 0;

  u384 zi, zi2, x;
  u384_mod_inv(&zi, &pt.z, &P384_P);
  u384_mod_sq(&zi2, &zi, &P384_P);
  u384_mod_mul(&x, &pt.x, &zi2, &P384_P);
  if (u384_cmp(&x, &P384_N) >= 0) u384_sub_raw(&x, &x, &P384_N);
  return u384_cmp(&x, &r) == 0;
}

/* ---------- RSA BigUint (up to 4096-bit) + PSS & PKCS#1 v1.5 ---------- */
#define RSA_MAX_BYTES 512
#define RSA_MAX_WORDS 64

typedef struct {
  uint64_t d[RSA_MAX_WORDS];
  size_t nw;
} bn_t;

static void bn_zero(bn_t *a, size_t nw) {
  a->nw = nw;
  for (size_t i = 0; i < RSA_MAX_WORDS; i++) a->d[i] = 0;
}

static void bn_from_be(bn_t *a, const uint8_t *b, size_t len) {
  bn_zero(a, (len + 7) / 8);
  if (a->nw > RSA_MAX_WORDS) a->nw = RSA_MAX_WORDS;
  for (size_t i = 0; i < len && i < RSA_MAX_BYTES; i++) {
    size_t pos = len - 1 - i;
    a->d[i / 8] |= ((uint64_t)b[pos]) << ((i & 7) * 8);
  }
}

static void bn_to_be(const bn_t *a, uint8_t *b, size_t len) {
  for (size_t i = 0; i < len; i++) {
    size_t idx = len - 1 - i;
    if (i / 8 < RSA_MAX_WORDS) b[idx] = (uint8_t)(a->d[i / 8] >> ((i & 7) * 8));
    else b[idx] = 0;
  }
}

static int bn_cmp(const bn_t *a, const bn_t *b, size_t nw) {
  for (size_t i = nw; i > 0; i--) {
    if (a->d[i-1] < b->d[i-1]) return -1;
    if (a->d[i-1] > b->d[i-1]) return 1;
  }
  return 0;
}

static uint64_t bn_sub(bn_t *r, const bn_t *a, const bn_t *b, size_t nw) {
  __uint128_t br = 0;
  for (size_t i = 0; i < nw; i++) {
    __uint128_t t = (__uint128_t)a->d[i] - b->d[i] - br;
    r->d[i] = (uint64_t)t;
    br = (t >> 127) & 1;
  }
  return (uint64_t)br;
}

static uint64_t bn_add(bn_t *r, const bn_t *a, const bn_t *b, size_t nw) {
  __uint128_t c = 0;
  for (size_t i = 0; i < nw; i++) {
    __uint128_t t = (__uint128_t)a->d[i] + b->d[i] + c;
    r->d[i] = (uint64_t)t;
    c = t >> 64;
  }
  return (uint64_t)c;
}

static uint64_t bn_mont_n0(uint64_t n0) {
  /* -n0^{-1} mod 2^64 via Newton iteration */
  uint64_t x = n0;
  for (int i = 0; i < 6; i++) x *= 2 - n0 * x;
  return (uint64_t)(0ULL - x);
}

static void bn_mont_mul(bn_t *res, const bn_t *a, const bn_t *b, const bn_t *n, size_t nw, uint64_t n0inv) {
  /* CIOS Montgomery multiplication: res = a * b * R^{-1} mod n */
  uint64_t t[RSA_MAX_WORDS + 2];
  for (size_t i = 0; i <= nw + 1; i++) t[i] = 0;
  for (size_t i = 0; i < nw; i++) {
    __uint128_t c = 0;
    for (size_t j = 0; j < nw; j++) {
      __uint128_t p = (__uint128_t)t[j] + (__uint128_t)a->d[j] * b->d[i] + c;
      t[j] = (uint64_t)p;
      c = p >> 64;
    }
    __uint128_t s = (__uint128_t)t[nw] + c;
    t[nw] = (uint64_t)s;
    t[nw + 1] = (uint64_t)(s >> 64);

    uint64_t m = t[0] * n0inv;
    __uint128_t p0 = (__uint128_t)t[0] + (__uint128_t)m * n->d[0];
    c = p0 >> 64;
    for (size_t j = 1; j < nw; j++) {
      __uint128_t p = (__uint128_t)t[j] + (__uint128_t)m * n->d[j] + c;
      t[j - 1] = (uint64_t)p;
      c = p >> 64;
    }
    s = (__uint128_t)t[nw] + c;
    t[nw - 1] = (uint64_t)s;
    t[nw] = t[nw + 1] + (uint64_t)(s >> 64);
  }
  bn_zero(res, nw);
  for (size_t i = 0; i < nw; i++) res->d[i] = t[i];
  if (t[nw] || bn_cmp(res, n, nw) >= 0) bn_sub(res, res, n, nw);
}

static int rsa_modexp(const uint8_t *sig, size_t slen,
                      const uint8_t *n_be, size_t nlen,
                      const uint8_t *e_be, size_t elen,
                      uint8_t *out) {
  while (nlen > 0 && n_be[0] == 0) { n_be++; nlen--; }
  while (elen > 0 && e_be[0] == 0) { e_be++; elen--; }
  if (nlen < 64 || nlen > RSA_MAX_BYTES || elen == 0 || elen > RSA_MAX_BYTES) return 0;
  if ((n_be[nlen - 1] & 1) == 0) return 0; /* modulus must be odd */
  if (slen != nlen) return 0;

  size_t nw = (nlen + 7) / 8;
  bn_t n, s, rr, acc, base, one, tmp;
  bn_from_be(&n, n_be, nlen);
  bn_from_be(&s, sig, slen);
  if (bn_cmp(&s, &n, nw) >= 0) return 0; /* s >= n rejected */

  /* Compute R^2 mod n via repeated doubling (2 * nw * 64 doublings) */
  bn_zero(&rr, nw);
  rr.d[0] = 1;
  size_t rbits = nw * 64 * 2;
  for (size_t i = 0; i < rbits; i++) {
    uint64_t c = bn_add(&rr, &rr, &rr, nw);
    if (c || bn_cmp(&rr, &n, nw) >= 0) bn_sub(&rr, &rr, &n, nw);
  }
  uint64_t n0inv = bn_mont_n0(n.d[0]);
  bn_zero(&one, nw); one.d[0] = 1;
  bn_mont_mul(&acc, &one, &rr, &n, nw, n0inv);
  bn_mont_mul(&base, &s, &rr, &n, nw, n0inv);

  /* Left-to-right binary exponentiation */
  int started = 0;
  for (size_t bi = 0; bi < elen; bi++) {
    for (int bit = 7; bit >= 0; bit--) {
      if (started) {
        bn_mont_mul(&tmp, &acc, &acc, &n, nw, n0inv);
        acc = tmp;
      }
      if ((e_be[bi] >> bit) & 1) {
        if (!started) { acc = base; started = 1; }
        else { bn_mont_mul(&tmp, &acc, &base, &n, nw, n0inv); acc = tmp; }
      }
    }
  }
  if (!started) return 0;
  bn_mont_mul(&tmp, &acc, &one, &n, nw, n0inv);
  bn_to_be(&tmp, out, nlen);
  return 1;
}

static int mgf1(int hash_alg, const uint8_t *seed, size_t seed_len, uint8_t *mask, size_t mask_len) {
  size_t hlen = gs_hash_len(hash_alg);
  if (hlen == 0 || seed_len + 4 > 128) return 0;
  uint8_t buf[128], digest[64];
  gs_memcpy(buf, seed, seed_len);
  size_t pos = 0;
  uint32_t ctr = 0;
  while (pos < mask_len) {
    buf[seed_len + 0] = (uint8_t)(ctr >> 24);
    buf[seed_len + 1] = (uint8_t)(ctr >> 16);
    buf[seed_len + 2] = (uint8_t)(ctr >> 8);
    buf[seed_len + 3] = (uint8_t)(ctr);
    if (!gs_hash_once(hash_alg, buf, seed_len + 4, digest)) return 0;
    size_t take = mask_len - pos;
    if (take > hlen) take = hlen;
    gs_memcpy(mask + pos, digest, take);
    pos += take;
    ctr++;
  }
  return 1;
}

static int rsa_pss_verify_hash(const uint8_t *n_be, size_t nlen,
                               const uint8_t *e_be, size_t elen,
                               const uint8_t *sig, size_t slen,
                               const uint8_t *mhash, int hash_alg,
                               int expected_salt_len) {
  while (nlen > 0 && n_be[0] == 0) { n_be++; nlen--; }
  if (nlen < 64 || nlen > RSA_MAX_BYTES) return 0;
  size_t hlen = gs_hash_len(hash_alg);
  if (hlen == 0 || slen != nlen) return 0;

  /* Calculate exact emBits = modBits - 1 */
  uint8_t top = n_be[0];
  int top_bits = 0;
  while (top) { top_bits++; top >>= 1; }
  size_t mod_bits = (nlen - 1) * 8 + (size_t)top_bits;
  size_t em_bits = mod_bits - 1;
  size_t em_len = (em_bits + 7) / 8;
  if (em_len < hlen + 2) return 0;

  uint8_t em_full[RSA_MAX_BYTES];
  if (!rsa_modexp(sig, slen, n_be, nlen, e_be, elen, em_full)) return 0;
  uint8_t *em = em_full + (nlen - em_len);
  if (nlen > em_len && em_full[0] != 0) return 0;
  if (em[em_len - 1] != 0xbc) return 0;

  size_t db_len = em_len - hlen - 1;
  uint8_t db[RSA_MAX_BYTES], db_mask[RSA_MAX_BYTES];
  const uint8_t *h = em + db_len;

  int lead_zero_bits = (int)(8 * em_len - em_bits);
  if (lead_zero_bits > 0) {
    uint8_t lmask = (uint8_t)(0xffu << (8 - lead_zero_bits));
    if (em[0] & lmask) return 0;
  }

  if (!mgf1(hash_alg, h, hlen, db_mask, db_len)) return 0;
  for (size_t i = 0; i < db_len; i++) db[i] = em[i] ^ db_mask[i];
  if (lead_zero_bits > 0) db[0] &= (uint8_t)(0xffu >> lead_zero_bits);

  /* Scan 0x00 ... 0x01 separator to recover salt */
  size_t sep = 0;
  while (sep < db_len && db[sep] == 0x00) sep++;
  if (sep >= db_len || db[sep] != 0x01) return 0;
  size_t salt_off = sep + 1;
  size_t salt_len = db_len - salt_off;
  if (expected_salt_len >= 0 && (int)salt_len != expected_salt_len) return 0;
  if (salt_len > 256) return 0;

  uint8_t mprime[8 + 64 + 256], hprime[64];
  gs_memset(mprime, 0, 8);
  gs_memcpy(mprime + 8, mhash, hlen);
  if (salt_len) gs_memcpy(mprime + 8 + hlen, db + salt_off, salt_len);
  if (!gs_hash_once(hash_alg, mprime, 8 + hlen + salt_len, hprime)) return 0;
  return gs_memcmp(hprime, h, hlen) == 0;
}

static int rsa_pkcs1_v15_verify_hash(const uint8_t *n_be, size_t nlen,
                                     const uint8_t *e_be, size_t elen,
                                     const uint8_t *sig, size_t slen,
                                     const uint8_t *mhash, int hash_alg) {
  static const uint8_t DI_SHA256[19] = {0x30,0x31,0x30,0x0d,0x06,0x09,0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x02,0x01,0x05,0x00,0x04,0x20};
  static const uint8_t DI_SHA384[19] = {0x30,0x41,0x30,0x0d,0x06,0x09,0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x02,0x02,0x05,0x00,0x04,0x30};
  static const uint8_t DI_SHA512[19] = {0x30,0x51,0x30,0x0d,0x06,0x09,0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x02,0x03,0x05,0x00,0x04,0x40};
  const uint8_t *di = NULL; size_t hlen = 0;
  if (hash_alg == GS_HASH_SHA256) { di = DI_SHA256; hlen = 32; }
  else if (hash_alg == GS_HASH_SHA384) { di = DI_SHA384; hlen = 48; }
  else if (hash_alg == GS_HASH_SHA512) { di = DI_SHA512; hlen = 64; }
  else return 0;

  while (nlen > 0 && n_be[0] == 0) { n_be++; nlen--; }
  if (nlen < 64 || nlen > RSA_MAX_BYTES || slen != nlen) return 0;
  size_t tlen = 19 + hlen;
  if (nlen < tlen + 11) return 0;

  uint8_t em[RSA_MAX_BYTES];
  if (!rsa_modexp(sig, slen, n_be, nlen, e_be, elen, em)) return 0;
  if (em[0] != 0x00 || em[1] != 0x01) return 0;
  size_t ps_end = nlen - tlen - 1;
  for (size_t i = 2; i < ps_end; i++) if (em[i] != 0xff) return 0;
  if (em[ps_end] != 0x00) return 0;
  if (gs_memcmp(em + ps_end + 1, di, 19) != 0) return 0;
  return gs_memcmp(em + ps_end + 1 + 19, mhash, hlen) == 0;
}

/* ---------- Algorithm Enums, OID Parsing & Unified Verify ---------- */
#define GS_PUB_UNKNOWN    0
#define GS_PUB_ED25519    1
#define GS_PUB_ECDSA_P256 2
#define GS_PUB_RSA        3
#define GS_PUB_ECDSA_P384 4

#define GS_SIG_UNKNOWN          0
#define GS_SIG_ED25519          1
#define GS_SIG_ECDSA_P256_256   2
#define GS_SIG_ECDSA_P256_384   3
#define GS_SIG_RSA_PSS_256      4
#define GS_SIG_RSA_PSS_384      5
#define GS_SIG_RSA_PSS_512      6
#define GS_SIG_RSA_PKCS1_256    7
#define GS_SIG_RSA_PKCS1_384    8
#define GS_SIG_RSA_PKCS1_512    9
#define GS_SIG_ECDSA_P384_384  10
#define GS_SIG_TLS_ECDSA_P256  11

/* TLS 1.3 SignatureScheme (RFC 8446 4.2.3) */
#define TLS_SIG_ECDSA_P256_SHA256 0x0403u
#define TLS_SIG_ECDSA_P384_SHA384 0x0503u
#define TLS_SIG_RSA_PSS_SHA256    0x0804u
#define TLS_SIG_RSA_PSS_SHA384    0x0805u
#define TLS_SIG_RSA_PSS_SHA512    0x0806u
#define TLS_SIG_ED25519           0x0807u

static int gs_oid_eq(const uint8_t *v, size_t vl, const uint8_t *exp, size_t el) {
  return vl == el && gs_memcmp(v, exp, el) == 0;
}

static int gs_hash_from_oid(const uint8_t *oid, size_t vl) {
  static const uint8_t O_SHA256[] = {0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x02,0x01};
  static const uint8_t O_SHA384[] = {0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x02,0x02};
  static const uint8_t O_SHA512[] = {0x60,0x86,0x48,0x01,0x65,0x03,0x04,0x02,0x03};
  if (gs_oid_eq(oid, vl, O_SHA256, sizeof(O_SHA256))) return GS_HASH_SHA256;
  if (gs_oid_eq(oid, vl, O_SHA384, sizeof(O_SHA384))) return GS_HASH_SHA384;
  if (gs_oid_eq(oid, vl, O_SHA512, sizeof(O_SHA512))) return GS_HASH_SHA512;
  return 0;
}

static int gs_parse_alg_id_sig(const struct der_tlv *alg_seq) {
  struct der_tlv oid;
  if (alg_seq->tag != 0x30 || !der_read_tlv(alg_seq->val, alg_seq->vlen, &oid) || oid.tag != 0x06)
    return GS_SIG_UNKNOWN;
  static const uint8_t O_ED25519[]   = {0x2b,0x65,0x70};
  static const uint8_t O_EC_SHA256[] = {0x2a,0x86,0x48,0xce,0x3d,0x04,0x03,0x02};
  static const uint8_t O_EC_SHA384[] = {0x2a,0x86,0x48,0xce,0x3d,0x04,0x03,0x03};
  static const uint8_t O_RSA_256[]   = {0x2a,0x86,0x48,0x86,0xf7,0x0d,0x01,0x01,0x0b};
  static const uint8_t O_RSA_384[]   = {0x2a,0x86,0x48,0x86,0xf7,0x0d,0x01,0x01,0x0c};
  static const uint8_t O_RSA_512[]   = {0x2a,0x86,0x48,0x86,0xf7,0x0d,0x01,0x01,0x0d};
  static const uint8_t O_RSA_PSS[]   = {0x2a,0x86,0x48,0x86,0xf7,0x0d,0x01,0x01,0x0a};

  if (gs_oid_eq(oid.val, oid.vlen, O_ED25519, sizeof(O_ED25519)))     return GS_SIG_ED25519;
  if (gs_oid_eq(oid.val, oid.vlen, O_EC_SHA256, sizeof(O_EC_SHA256))) return GS_SIG_ECDSA_P256_256;
  if (gs_oid_eq(oid.val, oid.vlen, O_EC_SHA384, sizeof(O_EC_SHA384))) return GS_SIG_ECDSA_P256_384;
  if (gs_oid_eq(oid.val, oid.vlen, O_RSA_256, sizeof(O_RSA_256)))     return GS_SIG_RSA_PKCS1_256;
  if (gs_oid_eq(oid.val, oid.vlen, O_RSA_384, sizeof(O_RSA_384)))     return GS_SIG_RSA_PKCS1_384;
  if (gs_oid_eq(oid.val, oid.vlen, O_RSA_512, sizeof(O_RSA_512)))     return GS_SIG_RSA_PKCS1_512;
  if (gs_oid_eq(oid.val, oid.vlen, O_RSA_PSS, sizeof(O_RSA_PSS))) {
    /* Parse RSASSA-PSS-params [0] hashAlgorithm */
    size_t p = oid.total_len;
    if (p < alg_seq->vlen) {
      struct der_tlv params, item, hseq, hoid;
      if (der_read_tlv(alg_seq->val + p, alg_seq->vlen - p, &params) && params.tag == 0x30) {
        size_t pp = 0;
        while (pp < params.vlen) {
          if (!der_read_tlv(params.val + pp, params.vlen - pp, &item)) break;
          pp += item.total_len;
          if (item.tag == 0xa0) {
            if (der_read_tlv(item.val, item.vlen, &hseq) && hseq.tag == 0x30 &&
                der_read_tlv(hseq.val, hseq.vlen, &hoid) && hoid.tag == 0x06) {
              int halg = gs_hash_from_oid(hoid.val, hoid.vlen);
              if (halg == GS_HASH_SHA256) return GS_SIG_RSA_PSS_256;
              if (halg == GS_HASH_SHA384) return GS_SIG_RSA_PSS_384;
              if (halg == GS_HASH_SHA512) return GS_SIG_RSA_PSS_512;
            }
          }
        }
      }
    }
    return GS_SIG_RSA_PSS_256;
  }
  return GS_SIG_UNKNOWN;
}

static int gs_parse_spki(const uint8_t *spki_der, size_t spki_len,
                         uint8_t *out_alg,
                         const uint8_t **out_k1, size_t *out_k1_len,
                         const uint8_t **out_k2, size_t *out_k2_len) {
  struct der_tlv seq, alg_seq, oid, bs;
  *out_alg = GS_PUB_UNKNOWN;
  *out_k1 = NULL; *out_k1_len = 0;
  *out_k2 = NULL; *out_k2_len = 0;
  if (!der_read_tlv(spki_der, spki_len, &seq) || seq.tag != 0x30) return 0;
  if (!der_read_tlv(seq.val, seq.vlen, &alg_seq) || alg_seq.tag != 0x30) return 0;
  if (!der_read_tlv(seq.val + alg_seq.total_len, seq.vlen - alg_seq.total_len, &bs) ||
      bs.tag != 0x03 || bs.vlen < 1 || bs.val[0] != 0x00) return 0;
  if (!der_read_tlv(alg_seq.val, alg_seq.vlen, &oid) || oid.tag != 0x06) return 0;

  static const uint8_t O_ED25519[] = {0x2b,0x65,0x70};
  static const uint8_t O_RSA[]     = {0x2a,0x86,0x48,0x86,0xf7,0x0d,0x01,0x01,0x01};
  static const uint8_t O_EC[]      = {0x2a,0x86,0x48,0xce,0x3d,0x02,0x01};
  static const uint8_t O_P256[]    = {0x2a,0x86,0x48,0xce,0x3d,0x03,0x01,0x07};
  static const uint8_t O_P384[]    = {0x2b,0x81,0x04,0x00,0x22};

  const uint8_t *key_bytes = bs.val + 1;
  size_t key_len = bs.vlen - 1;

  if (gs_oid_eq(oid.val, oid.vlen, O_ED25519, sizeof(O_ED25519))) {
    if (key_len != 32) return 0;
    *out_alg = GS_PUB_ED25519;
    *out_k1 = key_bytes; *out_k1_len = 32;
    return 1;
  }
  if (gs_oid_eq(oid.val, oid.vlen, O_EC, sizeof(O_EC))) {
    struct der_tlv curve;
    if (!der_read_tlv(alg_seq.val + oid.total_len, alg_seq.vlen - oid.total_len, &curve) ||
        curve.tag != 0x06) return 0;
    if (gs_oid_eq(curve.val, curve.vlen, O_P256, sizeof(O_P256))) {
      if (key_len != 65 || key_bytes[0] != 0x04) return 0;
      *out_alg = GS_PUB_ECDSA_P256;
      *out_k1 = key_bytes + 1; *out_k1_len = 64;
      return 1;
    }
    if (gs_oid_eq(curve.val, curve.vlen, O_P384, sizeof(O_P384))) {
      if (key_len != 97 || key_bytes[0] != 0x04) return 0;
      *out_alg = GS_PUB_ECDSA_P384;
      *out_k1 = key_bytes + 1; *out_k1_len = 96;
      return 1;
    }
    return 0;
  }
  if (gs_oid_eq(oid.val, oid.vlen, O_RSA, sizeof(O_RSA))) {
    struct der_tlv rseq, n_tlv, e_tlv;
    if (!der_read_tlv(key_bytes, key_len, &rseq) || rseq.tag != 0x30) return 0;
    if (!der_read_tlv(rseq.val, rseq.vlen, &n_tlv) || n_tlv.tag != 0x02) return 0;
    if (!der_read_tlv(rseq.val + n_tlv.total_len, rseq.vlen - n_tlv.total_len, &e_tlv) || e_tlv.tag != 0x02) return 0;
    const uint8_t *nb = n_tlv.val; size_t nl = n_tlv.vlen;
    const uint8_t *eb = e_tlv.val; size_t el = e_tlv.vlen;
    while (nl > 0 && nb[0] == 0) { nb++; nl--; }
    while (el > 0 && eb[0] == 0) { eb++; el--; }
    if (nl < 64 || nl > RSA_MAX_BYTES || el == 0) return 0;
    *out_alg = GS_PUB_RSA;
    *out_k1 = nb; *out_k1_len = nl;
    *out_k2 = eb; *out_k2_len = el;
    return 1;
  }
  return 0;
}

static int gs_parse_der_ecdsa_sig_max(const uint8_t *sig, size_t slen, size_t max_int_len,
                                      const uint8_t **r_out, size_t *rlen_out,
                                      const uint8_t **s_out, size_t *slen_out) {
  struct der_tlv seq, r, s;
  if (!der_read_tlv(sig, slen, &seq) || seq.tag != 0x30 || seq.total_len != slen) return 0;
  if (!der_read_tlv(seq.val, seq.vlen, &r) || r.tag != 0x02 || r.vlen == 0) return 0;
  if (!der_read_tlv(seq.val + r.total_len, seq.vlen - r.total_len, &s) || s.tag != 0x02 || s.vlen == 0) return 0;
  if (r.total_len + s.total_len != seq.vlen) return 0;
  /* Reject negative integers (top bit set without leading 0x00) */
  if (r.val[0] & 0x80 || s.val[0] & 0x80) return 0;
  const uint8_t *rb = r.val; size_t rl = r.vlen;
  const uint8_t *sb = s.val; size_t sl = s.vlen;
  if (rl > 1 && rb[0] == 0) { rb++; rl--; }
  if (sl > 1 && sb[0] == 0) { sb++; sl--; }
  if (rl == 0 || rl > max_int_len || sl == 0 || sl > max_int_len) return 0;
  *r_out = rb; *rlen_out = rl;
  *s_out = sb; *slen_out = sl;
  return 1;
}

static int gs_parse_der_ecdsa_sig(const uint8_t *sig, size_t slen,
                                  const uint8_t **r_out, size_t *rlen_out,
                                  const uint8_t **s_out, size_t *slen_out) {
  return gs_parse_der_ecdsa_sig_max(sig, slen, 32, r_out, rlen_out, s_out, slen_out);
}

/* Unified cryptographic verification of raw signature over message bytes.
 * Enforces STRICT algorithm <-> public key matching (fail-closed on mismatch). */
static int gs_verify_sig_with_spki(int sig_alg,
                                   const uint8_t *spki_der, size_t spki_len,
                                   const uint8_t *msg, size_t mlen,
                                   const uint8_t *sig, size_t slen) {
  uint8_t pub_alg = GS_PUB_UNKNOWN;
  const uint8_t *k1 = NULL, *k2 = NULL;
  size_t k1_len = 0, k2_len = 0;
  if (!gs_parse_spki(spki_der, spki_len, &pub_alg, &k1, &k1_len, &k2, &k2_len)) return 0;

  if (sig_alg == GS_SIG_ED25519) {
    if (pub_alg != GS_PUB_ED25519 || slen != 64) return 0;
    return ed25519_verify(k1, sig, msg, mlen);
  }
  if (sig_alg == GS_SIG_TLS_ECDSA_P256) {
    if (pub_alg != GS_PUB_ECDSA_P256) return 0;
    uint8_t digest[64];
    if (!gs_hash_once(GS_HASH_SHA256, msg, mlen, digest)) return 0;
    const uint8_t *rb = NULL, *sb = NULL; size_t rl = 0, sl = 0;
    if (!gs_parse_der_ecdsa_sig_max(sig, slen, 32, &rb, &rl, &sb, &sl)) return 0;
    return p256_ecdsa_verify_hash(k1, digest, gs_hash_len(GS_HASH_SHA256), rb, rl, sb, sl);
  }
  if (sig_alg == GS_SIG_ECDSA_P384_384) {
    if (pub_alg != GS_PUB_ECDSA_P384) return 0;
    uint8_t digest[64];
    if (!gs_hash_once(GS_HASH_SHA384, msg, mlen, digest)) return 0;
    const uint8_t *rb = NULL, *sb = NULL; size_t rl = 0, sl = 0;
    if (!gs_parse_der_ecdsa_sig_max(sig, slen, 48, &rb, &rl, &sb, &sl)) return 0;
    return p384_ecdsa_verify_hash(k1, digest, gs_hash_len(GS_HASH_SHA384), rb, rl, sb, sl);
  }
  if (sig_alg == GS_SIG_ECDSA_P256_256 || sig_alg == GS_SIG_ECDSA_P256_384) {
    int halg = (sig_alg == GS_SIG_ECDSA_P256_256) ? GS_HASH_SHA256 : GS_HASH_SHA384;
    uint8_t digest[64];
    if (!gs_hash_once(halg, msg, mlen, digest)) return 0;
    const uint8_t *rb = NULL, *sb = NULL; size_t rl = 0, sl = 0;
    if (pub_alg == GS_PUB_ECDSA_P256) {
      if (!gs_parse_der_ecdsa_sig_max(sig, slen, 32, &rb, &rl, &sb, &sl)) return 0;
      return p256_ecdsa_verify_hash(k1, digest, gs_hash_len(halg), rb, rl, sb, sl);
    }
    if (pub_alg == GS_PUB_ECDSA_P384) {
      if (!gs_parse_der_ecdsa_sig_max(sig, slen, 48, &rb, &rl, &sb, &sl)) return 0;
      return p384_ecdsa_verify_hash(k1, digest, gs_hash_len(halg), rb, rl, sb, sl);
    }
    return 0;
  }
  if (sig_alg == GS_SIG_RSA_PSS_256 || sig_alg == GS_SIG_RSA_PSS_384 || sig_alg == GS_SIG_RSA_PSS_512) {
    if (pub_alg != GS_PUB_RSA) return 0;
    int halg = (sig_alg == GS_SIG_RSA_PSS_256) ? GS_HASH_SHA256 :
               (sig_alg == GS_SIG_RSA_PSS_384) ? GS_HASH_SHA384 : GS_HASH_SHA512;
    uint8_t digest[64];
    if (!gs_hash_once(halg, msg, mlen, digest)) return 0;
    return rsa_pss_verify_hash(k1, k1_len, k2, k2_len, sig, slen, digest, halg, -1);
  }
  if (sig_alg == GS_SIG_RSA_PKCS1_256 || sig_alg == GS_SIG_RSA_PKCS1_384 || sig_alg == GS_SIG_RSA_PKCS1_512) {
    if (pub_alg != GS_PUB_RSA) return 0;
    int halg = (sig_alg == GS_SIG_RSA_PKCS1_256) ? GS_HASH_SHA256 :
               (sig_alg == GS_SIG_RSA_PKCS1_384) ? GS_HASH_SHA384 : GS_HASH_SHA512;
    uint8_t digest[64];
    if (!gs_hash_once(halg, msg, mlen, digest)) return 0;
    return rsa_pkcs1_v15_verify_hash(k1, k1_len, k2, k2_len, sig, slen, digest, halg);
  }
  return 0;
}

/* RFC 8446 4.4.3 TLS 1.3 CertificateVerify verification */
static int gs_tls13_sig_scheme_to_alg(uint16_t scheme) {
  if (scheme == TLS_SIG_ED25519)           return GS_SIG_ED25519;
  if (scheme == TLS_SIG_ECDSA_P256_SHA256) return GS_SIG_TLS_ECDSA_P256;
  if (scheme == TLS_SIG_ECDSA_P384_SHA384) return GS_SIG_ECDSA_P384_384;
  if (scheme == TLS_SIG_RSA_PSS_SHA256)    return GS_SIG_RSA_PSS_256;
  if (scheme == TLS_SIG_RSA_PSS_SHA384)    return GS_SIG_RSA_PSS_384;
  if (scheme == TLS_SIG_RSA_PSS_SHA512)    return GS_SIG_RSA_PSS_512;
  return GS_SIG_UNKNOWN;
}

static size_t gs_tls13_build_cv_content(uint8_t out[160], const uint8_t *tx_hash, size_t th_len) {
  static const char CTX[] = "TLS 1.3, server CertificateVerify";
  gs_memset(out, 0x20, 64);
  gs_memcpy(out + 64, CTX, 33);
  out[97] = 0x00;
  gs_memcpy(out + 98, tx_hash, th_len);
  return 98 + th_len;
}

static int gs_tls13_verify_cv(uint16_t scheme,
                              const uint8_t *leaf_spki, size_t leaf_spki_len,
                              const uint8_t *tx_hash, size_t th_len,
                              const uint8_t *sig, size_t sig_len) {
  int sig_alg = gs_tls13_sig_scheme_to_alg(scheme);
  if (sig_alg == GS_SIG_UNKNOWN) return 0;
  if (th_len != 32 && th_len != 48) return 0;
  uint8_t content[160];
  size_t clen = gs_tls13_build_cv_content(content, tx_hash, th_len);
  return gs_verify_sig_with_spki(sig_alg, leaf_spki, leaf_spki_len, content, clen, sig, sig_len);
}

#endif /* GS_CRYPTO_VERIFY_H */
