/* Zero-libc freestanding TLS 1.3 + TCP + Crypto + Mail Protocol Validation Core.
 * Reuses verified FIPS 180-4 SHA-256, HMAC, HKDF, AES-256-GCM, and x25519_protocol.elf
 * primitives from integration/native-https-client-zero-libc/gs_https_fetch.c.
 * Zero libc, zero OpenSSL, zero Python/Node at runtime.
 */
#ifndef GS_MAIL_TLS13_CORE_H
#define GS_MAIL_TLS13_CORE_H
#include <stdint.h>
#include <stddef.h>

/* ---------- Minimal zero-libc Linux x86-64 syscalls ---------- */
#define SYS_READ        0
#define SYS_WRITE       1
#define SYS_OPEN        2
#define SYS_CLOSE       3
#define SYS_DUP2        33
#define SYS_SOCKET      41
#define SYS_CONNECT     42
#define SYS_ACCEPT      43
#define SYS_SENDTO      44
#define SYS_RECVFROM    45
#define SYS_BIND        49
#define SYS_LISTEN      50
#define SYS_GETSOCKNAME 51
#define SYS_SETSOCKOPT  54
#define SYS_FORK        57
#define SYS_EXECVE      59
#define SYS_EXIT        60
#define SYS_WAIT4       61
#define SYS_PIPE2       293

#define O_RDONLY     0
#define AF_INET      2
#define SOCK_STREAM  1
#define SOCK_DGRAM   2
#define SOL_SOCKET   1
#define SO_REUSEADDR 2

struct gs_sockaddr_in {
  uint16_t sin_family;
  uint16_t sin_port;
  uint32_t sin_addr;
  uint8_t  sin_zero[8];
};

static long sys1(long n, long a1) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1) : "rcx", "r11", "memory");
  return r;
}
static long sys2(long n, long a1, long a2) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2) : "rcx", "r11", "memory");
  return r;
}
static long sys3(long n, long a1, long a2, long a3) {
  long r;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3) : "rcx", "r11", "memory");
  return r;
}
static long sys4(long n, long a1, long a2, long a3, long a4) {
  long r;
  register long r10 __asm__("r10") = a4;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10) : "rcx", "r11", "memory");
  return r;
}
static long sys5(long n, long a1, long a2, long a3, long a4, long a5) {
  long r;
  register long r10 __asm__("r10") = a4;
  register long r8  __asm__("r8")  = a5;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10), "r"(r8) : "rcx", "r11", "memory");
  return r;
}
static long sys6(long n, long a1, long a2, long a3, long a4, long a5, long a6) {
  long r;
  register long r10 __asm__("r10") = a4;
  register long r8  __asm__("r8")  = a5;
  register long r9  __asm__("r9")  = a6;
  __asm__ volatile("syscall" : "=a"(r) : "a"(n), "D"(a1), "S"(a2), "d"(a3), "r"(r10), "r"(r8), "r"(r9) : "rcx", "r11", "memory");
  return r;
}

static void gs_memcpy(void *dst, const void *src, size_t n) {
  uint8_t *d = (uint8_t *)dst; const uint8_t *s = (const uint8_t *)src;
  for (size_t i = 0; i < n; i++) d[i] = s[i];
}
static void gs_memset(void *dst, uint8_t v, size_t n) {
  uint8_t *d = (uint8_t *)dst;
  for (size_t i = 0; i < n; i++) d[i] = v;
}
static int gs_memcmp(const void *a, const void *b, size_t n) {
  const uint8_t *x = (const uint8_t *)a; const uint8_t *y = (const uint8_t *)b;
  uint8_t diff = 0;
  for (size_t i = 0; i < n; i++) diff |= (uint8_t)(x[i] ^ y[i]);
  return diff == 0 ? 0 : 1;
}
static int gs_memeq_prefix(const char *s, size_t rem, const char *lit) {
  size_t i = 0;
  while (lit[i]) {
    if (i >= rem || s[i] != lit[i]) return 0;
    i++;
  }
  return 1;
}
static size_t gs_strlen(const char *s) { size_t n = 0; while (s[n]) n++; return n; }
static int gs_streq(const char *a, const char *b) {
  while (*a && *b) { if (*a != *b) return 0; a++; b++; }
  return *a == *b;
}
static char to_lower(char c) { return (c >= 'A' && c <= 'Z') ? (char)(c + 32) : c; }
static int gs_strcaseeq_n(const char *a, size_t alen, const char *b, size_t blen) {
  if (alen != blen) return 0;
  for (size_t i = 0; i < alen; i++) if (to_lower(a[i]) != to_lower(b[i])) return 0;
  return 1;
}

static void write_str(int fd, const char *s) { sys3(SYS_WRITE, fd, (long)s, (long)gs_strlen(s)); }
static void write_u32(int fd, uint32_t v) {
  char buf[16], tmp[16]; int i = 0, t = 0;
  if (v == 0) buf[i++] = '0';
  else { while (v > 0) { tmp[t++] = (char)('0' + (v % 10)); v /= 10; } while (t > 0) buf[i++] = tmp[--t]; }
  sys3(SYS_WRITE, fd, (long)buf, i);
}
static int write_all(int fd, const uint8_t *buf, size_t len) {
  size_t off = 0;
  while (off < len) {
    long n = sys3(SYS_WRITE, fd, (long)(buf + off), (long)(len - off));
    if (n <= 0) return 0;
    off += (size_t)n;
  }
  return 1;
}
static int read_exact(int fd, uint8_t *buf, size_t len) {
  size_t off = 0;
  while (off < len) {
    long n = sys3(SYS_READ, fd, (long)(buf + off), (long)(len - off));
    if (n <= 0) return 0;
    off += (size_t)n;
  }
  return 1;
}

static uint16_t htons16(uint16_t v) { return (uint16_t)((v >> 8) | (v << 8)); }
static void put_u16(uint8_t *p, uint16_t v) { p[0] = (uint8_t)(v >> 8); p[1] = (uint8_t)(v & 0xff); }
static uint16_t get_u16(const uint8_t *p) { return (uint16_t)(((uint16_t)p[0] << 8) | p[1]); }
static void put_u24(uint8_t *p, uint32_t v) {
  p[0] = (uint8_t)((v >> 16) & 0xff); p[1] = (uint8_t)((v >> 8) & 0xff); p[2] = (uint8_t)(v & 0xff);
}
static uint32_t get_u24(const uint8_t *p) {
  return ((uint32_t)p[0] << 16) | ((uint32_t)p[1] << 8) | p[2];
}

static int parse_ipv4(const char *s, uint32_t *out_net_order) {
  uint8_t o[4]; int part = 0, digits = 0; uint32_t val = 0;
  for (size_t i = 0;; i++) {
    char c = s[i];
    if (c >= '0' && c <= '9') {
      val = val * 10 + (uint32_t)(c - '0'); if (val > 255) return 0; digits++;
    } else if (c == '.' || c == '\0') {
      if (digits == 0 || part >= 4) return 0;
      o[part++] = (uint8_t)val; val = 0; digits = 0;
      if (c == '\0') break;
    } else return 0;
  }
  if (part != 4) return 0;
  *out_net_order = ((uint32_t)o[0]) | ((uint32_t)o[1] << 8) | ((uint32_t)o[2] << 16) | ((uint32_t)o[3] << 24);
  return 1;
}
static int parse_u16_str(const char *s, uint16_t *out) {
  uint32_t v = 0;
  if (!*s) return 0;
  while (*s) { if (*s < '0' || *s > '9') return 0; v = v * 10 + (uint32_t)(*s - '0'); if (v > 65535) return 0; s++; }
  *out = (uint16_t)v; return 1;
}
static int parse_u64_str(const char *s, uint64_t *out) {
  uint64_t v = 0;
  if (!*s) return 0;
  while (*s) { if (*s < '0' || *s > '9') return 0; v = v * 10 + (uint64_t)(*s - '0'); s++; }
  *out = v; return 1;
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
  for (int i = 0; i < 16; i++)
    w[i] = ((uint32_t)b[i*4] << 24) | ((uint32_t)b[i*4+1] << 16) | ((uint32_t)b[i*4+2] << 8) | (uint32_t)b[i*4+3];
  for (int i = 16; i < 64; i++) {
    uint32_t s0 = ror32(w[i-15], 7) ^ ror32(w[i-15], 18) ^ (w[i-15] >> 3);
    uint32_t s1 = ror32(w[i-2], 17) ^ ror32(w[i-2], 19) ^ (w[i-2] >> 10);
    w[i] = w[i-16] + s0 + w[i-7] + s1;
  }
  uint32_t a=st[0], bb=st[1], c=st[2], d=st[3], e=st[4], f=st[5], g=st[6], h=st[7];
  for (int i = 0; i < 64; i++) {
    uint32_t S1 = ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25);
    uint32_t ch = (e & f) ^ ((~e) & g);
    uint32_t t1 = h + S1 + ch + K256[i] + w[i];
    uint32_t S0 = ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22);
    uint32_t maj = (a & bb) ^ (a & c) ^ (bb & c);
    uint32_t t2 = S0 + maj;
    h = g; g = f; f = e; e = d + t1; d = c; c = bb; bb = a; a = t1 + t2;
  }
  st[0]+=a; st[1]+=bb; st[2]+=c; st[3]+=d; st[4]+=e; st[5]+=f; st[6]+=g; st[7]+=h;
}

static void sha256_once(const uint8_t *msg, size_t len, uint8_t out[32]) {
  uint32_t st[8] = {
    0x6a09e667u,0xbb67ae85u,0x3c6ef372u,0xa54ff53au,
    0x510e527fu,0x9b05688cu,0x1f83d9abu,0x5be0cd19u
  };
  uint8_t blk[64];
  size_t off = 0;
  while (len - off >= 64) { sha256_block(st, msg + off); off += 64; }
  size_t rem = len - off;
  gs_memset(blk, 0, 64);
  if (rem > 0) gs_memcpy(blk, msg + off, rem);
  blk[rem] = 0x80;
  if (rem > 55) { sha256_block(st, blk); gs_memset(blk, 0, 64); }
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

static void hmac_sha256(const uint8_t *key, size_t klen, const uint8_t *msg, size_t mlen, uint8_t out[32]) {
  uint8_t kb[64], buf[64 + 512], inner[32], obuf[96];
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
  uint8_t zero32[32]; gs_memset(zero32, 0, 32);
  hmac_sha256((!salt || slen == 0) ? zero32 : salt, (!salt || slen == 0) ? 32 : slen, ikm, ilen, prk);
}

static void hkdf_expand_label(const uint8_t secret[32], const char *label,
                              const uint8_t *ctx, size_t clen, uint8_t *out, size_t olen) {
  uint8_t info[320], t[32];
  size_t ll = gs_strlen(label), p = 0;
  info[p++] = (uint8_t)((olen >> 8) & 0xff); info[p++] = (uint8_t)(olen & 0xff);
  info[p++] = (uint8_t)(6 + ll);
  gs_memcpy(info + p, "tls13 ", 6); p += 6;
  gs_memcpy(info + p, label, ll); p += ll;
  info[p++] = (uint8_t)clen;
  if (clen > 0) { gs_memcpy(info + p, ctx, clen); p += clen; }
  info[p++] = 1;
  hmac_sha256(secret, 32, info, p, t);
  gs_memcpy(out, t, olen);
}

/* ---------- AES-256-GCM (FIPS 197 + NIST SP 800-38D) ---------- */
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
    uint8_t t[4]; gs_memcpy(t, rk + (i - 1) * 4, 4);
    if (i % 8 == 0) {
      uint8_t tmp = t[0];
      t[0] = (uint8_t)(SBOX[t[1]] ^ rcon[(i / 8) - 1]);
      t[1] = SBOX[t[2]]; t[2] = SBOX[t[3]]; t[3] = SBOX[tmp];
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
    t[0]=s[0]; t[1]=s[5]; t[2]=s[10]; t[3]=s[15];
    t[4]=s[4]; t[5]=s[9]; t[6]=s[14]; t[7]=s[3];
    t[8]=s[8]; t[9]=s[13]; t[10]=s[2]; t[11]=s[7];
    t[12]=s[12]; t[13]=s[1]; t[14]=s[6]; t[15]=s[11];
    if (r < 14) {
      for (int c = 0; c < 4; c++) {
        uint8_t *p = t + c * 4;
        uint8_t a0=p[0], a1=p[1], a2=p[2], a3=p[3], x = (uint8_t)(a0 ^ a1 ^ a2 ^ a3);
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
  uint8_t z[16], v[16]; gs_memset(z, 0, 16); gs_memcpy(v, h, 16);
  for (int i = 0; i < 128; i++) {
    if (x[i / 8] & (0x80u >> (i % 8))) for (int j = 0; j < 16; j++) z[j] ^= v[j];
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
    uint8_t blk[16]; gs_memset(blk, 0, 16);
    size_t n = (len - off >= 16) ? 16 : (len - off);
    gs_memcpy(blk, data + off, n);
    for (int i = 0; i < 16; i++) y[i] ^= blk[i];
    ghash_mul(y, h); off += n;
  }
}

static void aes256_gcm_tag(const uint8_t rk[240], const uint8_t h[16], const uint8_t j0[16],
                           const uint8_t *aad, size_t alen, const uint8_t *ct, size_t clen, uint8_t tag[16]) {
  uint8_t y[16], lenb[16], s[16]; gs_memset(y, 0, 16);
  if (alen > 0) ghash_update(y, h, aad, alen);
  if (clen > 0) ghash_update(y, h, ct, clen);
  uint64_t ab = (uint64_t)alen * 8u, cb = (uint64_t)clen * 8u;
  for (int i = 0; i < 8; i++) { lenb[7 - i] = (uint8_t)(ab >> (i * 8)); lenb[15 - i] = (uint8_t)(cb >> (i * 8)); }
  ghash_update(y, h, lenb, 16);
  aes256_enc_block(rk, j0, s);
  for (int i = 0; i < 16; i++) tag[i] = (uint8_t)(y[i] ^ s[i]);
}

static void inc32(uint8_t ctr[16]) {
  for (int i = 15; i >= 12; i--) { ctr[i] = (uint8_t)(ctr[i] + 1); if (ctr[i] != 0) break; }
}

static void aes256_gcm_crypt(const uint8_t rk[240], const uint8_t j0[16], const uint8_t *in, uint8_t *out, size_t len) {
  uint8_t ctr[16], ks[16]; gs_memcpy(ctr, j0, 16); size_t off = 0;
  while (off < len) {
    inc32(ctr); aes256_enc_block(rk, ctr, ks);
    size_t n = (len - off >= 16) ? 16 : (len - off);
    for (size_t i = 0; i < n; i++) out[off + i] = (uint8_t)(in[off + i] ^ ks[i]);
    off += n;
  }
}

static void aes256_gcm_seal(const uint8_t key[32], const uint8_t iv[12],
                            const uint8_t *aad, size_t alen, const uint8_t *pt, size_t plen,
                            uint8_t *ct, uint8_t tag[16]) {
  uint8_t rk[240], zero[16], h[16], j0[16];
  aes256_expand(key, rk); gs_memset(zero, 0, 16); aes256_enc_block(rk, zero, h);
  gs_memcpy(j0, iv, 12); j0[12]=0; j0[13]=0; j0[14]=0; j0[15]=1;
  aes256_gcm_crypt(rk, j0, pt, ct, plen);
  aes256_gcm_tag(rk, h, j0, aad, alen, ct, plen, tag);
}

static int aes256_gcm_open(const uint8_t key[32], const uint8_t iv[12],
                           const uint8_t *aad, size_t alen, const uint8_t *ct, size_t clen,
                           const uint8_t tag[16], uint8_t *pt) {
  uint8_t rk[240], zero[16], h[16], j0[16], calc[16];
  aes256_expand(key, rk); gs_memset(zero, 0, 16); aes256_enc_block(rk, zero, h);
  gs_memcpy(j0, iv, 12); j0[12]=0; j0[13]=0; j0[14]=0; j0[15]=1;
  aes256_gcm_tag(rk, h, j0, aad, alen, ct, clen, calc);
  if (gs_memcmp(calc, tag, 16) != 0) return 0;
  aes256_gcm_crypt(rk, j0, ct, pt, clen);
  return 1;
}


/* ---------- Invoke REAL pure-GS zero-libc x25519_protocol.elf ---------- */
static uint8_t g_x25519_in[48 + 8192];
static uint8_t g_x25519_out[8192];

static int gs_x25519_exec(const char *x25519_elf, uint64_t mode,
                          const uint8_t priv[32], const uint8_t peer_pub[32],
                          uint8_t out_pub_or_ss[32]) {
  gs_memset(g_x25519_in, 0, sizeof(g_x25519_in));
  uint64_t hdr[6] = { 2048u, mode, 0u, 0u, 0u, 0u };
  gs_memcpy(g_x25519_in, hdr, 48);
  uint32_t *words = (uint32_t *)(g_x25519_in + 48);
  for (int i = 0; i < 32; i++) words[i] = (uint32_t)priv[i];
  if (mode == 0 && peer_pub)
    for (int i = 0; i < 32; i++) words[32 + i] = (uint32_t)peer_pub[i];

  int p_in[2], p_out[2];
  if (sys2(SYS_PIPE2, (long)p_in, 0) != 0) return 0;
  if (sys2(SYS_PIPE2, (long)p_out, 0) != 0) { sys1(SYS_CLOSE, p_in[0]); sys1(SYS_CLOSE, p_in[1]); return 0; }
  long pid = sys1(SYS_FORK, 0);
  if (pid < 0) {
    sys1(SYS_CLOSE, p_in[0]); sys1(SYS_CLOSE, p_in[1]);
    sys1(SYS_CLOSE, p_out[0]); sys1(SYS_CLOSE, p_out[1]);
    return 0;
  }
  if (pid == 0) {
    sys2(SYS_DUP2, p_in[0], 0); sys2(SYS_DUP2, p_out[1], 1);
    sys1(SYS_CLOSE, p_in[0]); sys1(SYS_CLOSE, p_in[1]);
    sys1(SYS_CLOSE, p_out[0]); sys1(SYS_CLOSE, p_out[1]);
    const char *argv_c[2] = { x25519_elf, NULL };
    const char *envp_c[1] = { NULL };
    sys3(SYS_EXECVE, (long)x25519_elf, (long)argv_c, (long)envp_c);
    sys1(SYS_EXIT, 127);
  }
  sys1(SYS_CLOSE, p_in[0]); sys1(SYS_CLOSE, p_out[1]);
  int wok = write_all(p_in[1], g_x25519_in, sizeof(g_x25519_in));
  sys1(SYS_CLOSE, p_in[1]);
  int rok = read_exact(p_out[0], g_x25519_out, sizeof(g_x25519_out));
  sys1(SYS_CLOSE, p_out[0]);
  int status = 0; sys4(SYS_WAIT4, pid, (long)&status, 0, 0);
  if (!wok || !rok || status != 0) return 0;
  const uint32_t *ow = (const uint32_t *)g_x25519_out;
  if (ow[96] != 1 || ow[97] != 0 || ow[98] != 0) return 0;
  for (int i = 0; i < 32; i++) out_pub_or_ss[i] = (uint8_t)(ow[64 + i] & 0xffu);
  return 1;
}

/* ---------- TLS 1.3 Framing, Record Layer & Key Schedule ---------- */
static void tls13_make_nonce(const uint8_t iv[12], uint64_t seq, uint8_t nonce[12]) {
  gs_memcpy(nonce, iv, 12);
  for (int i = 0; i < 8; i++) nonce[11 - i] ^= (uint8_t)((seq >> (i * 8)) & 0xffu);
}

static size_t tls13_seal_record(const uint8_t key[32], const uint8_t iv[12], uint64_t seq,
                                uint8_t inner_ct, const uint8_t *pt, size_t plen,
                                uint8_t *out_rec, size_t out_cap) {
  size_t inner_len = plen + 1, ct_len = inner_len + 16;
  if (inner_len > 2048 || 5 + ct_len > out_cap) return 0;
  uint8_t inner[2048];
  if (plen > 0) gs_memcpy(inner, pt, plen);
  inner[plen] = inner_ct;
  out_rec[0] = 0x17; out_rec[1] = 0x03; out_rec[2] = 0x03; put_u16(out_rec + 3, (uint16_t)ct_len);
  uint8_t nonce[12]; tls13_make_nonce(iv, seq, nonce);
  aes256_gcm_seal(key, nonce, out_rec, 5, inner, inner_len, out_rec + 5, out_rec + 5 + inner_len);
  return 5 + ct_len;
}

static int tls13_open_record(const uint8_t key[32], const uint8_t iv[12], uint64_t seq,
                             const uint8_t *rec, size_t rec_len,
                             uint8_t *out_ct, uint8_t *out_pt, size_t *out_plen) {
  if (rec_len < 22 || rec[0] != 0x17 || rec[1] != 0x03 || rec[2] != 0x03) return 0;
  size_t declared = get_u16(rec + 3);
  if (declared + 5 != rec_len || declared > 16640) return 0;
  size_t inner_len = declared - 16;
  if (inner_len > 2048) return 0;
  uint8_t nonce[12], inner[2048];
  tls13_make_nonce(iv, seq, nonce);
  if (!aes256_gcm_open(key, nonce, rec, 5, rec + 5, inner_len, rec + 5 + inner_len, inner)) return 0;
  size_t end = inner_len;
  while (end > 0 && inner[end - 1] == 0) end--;
  if (end == 0) return 0;
  *out_ct = inner[end - 1]; *out_plen = end - 1;
  if (end - 1 > 0) gs_memcpy(out_pt, inner, end - 1);
  return 1;
}

static int tls13_send_rec(int fd, uint8_t ct, const uint8_t *body, size_t len) {
  uint8_t hdr[5]; hdr[0] = ct; hdr[1] = 0x03; hdr[2] = 0x03; put_u16(hdr + 3, (uint16_t)len);
  return write_all(fd, hdr, 5) && write_all(fd, body, len);
}

static int tls13_recv_rec(int fd, uint8_t *out_ct, uint8_t *buf, size_t cap, size_t *out_len) {
  uint8_t hdr[5];
  if (!read_exact(fd, hdr, 5) || hdr[1] != 0x03 || hdr[2] != 0x03) return 0;
  size_t len = get_u16(hdr + 3);
  if (len == 0 || len > cap || len > 16640 || !read_exact(fd, buf, len)) return 0;
  *out_ct = hdr[0]; *out_len = len;
  return 1;
}

static size_t build_client_hello(uint8_t *buf, const uint8_t random[32], const uint8_t x25519_pub[32], const char *sni) {
  uint8_t exts[256]; size_t e = 0;
  if (sni && sni[0]) {
    size_t sl = gs_strlen(sni);
    if (sl <= 120) {
      put_u16(exts + e, 0); e += 2; put_u16(exts + e, (uint16_t)(sl + 5)); e += 2;
      put_u16(exts + e, (uint16_t)(sl + 3)); e += 2; exts[e++] = 0;
      put_u16(exts + e, (uint16_t)sl); e += 2; gs_memcpy(exts + e, sni, sl); e += sl;
    }
  }
  put_u16(exts + e, 43); e += 2; put_u16(exts + e, 3); e += 2; exts[e++] = 2; put_u16(exts + e, 0x0304); e += 2;
  put_u16(exts + e, 10); e += 2; put_u16(exts + e, 4); e += 2; put_u16(exts + e, 2); e += 2; put_u16(exts + e, 29); e += 2;
  put_u16(exts + e, 13); e += 2; put_u16(exts + e, 6); e += 2; put_u16(exts + e, 4); e += 2;
  put_u16(exts + e, 0x0403); e += 2; put_u16(exts + e, 0x0807); e += 2;
  put_u16(exts + e, 45); e += 2; put_u16(exts + e, 2); e += 2; exts[e++] = 1; exts[e++] = 1;
  put_u16(exts + e, 51); e += 2; put_u16(exts + e, 38); e += 2; put_u16(exts + e, 36); e += 2;
  put_u16(exts + e, 29); e += 2; put_u16(exts + e, 32); e += 2; gs_memcpy(exts + e, x25519_pub, 32); e += 32;

  size_t p = 4;
  put_u16(buf + p, 0x0303); p += 2; gs_memcpy(buf + p, random, 32); p += 32; buf[p++] = 0;
  put_u16(buf + p, 4); p += 2; put_u16(buf + p, 0x1302); p += 2; put_u16(buf + p, 0x1301); p += 2;
  buf[p++] = 1; buf[p++] = 0; put_u16(buf + p, (uint16_t)e); p += 2; gs_memcpy(buf + p, exts, e); p += e;
  buf[0] = 1; put_u24(buf + 1, (uint32_t)(p - 4));
  return p;
}

static int parse_client_hello(const uint8_t *buf, size_t len, uint8_t out_pub[32]) {
  if (len < 42 || buf[0] != 1 || get_u24(buf + 1) + 4 != len) return 0;
  size_t p = 4; if (get_u16(buf + p) != 0x0303) return 0; p += 34;
  uint8_t sid_len = buf[p++]; if (p + sid_len + 2 > len) return 0; p += sid_len;
  uint16_t cs_len = get_u16(buf + p); p += 2; if (cs_len < 2 || p + cs_len + 1 > len) return 0; p += cs_len;
  uint8_t cm_len = buf[p++]; if (cm_len < 1 || p + cm_len + 2 > len) return 0; p += cm_len;
  uint16_t ex_len = get_u16(buf + p); p += 2; if (p + ex_len != len) return 0;
  int has_v13 = 0, got_pub = 0; size_t end = p + ex_len;
  while (p + 4 <= end) {
    uint16_t et = get_u16(buf + p), el = get_u16(buf + p + 2); p += 4;
    if (p + el > end) return 0;
    if (et == 43 && el >= 3) {
      uint8_t vl = buf[p];
      for (uint8_t i = 0; i + 1 < vl && (size_t)i + 2 < el; i += 2)
        if (get_u16(buf + p + 1 + i) == 0x0304) has_v13 = 1;
    } else if (et == 51 && el >= 38 && get_u16(buf + p + 2) == 29 && get_u16(buf + p + 4) == 32) {
      gs_memcpy(out_pub, buf + p + 6, 32); got_pub = 1;
    }
    p += el;
  }
  return (has_v13 && got_pub) ? 1 : 0;
}

static size_t build_server_hello(uint8_t *buf, const uint8_t random[32], uint16_t suite, const uint8_t x25519_pub[32]) {
  uint8_t exts[64]; size_t e = 0;
  put_u16(exts + e, 43); e += 2; put_u16(exts + e, 2); e += 2; put_u16(exts + e, 0x0304); e += 2;
  put_u16(exts + e, 51); e += 2; put_u16(exts + e, 36); e += 2; put_u16(exts + e, 29); e += 2;
  put_u16(exts + e, 32); e += 2; gs_memcpy(exts + e, x25519_pub, 32); e += 32;
  size_t p = 4;
  put_u16(buf + p, 0x0303); p += 2; gs_memcpy(buf + p, random, 32); p += 32; buf[p++] = 0;
  put_u16(buf + p, suite); p += 2; buf[p++] = 0; put_u16(buf + p, (uint16_t)e); p += 2; gs_memcpy(buf + p, exts, e); p += e;
  buf[0] = 2; put_u24(buf + 1, (uint32_t)(p - 4));
  return p;
}

static int parse_server_hello(const uint8_t *buf, size_t len, uint16_t *out_suite, uint8_t out_pub[32]) {
  if (len < 44 || buf[0] != 2 || get_u24(buf + 1) + 4 != len) return 0;
  size_t p = 4; if (get_u16(buf + p) != 0x0303) return 0; p += 34;
  uint8_t sid_len = buf[p++]; if (p + sid_len + 5 > len) return 0; p += sid_len;
  *out_suite = get_u16(buf + p); p += 2;
  if (*out_suite != 0x1301 && *out_suite != 0x1302 && *out_suite != 0x1303) return 0;
  if (buf[p++] != 0) return 0;
  uint16_t ex_len = get_u16(buf + p); p += 2; if (p + ex_len != len) return 0;
  int has_v13 = 0, got_pub = 0; size_t end = p + ex_len;
  while (p + 4 <= end) {
    uint16_t et = get_u16(buf + p), el = get_u16(buf + p + 2); p += 4;
    if (p + el > end) return 0;
    if (et == 43 && el == 2 && get_u16(buf + p) == 0x0304) has_v13 = 1;
    if (et == 51 && el == 36 && get_u16(buf + p) == 29 && get_u16(buf + p + 2) == 32) {
      gs_memcpy(out_pub, buf + p + 4, 32); got_pub = 1;
    }
    p += el;
  }
  return (has_v13 && got_pub) ? 1 : 0;
}

struct tls_keys {
  uint8_t c_hs[32], s_hs[32];
  uint8_t c_key[32], c_iv[12];
  uint8_t s_key[32], s_iv[12];
  uint8_t c_fin[32], s_fin[32];
  uint8_t tx_hash[32];
};

static void derive_tls_keys(const uint8_t shared[32], const uint8_t *ch, size_t ch_len,
                            const uint8_t *sh, size_t sh_len, struct tls_keys *k) {
  uint8_t zero32[32], empty_hash[32], early[32], d_early[32], hs[32], d_hs[32], master[32];
  uint8_t c_ap[32], s_ap[32], tx[768];
  gs_memset(zero32, 0, 32); sha256_once((const uint8_t *)"", 0, empty_hash);
  gs_memcpy(tx, ch, ch_len); gs_memcpy(tx + ch_len, sh, sh_len);
  sha256_once(tx, ch_len + sh_len, k->tx_hash);
  hkdf_extract(NULL, 0, zero32, 32, early);
  hkdf_expand_label(early, "derived", empty_hash, 32, d_early, 32);
  hkdf_extract(d_early, 32, shared, 32, hs);
  hkdf_expand_label(hs, "c hs traffic", k->tx_hash, 32, k->c_hs, 32);
  hkdf_expand_label(hs, "s hs traffic", k->tx_hash, 32, k->s_hs, 32);
  hkdf_expand_label(hs, "derived", empty_hash, 32, d_hs, 32);
  hkdf_extract(d_hs, 32, zero32, 32, master);
  hkdf_expand_label(master, "c ap traffic", k->tx_hash, 32, c_ap, 32);
  hkdf_expand_label(master, "s ap traffic", k->tx_hash, 32, s_ap, 32);
  hkdf_expand_label(c_ap, "key", NULL, 0, k->c_key, 32);
  hkdf_expand_label(c_ap, "iv", NULL, 0, k->c_iv, 12);
  hkdf_expand_label(s_ap, "key", NULL, 0, k->s_key, 32);
  hkdf_expand_label(s_ap, "iv", NULL, 0, k->s_iv, 12);
  hkdf_expand_label(k->c_hs, "finished", NULL, 0, k->c_fin, 32);
  hkdf_expand_label(k->s_hs, "finished", NULL, 0, k->s_fin, 32);
}

/* ---------- Zero-Libc Mail Validation, Base64 & String Helpers ---------- */
static int gs_has_crlf_or_ctl(const char *s, size_t max_len) {
  if (!s) return 1;
  size_t i = 0;
  for (; s[i] != '\0'; i++) {
    if (i >= max_len) return 1;
    uint8_t c = (uint8_t)s[i];
    if (c < 0x20u || c == 0x7fu) return 1; /* rejects CR, LF, TAB, NUL, controls */
  }
  return 0;
}

static int gs_mail_token_ok(const char *s, size_t max_len) {
  if (!s || s[0] == '\0') return 0;
  if (gs_has_crlf_or_ctl(s, max_len)) return 0;
  for (size_t i = 0; s[i] != '\0'; i++) {
    if (s[i] == ' ' || s[i] == '<' || s[i] == '>') return 0;
  }
  return 1;
}

static int gs_imap_str_ok(const char *s, size_t max_len) {
  if (!s || s[0] == '\0') return 0;
  if (gs_has_crlf_or_ctl(s, max_len)) return 0;
  for (size_t i = 0; s[i] != '\0'; i++) {
    if (s[i] == '"' || s[i] == '\\') return 0;
  }
  return 1;
}

static int gs_eq_str(const char *a, const char *b) {
  size_t i = 0;
  for (; a[i] && b[i]; i++) if (a[i] != b[i]) return 0;
  return a[i] == b[i];
}

static int gs_starts_with(const char *s, const char *prefix) {
  size_t i = 0;
  for (; prefix[i]; i++) if (s[i] != prefix[i]) return 0;
  return 1;
}

static int gs_parse_u16_port(const char *s, uint16_t *out) {
  if (!s || !s[0]) return 0;
  uint32_t v = 0;
  for (size_t i = 0; s[i]; i++) {
    if (s[i] < '0' || s[i] > '9') return 0;
    v = v * 10u + (uint32_t)(s[i] - '0');
    if (v > 65535u) return 0;
  }
  if (v == 0) return 0;
  *out = (uint16_t)v;
  return 1;
}

static int gs_parse_ipv4_be(const char *s, uint32_t *out_be) {
  uint8_t b[4];
  size_t p = 0;
  for (int i = 0; i < 4; i++) {
    if (!s[p]) return 0;
    uint32_t v = 0, d = 0;
    while (s[p] >= '0' && s[p] <= '9') {
      v = v * 10u + (uint32_t)(s[p] - '0');
      if (v > 255u) return 0;
      p++; d++;
    }
    if (d == 0) return 0;
    b[i] = (uint8_t)v;
    if (i < 3) { if (s[p] != '.') return 0; p++; }
  }
  if (s[p] != '\0') return 0;
  *out_be = ((uint32_t)b[0]) | ((uint32_t)b[1] << 8) | ((uint32_t)b[2] << 16) | ((uint32_t)b[3] << 24);
  return 1;
}

static size_t gs_base64_encode(const uint8_t *in, size_t len, char *out, size_t out_cap) {
  static const char tbl[65] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  size_t out_len = ((len + 2u) / 3u) * 4u;
  if (out_len + 1u > out_cap) return 0;
  size_t i = 0, o = 0;
  while (i < len) {
    uint32_t a = in[i++];
    uint32_t b = (i < len) ? in[i++] : 0;
    int has_b = (i - 1 < len) || ((len % 3u) == 2u && i == len);
    uint32_t c = (i < len) ? in[i++] : 0;
    int has_c = ((len % 3u) == 0u) || (i < len);
    (void)has_b; (void)has_c;
    size_t rem = len - (i - (i > len ? 0 : 0));
    (void)rem;
    uint32_t triple = (a << 16) | (b << 8) | c;
    out[o++] = tbl[(triple >> 18) & 63u];
    out[o++] = tbl[(triple >> 12) & 63u];
    out[o++] = tbl[(triple >> 6) & 63u];
    out[o++] = tbl[triple & 63u];
  }
  size_t mod = len % 3u;
  if (mod == 1u) { out[out_len - 1u] = '='; out[out_len - 2u] = '='; }
  else if (mod == 2u) { out[out_len - 1u] = '='; }
  out[out_len] = '\0';
  return out_len;
}

/* Safe exact base64 encoder without ambiguity on padding */
static size_t gs_b64_enc(const uint8_t *in, size_t len, char *out, size_t out_cap) {
  static const char tbl[65] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  size_t out_len = ((len + 2u) / 3u) * 4u;
  if (out_len + 1u > out_cap) return 0;
  size_t i = 0, o = 0;
  while (i + 3u <= len) {
    uint32_t t = ((uint32_t)in[i] << 16) | ((uint32_t)in[i + 1] << 8) | (uint32_t)in[i + 2];
    out[o++] = tbl[(t >> 18) & 63u];
    out[o++] = tbl[(t >> 12) & 63u];
    out[o++] = tbl[(t >> 6) & 63u];
    out[o++] = tbl[t & 63u];
    i += 3u;
  }
  if (i < len) {
    uint32_t t = (uint32_t)in[i] << 16;
    if (i + 1u < len) t |= (uint32_t)in[i + 1u] << 8;
    out[o++] = tbl[(t >> 18) & 63u];
    out[o++] = tbl[(t >> 12) & 63u];
    out[o++] = (i + 1u < len) ? tbl[(t >> 6) & 63u] : '=';
    out[o++] = '=';
  }
  out[o] = '\0';
  return o;
}

static size_t gs_append_str(char *dst, size_t cap, size_t pos, const char *s) {
  while (*s) {
    if (pos + 1u >= cap) return 0;
    dst[pos++] = *s++;
  }
  dst[pos] = '\0';
  return pos;
}

static size_t gs_append_bytes(char *dst, size_t cap, size_t pos, const uint8_t *src, size_t n) {
  if (pos + n + 1u > cap) return 0;
  gs_memcpy(dst + pos, src, n);
  pos += n;
  dst[pos] = '\0';
  return pos;
}

static void gs_print_u32(int fd, uint32_t v) {
  char buf[16];
  size_t n = 0;
  if (v == 0) { sys3(SYS_WRITE, fd, (long)"0", 1); return; }
  while (v > 0 && n < sizeof(buf)) { buf[n++] = (char)('0' + (v % 10u)); v /= 10u; }
  while (n > 0) { n--; sys3(SYS_WRITE, fd, (long)&buf[n], 1); }
}

static void gs_puts(int fd, const char *s) {
  write_all(fd, (const uint8_t *)s, gs_strlen(s));
}

/* ---------- Minimal TCP Helpers ---------- */
static int gs_tcp_listen_loopback(uint16_t *out_port) {
  int fd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
  if (fd < 0) return -1;
  int one = 1;
  sys5(SYS_SETSOCKOPT, fd, SOL_SOCKET, SO_REUSEADDR, (long)&one, sizeof(one));
  struct gs_sockaddr_in sa;
  gs_memset(&sa, 0, sizeof(sa));
  sa.sin_family = AF_INET;
  sa.sin_port = 0;
  sa.sin_addr = 0x0100007fu; /* 127.0.0.1 in network byte order */
  if (sys3(SYS_BIND, fd, (long)&sa, sizeof(sa)) < 0) { sys1(SYS_CLOSE, fd); return -1; }
  if (sys2(SYS_LISTEN, fd, 4) < 0) { sys1(SYS_CLOSE, fd); return -1; }
  uint32_t alen = sizeof(sa);
  if (sys3(SYS_GETSOCKNAME, fd, (long)&sa, (long)&alen) < 0) { sys1(SYS_CLOSE, fd); return -1; }
  *out_port = (uint16_t)(((sa.sin_port & 0xffu) << 8) | ((sa.sin_port >> 8) & 0xffu));
  return fd;
}

static int gs_tcp_connect(uint32_t ip_be, uint16_t port) {
  int fd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
  if (fd < 0) return -1;
  struct gs_sockaddr_in sa;
  gs_memset(&sa, 0, sizeof(sa));
  sa.sin_family = AF_INET;
  sa.sin_port = (uint16_t)(((port & 0xffu) << 8) | ((port >> 8) & 0xffu));
  sa.sin_addr = ip_be;
  if (sys3(SYS_CONNECT, fd, (long)&sa, sizeof(sa)) < 0) { sys1(SYS_CLOSE, fd); return -1; }
  return fd;
}

/* ---------- TLS 1.3 + Plain TCP Connection Layer ---------- */
#define GS_MAIL_MAX_LINE 1024u
#define GS_MAIL_RX_CAP   4096u

struct gs_mail_conn {
  int fd;
  int tls_active;
  struct tls_keys keys;
  uint64_t tx_seq;
  uint64_t rx_seq;
  uint8_t rx_buf[GS_MAIL_RX_CAP];
  size_t rx_off;
  size_t rx_len;
  int tamper_tx; /* used in negative selftest to flip a GCM tag byte */
};

static void gs_conn_init(struct gs_mail_conn *c, int fd) {
  gs_memset(c, 0, sizeof(*c));
  c->fd = fd;
}

static int gs_conn_tls13_client_handshake(struct gs_mail_conn *c, const char *sni,
                                          const char *x25519_elf,
                                          const uint8_t c_priv[32],
                                          const uint8_t c_rand[32]) {
  uint8_t c_pub[32], s_pub[32], shared[32];
  if (!gs_x25519_exec(x25519_elf, 1, c_priv, NULL, c_pub)) return 0;
  uint8_t ch[384], sh[384], rec[2100], pt[2048], ct = 0, inner_ct = 0;
  size_t ch_len = build_client_hello(ch, c_rand, c_pub, sni);
  if (!tls13_send_rec(c->fd, 22, ch, ch_len)) return 0;

  size_t sh_len = 0;
  if (!tls13_recv_rec(c->fd, &ct, sh, sizeof(sh), &sh_len) || ct != 22) return 0;
  uint16_t suite = 0;
  if (!parse_server_hello(sh, sh_len, &suite, s_pub)) return 0;
  if (!gs_x25519_exec(x25519_elf, 0, c_priv, s_pub, shared)) return 0;

  derive_tls_keys(shared, ch, ch_len, sh, sh_len, &c->keys);

  /* Send Client Finished (seq=0) */
  uint8_t c_vd[32], exp_s_vd[32];
  hmac_sha256(c->keys.c_fin, 32, c->keys.tx_hash, 32, c_vd);
  size_t rlen = tls13_seal_record(c->keys.c_key, c->keys.c_iv, 0, 22, c_vd, 32, rec, sizeof(rec));
  if (rlen == 0 || !write_all(c->fd, rec, rlen)) return 0;

  /* Receive Server Finished (seq=0) */
  size_t rec_body = 0, pt_len = 0;
  if (!tls13_recv_rec(c->fd, &ct, rec + 5, sizeof(rec) - 5, &rec_body) || ct != 23) return 0;
  rec[0] = ct; rec[1] = 0x03; rec[2] = 0x03; put_u16(rec + 3, (uint16_t)rec_body);
  if (!tls13_open_record(c->keys.s_key, c->keys.s_iv, 0, rec, rec_body + 5, &inner_ct, pt, &pt_len)) return 0;
  hmac_sha256(c->keys.s_fin, 32, c->keys.tx_hash, 32, exp_s_vd);
  if (inner_ct != 22 || pt_len != 32 || gs_memcmp(pt, exp_s_vd, 32) != 0) return 0;

  c->tls_active = 1;
  c->tx_seq = 1;
  c->rx_seq = 1;
  c->rx_off = 0;
  c->rx_len = 0;
  return 1;
}

static int gs_conn_tls13_server_handshake(struct gs_mail_conn *c, const char *x25519_elf,
                                          const uint8_t s_priv[32],
                                          const uint8_t s_rand[32]) {
  uint8_t s_pub[32], c_pub[32], shared[32];
  if (!gs_x25519_exec(x25519_elf, 1, s_priv, NULL, s_pub)) return 0;
  uint8_t ch[384], sh[384], rec[2100], pt[2048], ct = 0, inner_ct = 0;
  size_t ch_len = 0;
  if (!tls13_recv_rec(c->fd, &ct, ch, sizeof(ch), &ch_len) || ct != 22) return 0;
  if (!parse_client_hello(ch, ch_len, c_pub)) return 0;
  size_t sh_len = build_server_hello(sh, s_rand, 0x1302, s_pub);
  if (!tls13_send_rec(c->fd, 22, sh, sh_len)) return 0;
  if (!gs_x25519_exec(x25519_elf, 0, s_priv, c_pub, shared)) return 0;

  derive_tls_keys(shared, ch, ch_len, sh, sh_len, &c->keys);

  /* Receive Client Finished (seq=0) */
  size_t rec_body = 0, pt_len = 0;
  if (!tls13_recv_rec(c->fd, &ct, rec + 5, sizeof(rec) - 5, &rec_body) || ct != 23) return 0;
  rec[0] = ct; rec[1] = 0x03; rec[2] = 0x03; put_u16(rec + 3, (uint16_t)rec_body);
  if (!tls13_open_record(c->keys.c_key, c->keys.c_iv, 0, rec, rec_body + 5, &inner_ct, pt, &pt_len)) return 0;
  uint8_t exp_c_vd[32], s_vd[32];
  hmac_sha256(c->keys.c_fin, 32, c->keys.tx_hash, 32, exp_c_vd);
  if (inner_ct != 22 || pt_len != 32 || gs_memcmp(pt, exp_c_vd, 32) != 0) return 0;

  /* Send Server Finished (seq=0) */
  hmac_sha256(c->keys.s_fin, 32, c->keys.tx_hash, 32, s_vd);
  size_t rlen = tls13_seal_record(c->keys.s_key, c->keys.s_iv, 0, 22, s_vd, 32, rec, sizeof(rec));
  if (rlen == 0 || !write_all(c->fd, rec, rlen)) return 0;

  c->tls_active = 1;
  c->tx_seq = 1;
  c->rx_seq = 1;
  c->rx_off = 0;
  c->rx_len = 0;
  return 1;
}

static int gs_conn_send(struct gs_mail_conn *c, const void *buf, size_t len, int is_server) {
  const uint8_t *p = (const uint8_t *)buf;
  if (!c->tls_active) return write_all(c->fd, p, len);
  while (len > 0) {
    size_t chunk = len > 1500u ? 1500u : len;
    uint8_t rec[2100];
    const uint8_t *key = is_server ? c->keys.s_key : c->keys.c_key;
    const uint8_t *iv  = is_server ? c->keys.s_iv  : c->keys.c_iv;
    size_t rlen = tls13_seal_record(key, iv, c->tx_seq++, 23, p, chunk, rec, sizeof(rec));
    if (rlen == 0) return 0;
    if (c->tamper_tx) { rec[rlen - 1] ^= 0xffu; c->tamper_tx = 0; }
    if (!write_all(c->fd, rec, rlen)) return 0;
    p += chunk;
    len -= chunk;
  }
  return 1;
}

static int gs_conn_fill_rx(struct gs_mail_conn *c, int is_server) {
  c->rx_off = 0;
  c->rx_len = 0;
  if (!c->tls_active) {
    long r = sys3(SYS_READ, c->fd, (long)c->rx_buf, sizeof(c->rx_buf));
    if (r <= 0) return 0;
    c->rx_len = (size_t)r;
    return 1;
  }
  uint8_t rec[2100], ct = 0, inner_ct = 0;
  size_t rec_body = 0, pt_len = 0;
  if (!tls13_recv_rec(c->fd, &ct, rec + 5, sizeof(rec) - 5, &rec_body) || ct != 23) return 0;
  rec[0] = ct; rec[1] = 0x03; rec[2] = 0x03; put_u16(rec + 3, (uint16_t)rec_body);
  const uint8_t *key = is_server ? c->keys.c_key : c->keys.s_key;
  const uint8_t *iv  = is_server ? c->keys.c_iv  : c->keys.s_iv;
  if (!tls13_open_record(key, iv, c->rx_seq++, rec, rec_body + 5, &inner_ct, c->rx_buf, &pt_len)) return 0;
  if (inner_ct != 23 || pt_len == 0 || pt_len > sizeof(c->rx_buf)) return 0;
  c->rx_len = pt_len;
  return 1;
}

/* Strict CRLF line reader: rejects bare LF, bare CR, NUL bytes, and lines > max_len */
static int gs_conn_read_crlf_line(struct gs_mail_conn *c, char *out, size_t max_len, int is_server) {
  size_t pos = 0;
  int saw_cr = 0;
  for (;;) {
    if (c->rx_off >= c->rx_len) {
      if (!gs_conn_fill_rx(c, is_server)) return 0;
    }
    uint8_t ch = c->rx_buf[c->rx_off++];
    if (ch == 0) return 0;
    if (saw_cr) {
      if (ch != '\n') return 0; /* bare CR rejected */
      out[pos] = '\0';
      return 1;
    }
    if (ch == '\r') { saw_cr = 1; continue; }
    if (ch == '\n') return 0;   /* bare LF rejected */
    if (pos + 1u >= max_len) return 0; /* length overflow rejected */
    out[pos++] = (char)ch;
  }
}

static int gs_conn_read_exact(struct gs_mail_conn *c, uint8_t *out, size_t n, int is_server) {
  size_t got = 0;
  while (got < n) {
    if (c->rx_off >= c->rx_len) {
      if (!gs_conn_fill_rx(c, is_server)) return 0;
    }
    size_t avail = c->rx_len - c->rx_off;
    size_t take = (n - got < avail) ? (n - got) : avail;
    gs_memcpy(out + got, c->rx_buf + c->rx_off, take);
    c->rx_off += take;
    got += take;
  }
  return 1;
}

#include "gs_mail_x509_verify.h"

/* Fail-closed TLS 1.3 client handshake with X.509 CA chain/SAN/expiry/AKI-SKI
 * and real Ed25519/ECDSA-P256/RSA-PSS CertificateVerify validation before
 * returning success (so SMTP AUTH / IMAP LOGIN can never be sent unverified).
 * Error codes in *out_err:
 *   0   = OK
 *   300 = key exchange / record failure
 *   301 = missing/invalid Certificate record
 *   302 = malformed Certificate handshake message
 *   303 = X.509 chain / CA trust / SAN / expiry / signature check failed
 *   304 = missing/invalid CertificateVerify record
 *   305 = malformed CertificateVerify message
 *   306 = CertificateVerify cryptographic signature check failed
 *   307 = Server Finished verification failed
 */
static int gs_conn_tls13_client_handshake_verified(struct gs_mail_conn *c, const char *sni,
                                                   const char *x25519_elf,
                                                   const uint8_t c_priv[32],
                                                   const uint8_t c_rand[32],
                                                   uint64_t now_unix,
                                                   int *out_err) {
  if (out_err) *out_err = 300;
  uint8_t c_pub[32], s_pub[32], shared[32];
  if (!gs_x25519_exec(x25519_elf, 1, c_priv, NULL, c_pub)) return 0;
  static uint8_t ch[384], sh[384], rec[8200], pt[8192];
  uint8_t ct = 0, inner_ct = 0;
  size_t ch_len = build_client_hello(ch, c_rand, c_pub, sni);
  if (!tls13_send_rec(c->fd, 22, ch, ch_len)) return 0;

  size_t sh_len = 0;
  if (!tls13_recv_rec(c->fd, &ct, sh, sizeof(sh), &sh_len) || ct != 22) return 0;
  uint16_t suite = 0;
  if (!parse_server_hello(sh, sh_len, &suite, s_pub)) return 0;
  if (!gs_x25519_exec(x25519_elf, 0, c_priv, s_pub, shared)) return 0;

  derive_tls_keys(shared, ch, ch_len, sh, sh_len, &c->keys);

  /* Receive encrypted Certificate (server seq=0) */
  size_t rec_body = 0, pt_len = 0;
  if (out_err) *out_err = 301;
  if (!tls13_recv_rec(c->fd, &ct, rec + 5, sizeof(rec) - 5, &rec_body) || ct != 23) return 0;
  rec[0] = ct; rec[1] = 0x03; rec[2] = 0x03; put_u16(rec + 3, (uint16_t)rec_body);
  if (!tls13_open_record(c->keys.s_key, c->keys.s_iv, 0, rec, rec_body + 5, &inner_ct, pt, &pt_len)) return 0;
  if (inner_ct != 22) return 0;

  if (out_err) *out_err = 302;
  const uint8_t *certs[8];
  size_t cert_lens[8];
  size_t cert_cnt = 0;
  if (!tls13_parse_cert_msg(pt, pt_len, certs, cert_lens, 8, &cert_cnt)) return 0;

  /* Keep Certificate bytes for transcript hash of CertificateVerify */
  static uint8_t cert_copy[8192];
  if (pt_len > sizeof(cert_copy)) return 0;
  gs_memcpy(cert_copy, pt, pt_len);
  size_t cert_copy_len = pt_len;

  if (out_err) *out_err = 303;
  const uint8_t *leaf_spki = NULL;
  size_t leaf_spki_len = 0;
  uint64_t check_time = (now_unix > 0) ? now_unix : gs_now_unix();
  if (!x509_verify_chain_ex(certs, cert_lens, cert_cnt, sni, check_time, &leaf_spki, &leaf_spki_len)) return 0;

  /* Receive encrypted CertificateVerify (server seq=1) */
  if (out_err) *out_err = 304;
  if (!tls13_recv_rec(c->fd, &ct, rec + 5, sizeof(rec) - 5, &rec_body) || ct != 23) return 0;
  rec[0] = ct; rec[1] = 0x03; rec[2] = 0x03; put_u16(rec + 3, (uint16_t)rec_body);
  if (!tls13_open_record(c->keys.s_key, c->keys.s_iv, 1, rec, rec_body + 5, &inner_ct, pt, &pt_len)) return 0;
  if (inner_ct != 22) return 0;

  if (out_err) *out_err = 305;
  uint16_t cv_scheme = 0;
  const uint8_t *cv_sig = NULL;
  size_t cv_sig_len = 0;
  if (!tls13_parse_cv_msg(pt, pt_len, &cv_scheme, &cv_sig, &cv_sig_len)) return 0;

  /* Transcript hash = SHA-256(CH || SH || Certificate) */
  static uint8_t th_buf[384 + 384 + 8192];
  size_t th_pos = 0;
  gs_memcpy(th_buf + th_pos, ch, ch_len); th_pos += ch_len;
  gs_memcpy(th_buf + th_pos, sh, sh_len); th_pos += sh_len;
  gs_memcpy(th_buf + th_pos, cert_copy, cert_copy_len); th_pos += cert_copy_len;
  uint8_t cv_th[32];
  sha256_once(th_buf, th_pos, cv_th);

  if (out_err) *out_err = 306;
  if (!gs_tls13_verify_cv(cv_scheme, leaf_spki, leaf_spki_len, cv_th, 32, cv_sig, cv_sig_len)) return 0;

  /* Receive Server Finished (server seq=2) */
  if (out_err) *out_err = 307;
  uint8_t c_vd[32], exp_s_vd[32];
  if (!tls13_recv_rec(c->fd, &ct, rec + 5, sizeof(rec) - 5, &rec_body) || ct != 23) return 0;
  rec[0] = ct; rec[1] = 0x03; rec[2] = 0x03; put_u16(rec + 3, (uint16_t)rec_body);
  if (!tls13_open_record(c->keys.s_key, c->keys.s_iv, 2, rec, rec_body + 5, &inner_ct, pt, &pt_len)) return 0;
  hmac_sha256(c->keys.s_fin, 32, c->keys.tx_hash, 32, exp_s_vd);
  if (inner_ct != 22 || pt_len != 32 || gs_memcmp(pt, exp_s_vd, 32) != 0) return 0;

  /* Send Client Finished (client seq=0) */
  hmac_sha256(c->keys.c_fin, 32, c->keys.tx_hash, 32, c_vd);
  size_t rlen = tls13_seal_record(c->keys.c_key, c->keys.c_iv, 0, 22, c_vd, 32, rec, sizeof(rec));
  if (rlen == 0 || !write_all(c->fd, rec, rlen)) return 0;

  c->tls_active = 1;
  c->tx_seq = 1;
  c->rx_seq = 3;
  c->rx_off = 0;
  c->rx_len = 0;
  if (out_err) *out_err = 0;
  return 1;
}

static int gs_conn_tls13_server_handshake_cert(struct gs_mail_conn *c, const char *x25519_elf,
                                               const uint8_t s_priv[32],
                                               const uint8_t s_rand[32],
                                               const uint8_t *certs[], const size_t cert_lens[], size_t cert_cnt,
                                               const uint8_t leaf_seed[32], const uint8_t leaf_pub[32]) {
  uint8_t s_pub[32], c_pub[32], shared[32];
  if (!gs_x25519_exec(x25519_elf, 1, s_priv, NULL, s_pub)) return 0;
  static uint8_t ch[384], sh[384], cert_msg[8192], cv_msg[256], rec[8200], pt[2048];
  uint8_t ct = 0, inner_ct = 0;
  size_t ch_len = 0;
  if (!tls13_recv_rec(c->fd, &ct, ch, sizeof(ch), &ch_len) || ct != 22) return 0;
  if (!parse_client_hello(ch, ch_len, c_pub)) return 0;
  size_t sh_len = build_server_hello(sh, s_rand, 0x1302, s_pub);
  if (!tls13_send_rec(c->fd, 22, sh, sh_len)) return 0;
  if (!gs_x25519_exec(x25519_elf, 0, s_priv, c_pub, shared)) return 0;

  derive_tls_keys(shared, ch, ch_len, sh, sh_len, &c->keys);

  /* Send Certificate (server seq=0) */
  size_t cm_len = tls13_build_cert_msg(cert_msg, sizeof(cert_msg), certs, cert_lens, cert_cnt);
  if (cm_len == 0) return 0;
  size_t rlen = tls13_seal_record(c->keys.s_key, c->keys.s_iv, 0, 22, cert_msg, cm_len, rec, sizeof(rec));
  if (rlen == 0 || !write_all(c->fd, rec, rlen)) return 0;

  /* Send CertificateVerify (server seq=1) signed with real Ed25519 */
  static uint8_t th_buf[384 + 384 + 8192];
  size_t th_pos = 0;
  gs_memcpy(th_buf + th_pos, ch, ch_len); th_pos += ch_len;
  gs_memcpy(th_buf + th_pos, sh, sh_len); th_pos += sh_len;
  gs_memcpy(th_buf + th_pos, cert_msg, cm_len); th_pos += cm_len;
  uint8_t cv_th[32], cv_content[160], cv_sig[64];
  sha256_once(th_buf, th_pos, cv_th);
  size_t content_len = gs_tls13_build_cv_content(cv_content, cv_th, 32);
  ed25519_sign(leaf_seed, leaf_pub, cv_content, content_len, cv_sig);
  size_t cvm_len = tls13_build_cv_msg(cv_msg, sizeof(cv_msg), TLS_SIG_ED25519, cv_sig, 64);
  if (cvm_len == 0) return 0;
  rlen = tls13_seal_record(c->keys.s_key, c->keys.s_iv, 1, 22, cv_msg, cvm_len, rec, sizeof(rec));
  if (rlen == 0 || !write_all(c->fd, rec, rlen)) return 0;

  /* Send Server Finished (server seq=2) */
  uint8_t s_vd[32], exp_c_vd[32];
  hmac_sha256(c->keys.s_fin, 32, c->keys.tx_hash, 32, s_vd);
  rlen = tls13_seal_record(c->keys.s_key, c->keys.s_iv, 2, 22, s_vd, 32, rec, sizeof(rec));
  if (rlen == 0 || !write_all(c->fd, rec, rlen)) return 0;

  /* Receive Client Finished (client seq=0) — client may close immediately on cert fail */
  size_t rec_body = 0, pt_len = 0;
  if (!tls13_recv_rec(c->fd, &ct, rec + 5, sizeof(rec) - 5, &rec_body) || ct != 23) return 0;
  rec[0] = ct; rec[1] = 0x03; rec[2] = 0x03; put_u16(rec + 3, (uint16_t)rec_body);
  if (!tls13_open_record(c->keys.c_key, c->keys.c_iv, 0, rec, rec_body + 5, &inner_ct, pt, &pt_len)) return 0;
  hmac_sha256(c->keys.c_fin, 32, c->keys.tx_hash, 32, exp_c_vd);
  if (inner_ct != 22 || pt_len != 32 || gs_memcmp(pt, exp_c_vd, 32) != 0) return 0;

  c->tls_active = 1;
  c->tx_seq = 3;
  c->rx_seq = 1;
  c->rx_off = 0;
  c->rx_len = 0;
  return 1;
}

static int gs_mail_verify_bundle_cli(const char *tag, const char *ca_path, const char *host, const char *chain_path) {
  struct ca_bundle_stats st = { 0, 0 };
  uint64_t now = gs_now_unix();
  int ok = gs_x509_verify_pem_chain_file(ca_path, host, chain_path, now, &st);
  gs_puts(1, tag);
  gs_puts(1, ok ? "=PASS ca_parsed=" : "=FAIL ca_parsed=");
  gs_print_u32(1, (uint32_t)st.parsed);
  gs_puts(1, " ca_true=");
  gs_print_u32(1, (uint32_t)st.ca_true);
  gs_puts(1, " host=");
  gs_puts(1, host);
  gs_puts(1, "\n");
  return ok ? 0 : 3;
}

/* Pure zero-libc Ed25519 X.509 cert chain builder for loopback tests:
 * case_id:
 *   0 = valid root -> intermediate -> leaf (matching SAN, valid expiry, valid AKI/SKI)
 *   1 = untrusted root (signed by different root not in trust bundle)
 *   2 = SAN mismatch (wrong.gs.local vs expected mail host)
 *   3 = expired leaf cert (notAfter 200101000000Z < 2026)
 *   4 = broken chain (missing intermediate cert)
 *   5 = tampered CertificateVerify signature / AKI mismatch
 */
static int gs_mail_cert_selftest_matrix(const char *proto_name, const char *x25519_elf, const char *san_host,
                                        uint32_t *out_pass, uint32_t *out_fail) {
  static const uint8_t root_seed[32] = { 0x11,0x22,0x33,0x44,0x55,0x66,0x77,0x88,0x11,0x22,0x33,0x44,0x55,0x66,0x77,0x88,
                                         0x11,0x22,0x33,0x44,0x55,0x66,0x77,0x88,0x11,0x22,0x33,0x44,0x55,0x66,0x77,0x88 };
  static const uint8_t rogue_seed[32]= { 0x99,0x88,0x77,0x66,0x55,0x44,0x33,0x22,0x99,0x88,0x77,0x66,0x55,0x44,0x33,0x22,
                                         0x99,0x88,0x77,0x66,0x55,0x44,0x33,0x22,0x99,0x88,0x77,0x66,0x55,0x44,0x33,0x22 };
  static const uint8_t inter_seed[32]= { 0xaa,0xbb,0xcc,0xdd,0xee,0xff,0x00,0x11,0xaa,0xbb,0xcc,0xdd,0xee,0xff,0x00,0x11,
                                         0xaa,0xbb,0xcc,0xdd,0xee,0xff,0x00,0x11,0xaa,0xbb,0xcc,0xdd,0xee,0xff,0x00,0x11 };
  static const uint8_t leaf_seed[32] = { 0x42,0x43,0x44,0x45,0x46,0x47,0x48,0x49,0x42,0x43,0x44,0x45,0x46,0x47,0x48,0x49,
                                         0x42,0x43,0x44,0x45,0x46,0x47,0x48,0x49,0x42,0x43,0x44,0x45,0x46,0x47,0x48,0x49 };
  uint8_t root_pub[32], rogue_pub[32], inter_pub[32], leaf_pub[32];
  ed25519_pubkey(root_seed, root_pub);
  ed25519_pubkey(rogue_seed, rogue_pub);
  ed25519_pubkey(inter_seed, inter_pub);
  ed25519_pubkey(leaf_seed, leaf_pub);

  static uint8_t root_der[1024], rogue_der[1024], inter_der[1024], leaf_ok[1024], leaf_bad_san[1024], leaf_exp[1024], leaf_bad_aki[1024];
  size_t root_len = build_x509_test_cert(root_der, "GS-Mail-Root", "GS-Mail-Root", NULL, "200101000000Z", "350101000000Z", 1, 1, 0xA1, 0, root_pub, root_seed, root_pub);
  size_t rogue_len = build_x509_test_cert(rogue_der, "Rogue-Root", "Rogue-Root", NULL, "200101000000Z", "350101000000Z", 1, 1, 0xB1, 0, rogue_pub, rogue_seed, rogue_pub);
  size_t inter_len = build_x509_test_cert(inter_der, "GS-Mail-Root", "GS-Mail-Inter", NULL, "200101000000Z", "350101000000Z", 1, 1, 0xC2, 0xA1, inter_pub, root_seed, root_pub);
  size_t leaf_ok_len = build_x509_test_cert(leaf_ok, "GS-Mail-Inter", san_host, san_host, "200101000000Z", "350101000000Z", 1, 0, 0xD3, 0xC2, leaf_pub, inter_seed, inter_pub);
  size_t leaf_bad_san_len = build_x509_test_cert(leaf_bad_san, "GS-Mail-Inter", "wrong.gs.local", "wrong.gs.local", "200101000000Z", "350101000000Z", 1, 0, 0xD3, 0xC2, leaf_pub, inter_seed, inter_pub);
  size_t leaf_exp_len = build_x509_test_cert(leaf_exp, "GS-Mail-Inter", san_host, san_host, "180101000000Z", "200101000000Z", 1, 0, 0xD3, 0xC2, leaf_pub, inter_seed, inter_pub);
  size_t leaf_bad_aki_len = build_x509_test_cert(leaf_bad_aki, "GS-Mail-Inter", san_host, san_host, "200101000000Z", "350101000000Z", 1, 0, 0xD3, 0xFF, leaf_pub, inter_seed, inter_pub);
  (void)rogue_len;

  static uint8_t c_priv[32] = { 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32 };
  static uint8_t s_priv[32] = { 32,31,30,29,28,27,26,25,24,23,22,21,20,19,18,17,16,15,14,13,12,11,10,9,8,7,6,5,4,3,2,1 };
  static uint8_t c_rand[32] = { 0xa1,0xa2,0xa3,0xa4,0xa5,0xa6,0xa7,0xa8,0xb1,0xb2,0xb3,0xb4,0xb5,0xb6,0xb7,0xb8,
                                0xc1,0xc2,0xc3,0xc4,0xc5,0xc6,0xc7,0xc8,0xd1,0xd2,0xd3,0xd4,0xd5,0xd6,0xd7,0xd8 };
  static uint8_t s_rand[32] = { 0x11,0x12,0x13,0x14,0x15,0x16,0x17,0x18,0x21,0x22,0x23,0x24,0x25,0x26,0x27,0x28,
                                0x31,0x32,0x33,0x34,0x35,0x36,0x37,0x38,0x41,0x42,0x43,0x44,0x45,0x46,0x47,0x48 };

  /* Load root_der into CA bundle */
  struct ca_bundle_stats st;
  uint64_t test_now = 1766680000ULL; /* 2025-12-25 UTC */

  int expect_ok[6] = { 1, 0, 0, 0, 0, 0 };
  for (int tc = 0; tc < 6; tc++) {
    int loaded = 0;
    if (tc == 1) {
      loaded = ca_bundle_load_mem(rogue_der, rogue_len, &st);
    } else {
      loaded = ca_bundle_load_mem(root_der, root_len, &st);
    }
    if (!loaded) { (*out_fail)++; continue; }

    const uint8_t *certs[2];
    size_t lens[2];
    size_t cnt = 2;
    if (tc == 0 || tc == 1) { certs[0] = leaf_ok; lens[0] = leaf_ok_len; certs[1] = inter_der; lens[1] = inter_len; }
    else if (tc == 2) { certs[0] = leaf_bad_san; lens[0] = leaf_bad_san_len; certs[1] = inter_der; lens[1] = inter_len; }
    else if (tc == 3) { certs[0] = leaf_exp; lens[0] = leaf_exp_len; certs[1] = inter_der; lens[1] = inter_len; }
    else if (tc == 4) { certs[0] = leaf_ok; lens[0] = leaf_ok_len; cnt = 1; }
    else { certs[0] = leaf_bad_aki; lens[0] = leaf_bad_aki_len; certs[1] = inter_der; lens[1] = inter_len; }

    uint16_t port = 0;
    int lfd = gs_tcp_listen_loopback(&port);
    if (lfd < 0) { (*out_fail)++; continue; }
    long pid = sys1(SYS_FORK, 0);
    if (pid < 0) { sys1(SYS_CLOSE, lfd); (*out_fail)++; continue; }
    if (pid == 0) {
      int cfd = (int)sys3(SYS_ACCEPT, lfd, 0, 0);
      if (cfd >= 0) {
        struct gs_mail_conn sc;
        gs_conn_init(&sc, cfd);
        int shs = gs_conn_tls13_server_handshake_cert(&sc, x25519_elf, s_priv, s_rand, certs, lens, cnt, leaf_seed, leaf_pub);
        if (shs && tc == 0) {
          /* Expect credential marker ONLY when cert verification succeeded */
          char line[128];
          int got_cred = gs_conn_read_crlf_line(&sc, line, sizeof(line), 1);
          if (!got_cred || !gs_eq_str(line, "CRED_SENT_OK")) { sys1(SYS_CLOSE, cfd); sys1(SYS_CLOSE, lfd); sys1(SYS_EXIT, 5); }
          gs_conn_send(&sc, "ACK_OK\r\n", 8, 1);
        }
        sys1(SYS_CLOSE, cfd);
      }
      sys1(SYS_CLOSE, lfd);
      sys1(SYS_EXIT, 0);
    }

    int fd = gs_tcp_connect(0x0100007fu, port);
    int hs_ok = 0, hs_err = -1, cred_acked = 0;
    if (fd >= 0) {
      struct gs_mail_conn cc;
      gs_conn_init(&cc, fd);
      hs_ok = gs_conn_tls13_client_handshake_verified(&cc, san_host, x25519_elf, c_priv, c_rand, test_now, &hs_err);
      if (hs_ok) {
        /* Only reachable after fail-closed X.509 + CertificateVerify PASS */
        if (gs_conn_send(&cc, "CRED_SENT_OK\r\n", 14, 0)) {
          char ack[64];
          if (gs_conn_read_crlf_line(&cc, ack, sizeof(ack), 0) && gs_eq_str(ack, "ACK_OK")) cred_acked = 1;
        }
      }
      sys1(SYS_CLOSE, fd);
    }
    sys1(SYS_CLOSE, lfd);
    int wstatus = 0;
    sys4(SYS_WAIT4, pid, (long)&wstatus, 0, 0);

    int ok = expect_ok[tc] ? (hs_ok && hs_err == 0 && cred_acked && wstatus == 0) : (!hs_ok && hs_err == 303 && !cred_acked);
    if (ok) (*out_pass)++; else (*out_fail)++;
    (void)proto_name;
  }
  return 1;
}

#endif /* GS_MAIL_TLS13_CORE_H */
