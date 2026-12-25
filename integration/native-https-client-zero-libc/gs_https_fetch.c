/* Standalone zero-libc freestanding x86-64 Unified HTTPS Fetcher.
 * Combines:
 *   - RFC 1035 DNS A-record query over raw UDP/53 (compression-loop protected)
 *   - RFC 5280 / RFC 6125 ASN.1 DER & X.509 Certificate parser (SAN, BasicConstraints, SKI/AKI, expiry)
 *   - Zero-libc PEM & DER CA Trust Bundle loader + X.509 chain verifier (fail-closed, no OpenSSL/libc)
 *   - Real pure-GS zero-libc X25519 ECDH binary invocation (x25519_protocol.elf) via raw syscalls
 *   - TLS 1.3 ClientHello/ServerHello + encrypted Certificate + Finished + HTTP/1.1 GET
 *   - FIPS 180-4 SHA-256, RFC 2104 HMAC-SHA256, RFC 5869/8446 HKDF, FIPS 197 AES-256-GCM
 *
 * Zero libc, zero OpenSSL, zero Python/Node at runtime.
 *
 * Modes:
 *   gs_https_fetch.elf --loopback-selftest <x25519_protocol.elf> [system_ca_bundle]
 *   gs_https_fetch.elf --verify-bundle <ca_bundle_path>
 *   gs_https_fetch.elf --verify-chain-stdin <ca_bundle_path> <hostname> <unix_epoch>
 *   gs_https_fetch.elf [--proxy <ip:port>] --fetch <dns_ip> <dns_port> <host> <tls_port> <path> <ca_bundle> <unix_epoch> <x25519_elf>
 *   (Also honors HTTPS_PROXY / https_proxy environment variable for --fetch, --fetch-ip, --probe-cert-ip.)
 *
 * Build:
 *   gcc -nostdlib -ffreestanding -O2 -static -fno-stack-protector \
 *       -o gs_https_fetch.elf gs_https_fetch.c
 */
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
#define SYS_RT_SIGACTION 13
#define SYS_CLOCK_GETTIME 228
#define SYS_GETRANDOM   318
#define SIGPIPE         13
#define CLOCK_MONOTONIC 1

#define O_RDONLY     0
#define AF_INET      2
#define SOCK_STREAM  1
#define SOCK_DGRAM   2
#define SOL_SOCKET   1
#define SO_REUSEADDR 2
#define SO_BINDTODEVICE 25
#define ERR_BINDTODEVICE 8
#define MAX_CUSTOM_HEADERS 16
#define MAX_IFNAME_LEN 15

static const char *g_bind_ifname = NULL;
static const char *g_custom_headers[MAX_CUSTOM_HEADERS];
static int g_custom_header_count = 0;
static int g_show_time_total = 0;

struct gs_timespec {
  int64_t tv_sec;
  int64_t tv_nsec;
};

static long sys2(long n, long a1, long a2);
static void write_u64(int fd, uint64_t v);
static uint64_t now_mono_ns(void) {
  struct gs_timespec ts;
  ts.tv_sec = 0; ts.tv_nsec = 0;
  if (sys2(SYS_CLOCK_GETTIME, CLOCK_MONOTONIC, (long)&ts) != 0) return 0;
  if (ts.tv_sec < 0 || ts.tv_nsec < 0) return 0;
  return (uint64_t)ts.tv_sec * 1000000000ULL + (uint64_t)ts.tv_nsec;
}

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

/* ---------- RFC 1035 DNS A-Record Query & Strict Parser ---------- */
static size_t dns_encode_qname(const char *host, uint8_t *out, size_t cap) {
  size_t len = gs_strlen(host);
  if (len == 0 || len > 253) return 0;
  size_t p = 0, i = 0;
  while (i < len) {
    size_t start = i;
    while (i < len && host[i] != '.') i++;
    size_t lab = i - start;
    if (lab == 0 || lab > 63 || p + 1 + lab + 1 > cap) return 0;
    out[p++] = (uint8_t)lab;
    gs_memcpy(out + p, host + start, lab);
    p += lab;
    if (i < len && host[i] == '.') i++;
  }
  if (p + 1 > cap) return 0;
  out[p++] = 0;
  return p;
}

static size_t dns_build_a_query(uint16_t txid, const char *host, uint8_t *pkt, size_t cap) {
  if (cap < 17) return 0;
  gs_memset(pkt, 0, 12);
  put_u16(pkt + 0, txid);
  put_u16(pkt + 2, 0x0100);
  put_u16(pkt + 4, 1);
  size_t qn = dns_encode_qname(host, pkt + 12, cap - 16);
  if (qn == 0) return 0;
  size_t p = 12 + qn;
  put_u16(pkt + p, 1); p += 2;
  put_u16(pkt + p, 1); p += 2;
  return p;
}

static int dns_skip_name(const uint8_t *pkt, size_t len, size_t off, size_t *out_next) {
  int hops = 0, jumped = 0; size_t cur = off;
  while (cur < len) {
    if (++hops > 32) return 0;
    uint8_t b = pkt[cur];
    if (b == 0) { if (!jumped) *out_next = cur + 1; return 1; }
    if ((b & 0xc0) == 0xc0) {
      if (cur + 1 >= len) return 0;
      uint16_t ptr = (uint16_t)(((uint16_t)(b & 0x3f) << 8) | pkt[cur + 1]);
      if (ptr >= len) return 0;
      if (!jumped) { *out_next = cur + 2; jumped = 1; }
      cur = ptr; continue;
    }
    if ((b & 0xc0) != 0) return 0;
    size_t lab = b;
    if (cur + 1 + lab > len) return 0;
    cur += 1 + lab;
  }
  return 0;
}

static int dns_parse_a_response(const uint8_t *pkt, size_t len, uint16_t expect_txid, uint8_t out_ip[4]) {
  if (len < 12 || get_u16(pkt + 0) != expect_txid) return 0;
  uint16_t flags = get_u16(pkt + 2);
  if ((flags & 0x8000) == 0 || (flags & 0x000f) != 0) return 0;
  uint16_t qd = get_u16(pkt + 4), an = get_u16(pkt + 6);
  if (an == 0) return 0;
  size_t p = 12;
  for (uint16_t i = 0; i < qd; i++) {
    if (!dns_skip_name(pkt, len, p, &p) || p + 4 > len) return 0;
    p += 4;
  }
  for (uint16_t i = 0; i < an; i++) {
    if (!dns_skip_name(pkt, len, p, &p) || p + 10 > len) return 0;
    uint16_t rtype = get_u16(pkt + p), rclass = get_u16(pkt + p + 2), rdlen = get_u16(pkt + p + 8);
    p += 10;
    if (p + rdlen > len) return 0;
    if (rtype == 1 && rclass == 1 && rdlen == 4) { gs_memcpy(out_ip, pkt + p, 4); return 1; }
    p += rdlen;
  }
  return 0;
}

static int dns_udp_query_a(uint32_t dns_ip_net, uint16_t port, uint16_t txid,
                           const char *host, uint8_t out_ip[4]) {
  uint8_t q[512], r[512];
  size_t qlen = dns_build_a_query(txid, host, q, sizeof(q));
  if (qlen == 0) return 0;
  int fd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_DGRAM, 0);
  if (fd < 0) return 0;
  struct gs_sockaddr_in sa; gs_memset(&sa, 0, sizeof(sa));
  sa.sin_family = AF_INET; sa.sin_port = htons16(port); sa.sin_addr = dns_ip_net;
  long s = sys6(SYS_SENDTO, fd, (long)q, (long)qlen, 0, (long)&sa, sizeof(sa));
  if (s != (long)qlen) { sys1(SYS_CLOSE, fd); return 0; }
  long n = sys6(SYS_RECVFROM, fd, (long)r, sizeof(r), 0, 0, 0);
  sys1(SYS_CLOSE, fd);
  if (n <= 0) return 0;
  return dns_parse_a_response(r, (size_t)n, txid, out_ip);
}

/* ---------- Pure Zero-Libc Base64 / PEM Decoder ---------- */
static int b64_val(uint8_t c) {
  if (c >= 'A' && c <= 'Z') return (int)(c - 'A');
  if (c >= 'a' && c <= 'z') return (int)(c - 'a' + 26);
  if (c >= '0' && c <= '9') return (int)(c - '0' + 52);
  if (c == '+') return 62;
  if (c == '/') return 63;
  return -1;
}

static int b64_decode_strict(const char *src, size_t slen, uint8_t *out, size_t cap, size_t *out_len) {
  uint32_t acc = 0; int bits = 0, pad = 0; size_t olen = 0;
  for (size_t i = 0; i < slen; i++) {
    uint8_t c = (uint8_t)src[i];
    if (c == ' ' || c == '\t' || c == '\r' || c == '\n') continue;
    if (c == '=') {
      pad++;
      if (pad > 2) return 0;
      continue;
    }
    if (pad > 0) return 0; /* data after padding invalid */
    int v = b64_val(c);
    if (v < 0) return 0;
    acc = (acc << 6) | (uint32_t)v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      if (olen >= cap) return 0;
      out[olen++] = (uint8_t)((acc >> bits) & 0xffu);
    }
  }
  if (pad == 1 && bits != 2) return 0;
  if (pad == 2 && bits != 4) return 0;
  if (pad == 0 && bits != 0) return 0;
  *out_len = olen;
  return 1;
}

/* ---------- Minimal ASN.1 DER / X.509 Parser & Chain Verifier ---------- */
struct der_tlv {
  uint8_t tag;
  const uint8_t *val;
  size_t vlen;
  size_t total_len;
};

static int der_read_tlv(const uint8_t *buf, size_t len, struct der_tlv *out) {
  if (len < 2) return 0;
  out->tag = buf[0];
  uint8_t lb = buf[1];
  size_t off = 2, vlen = 0;
  if ((lb & 0x80) == 0) vlen = lb;
  else {
    uint8_t nlen = (uint8_t)(lb & 0x7f);
    if (nlen == 0 || nlen > 4 || len < 2 + (size_t)nlen) return 0;
    for (uint8_t i = 0; i < nlen; i++) vlen = (vlen << 8) | buf[2 + i];
    off = 2 + nlen;
  }
  if (off + vlen > len || off + vlen < off) return 0;
  out->val = buf + off; out->vlen = vlen; out->total_len = off + vlen;
  return 1;
}

static int is_leap_year(int y) { return (y % 4 == 0 && y % 100 != 0) || (y % 400 == 0); }

static uint64_t ymdhms_to_unix(int y, int mo, int d, int hh, int mm, int ss) {
  static const int mdays[12] = { 31,28,31,30,31,30,31,31,30,31,30,31 };
  if (y < 1970 || mo < 1 || mo > 12 || d < 1 || hh > 23 || mm > 59 || ss > 59) return 0;
  int maxd = mdays[mo - 1] + ((mo == 2 && is_leap_year(y)) ? 1 : 0);
  if (d > maxd) return 0;
  uint64_t days = 0;
  for (int yr = 1970; yr < y; yr++) days += is_leap_year(yr) ? 366u : 365u;
  for (int m = 1; m < mo; m++) days += (uint64_t)(mdays[m - 1] + ((m == 2 && is_leap_year(y)) ? 1 : 0));
  days += (uint64_t)(d - 1);
  return days * 86400u + (uint64_t)hh * 3600u + (uint64_t)mm * 60u + (uint64_t)ss;
}

static int parse_2d(const uint8_t *p) {
  if (p[0] < '0' || p[0] > '9' || p[1] < '0' || p[1] > '9') return -1;
  return (p[0] - '0') * 10 + (p[1] - '0');
}

static int der_parse_time(const struct der_tlv *t, uint64_t *out_unix) {
  int y, mo, d, hh, mm, ss; const uint8_t *p = t->val;
  if (t->tag == 0x17 && t->vlen == 13 && p[12] == 'Z') {
    int yy = parse_2d(p); mo = parse_2d(p + 2); d = parse_2d(p + 4);
    hh = parse_2d(p + 6); mm = parse_2d(p + 8); ss = parse_2d(p + 10);
    if (yy < 0 || mo < 0 || d < 0 || hh < 0 || mm < 0 || ss < 0) return 0;
    y = (yy >= 50) ? (1900 + yy) : (2000 + yy);
  } else if (t->tag == 0x18 && t->vlen == 15 && p[14] == 'Z') {
    int yh = parse_2d(p), yl = parse_2d(p + 2);
    mo = parse_2d(p + 4); d = parse_2d(p + 6);
    hh = parse_2d(p + 8); mm = parse_2d(p + 10); ss = parse_2d(p + 12);
    if (yh < 0 || yl < 0 || mo < 0 || d < 0 || hh < 0 || mm < 0 || ss < 0) return 0;
    y = yh * 100 + yl;
  } else return 0;
  uint64_t u = ymdhms_to_unix(y, mo, d, hh, mm, ss);
  if (u == 0) return 0;
  *out_unix = u;
  return 1;
}

static int san_hostname_match(const char *pattern, size_t plen, const char *host, size_t hlen) {
  if (plen == 0 || hlen == 0) return 0;
  if (plen >= 2 && pattern[0] == '*' && pattern[1] == '.') {
    const char *suffix = pattern + 1;
    size_t slen = plen - 1;
    if (hlen <= slen) return 0;
    size_t prefix_len = hlen - slen;
    for (size_t i = 0; i < prefix_len; i++) if (host[i] == '.') return 0;
    return gs_strcaseeq_n(suffix, slen, host + prefix_len, slen);
  }
  return gs_strcaseeq_n(pattern, plen, host, hlen);
}

#include "gs_crypto_verify.h"
#include "gs_kat_vectors.h"

struct x509_info {
  uint8_t cert_hash[32];
  uint8_t issuer_hash[32];
  uint8_t subject_hash[32];
  uint8_t spki_hash[32];
  uint8_t ski[32];
  uint8_t ski_len;
  uint8_t aki[32];
  uint8_t aki_len;
  uint64_t not_before;
  uint64_t not_after;
  uint8_t has_bc;
  uint8_t is_ca;
  uint8_t san_matched;
  uint8_t sig_alg;
  uint8_t pub_alg;
  const uint8_t *tbs_ptr;
  size_t tbs_len;
  const uint8_t *spki_ptr;
  size_t spki_len;
  const uint8_t *sig_ptr;
  size_t sig_len;
  uint32_t ca_spki_off;
};

static int x509_parse_der(const uint8_t *der, size_t der_len, const char *match_host, struct x509_info *out) {
  gs_memset(out, 0, sizeof(*out));
  struct der_tlv cert, tbs, field, issuer, subject, spki, validity, nb, na;
  if (!der_read_tlv(der, der_len, &cert) || cert.tag != 0x30 || cert.total_len != der_len) return 0;
  if (!der_read_tlv(cert.val, cert.vlen, &tbs) || tbs.tag != 0x30) return 0;
  out->tbs_ptr = cert.val;
  out->tbs_len = tbs.total_len;

  /* Parse outer signatureAlgorithm and signatureValue (if present) */
  if (tbs.total_len < cert.vlen) {
    struct der_tlv sig_alg_tlv, sig_bs;
    if (!der_read_tlv(cert.val + tbs.total_len, cert.vlen - tbs.total_len, &sig_alg_tlv) || sig_alg_tlv.tag != 0x30)
      return 0;
    out->sig_alg = (uint8_t)gs_parse_alg_id_sig(&sig_alg_tlv);
    size_t sig_off = tbs.total_len + sig_alg_tlv.total_len;
    if (sig_off >= cert.vlen) return 0;
    if (!der_read_tlv(cert.val + sig_off, cert.vlen - sig_off, &sig_bs) || sig_bs.tag != 0x03 || sig_bs.vlen < 1 || sig_bs.val[0] != 0x00)
      return 0;
    out->sig_ptr = sig_bs.val + 1;
    out->sig_len = sig_bs.vlen - 1;
  }

  sha256_once(der, der_len, out->cert_hash);

  size_t p = 0;
  if (!der_read_tlv(tbs.val + p, tbs.vlen - p, &field)) return 0;
  if (field.tag == 0xa0) {
    p += field.total_len;
    if (!der_read_tlv(tbs.val + p, tbs.vlen - p, &field)) return 0;
  }
  if (field.tag != 0x02) return 0; p += field.total_len;
  if (!der_read_tlv(tbs.val + p, tbs.vlen - p, &field) || field.tag != 0x30) return 0; p += field.total_len;
  if (!der_read_tlv(tbs.val + p, tbs.vlen - p, &issuer) || issuer.tag != 0x30) return 0; p += issuer.total_len;
  sha256_once(tbs.val + p - issuer.total_len, issuer.total_len, out->issuer_hash);

  if (!der_read_tlv(tbs.val + p, tbs.vlen - p, &validity) || validity.tag != 0x30) return 0; p += validity.total_len;
  if (!der_read_tlv(validity.val, validity.vlen, &nb)) return 0;
  if (!der_read_tlv(validity.val + nb.total_len, validity.vlen - nb.total_len, &na)) return 0;
  if (!der_parse_time(&nb, &out->not_before) || !der_parse_time(&na, &out->not_after)) return 0;

  if (!der_read_tlv(tbs.val + p, tbs.vlen - p, &subject) || subject.tag != 0x30) return 0; p += subject.total_len;
  sha256_once(tbs.val + p - subject.total_len, subject.total_len, out->subject_hash);

  if (!der_read_tlv(tbs.val + p, tbs.vlen - p, &spki) || spki.tag != 0x30) return 0;
  out->spki_ptr = tbs.val + p;
  out->spki_len = spki.total_len;
  p += spki.total_len;
  sha256_once(out->spki_ptr, out->spki_len, out->spki_hash);

  size_t hlen = match_host ? gs_strlen(match_host) : 0;
  while (p < tbs.vlen) {
    struct der_tlv exts_wrap, exts, ext, oid, oct, next;
    if (!der_read_tlv(tbs.val + p, tbs.vlen - p, &exts_wrap)) return 0;
    p += exts_wrap.total_len;
    if (exts_wrap.tag == 0xa3) {
      if (!der_read_tlv(exts_wrap.val, exts_wrap.vlen, &exts) || exts.tag != 0x30) return 0;
      size_t ep = 0;
      while (ep < exts.vlen) {
        if (!der_read_tlv(exts.val + ep, exts.vlen - ep, &ext) || ext.tag != 0x30) return 0;
        ep += ext.total_len;
        if (!der_read_tlv(ext.val, ext.vlen, &oid) || oid.tag != 0x06) return 0;
        if (oid.vlen != 3 || oid.val[0] != 0x55 || oid.val[1] != 0x1d) continue;
        size_t sp = oid.total_len;
        if (!der_read_tlv(ext.val + sp, ext.vlen - sp, &next)) return 0;
        if (next.tag == 0x01) {
          sp += next.total_len;
          if (!der_read_tlv(ext.val + sp, ext.vlen - sp, &oct)) return 0;
        } else oct = next;
        if (oct.tag != 0x04) return 0;

        if (oid.val[2] == 0x11 && hlen > 0) { /* SAN 2.5.29.17 */
          struct der_tlv san_seq, gn;
          if (!der_read_tlv(oct.val, oct.vlen, &san_seq) || san_seq.tag != 0x30) return 0;
          size_t gp = 0;
          while (gp < san_seq.vlen) {
            if (!der_read_tlv(san_seq.val + gp, san_seq.vlen - gp, &gn)) return 0;
            gp += gn.total_len;
            if (gn.tag == 0x82 && san_hostname_match((const char *)gn.val, gn.vlen, match_host, hlen))
              out->san_matched = 1;
          }
        } else if (oid.val[2] == 0x13) { /* BasicConstraints 2.5.29.19 */
          struct der_tlv bc_seq, ca_bool;
          if (!der_read_tlv(oct.val, oct.vlen, &bc_seq) || bc_seq.tag != 0x30) return 0;
          out->has_bc = 1;
          out->is_ca = 0;
          if (bc_seq.vlen > 0 && der_read_tlv(bc_seq.val, bc_seq.vlen, &ca_bool) && ca_bool.tag == 0x01 && ca_bool.vlen == 1) {
            out->is_ca = ca_bool.val[0] ? 1 : 0;
          }
        } else if (oid.val[2] == 0x0e) { /* SubjectKeyIdentifier 2.5.29.14 */
          struct der_tlv ski_oct;
          if (der_read_tlv(oct.val, oct.vlen, &ski_oct) && ski_oct.tag == 0x04 && ski_oct.vlen > 0 && ski_oct.vlen <= 32) {
            gs_memcpy(out->ski, ski_oct.val, ski_oct.vlen);
            out->ski_len = (uint8_t)ski_oct.vlen;
          }
        } else if (oid.val[2] == 0x23) { /* AuthorityKeyIdentifier 2.5.29.35 */
          struct der_tlv aki_seq, aki_item;
          if (der_read_tlv(oct.val, oct.vlen, &aki_seq) && aki_seq.tag == 0x30) {
            size_t ap = 0;
            while (ap < aki_seq.vlen) {
              if (!der_read_tlv(aki_seq.val + ap, aki_seq.vlen - ap, &aki_item)) break;
              ap += aki_item.total_len;
              if (aki_item.tag == 0x80 && aki_item.vlen > 0 && aki_item.vlen <= 32) {
                gs_memcpy(out->aki, aki_item.val, aki_item.vlen);
                out->aki_len = (uint8_t)aki_item.vlen;
              }
            }
          }
        }
      }
    }
  }
  return 1;
}

/* ---------- Zero-Libc CA Trust Bundle (PEM & DER) ---------- */
#define MAX_BUNDLE_RAW  524288
#define MAX_CA_CERTS    512
#define MAX_DER_TMP     16384
#define MAX_CA_SPKI_POOL 163840

static uint8_t g_bundle_raw[MAX_BUNDLE_RAW];
static uint8_t g_der_tmp[MAX_DER_TMP];
static uint8_t g_ca_spki_pool[MAX_CA_SPKI_POOL];
static size_t g_ca_spki_used = 0;
static struct x509_info g_ca_certs[MAX_CA_CERTS];
static size_t g_ca_count = 0;

struct ca_bundle_stats {
  size_t parsed;
  size_t ca_true;
};

static int ca_bundle_add_der(const uint8_t *der, size_t dlen, struct ca_bundle_stats *st) {
  if (g_ca_count >= MAX_CA_CERTS) return 0;
  struct x509_info info;
  if (!x509_parse_der(der, dlen, NULL, &info)) return 0;
  if (info.spki_ptr && info.spki_len > 0) {
    if (g_ca_spki_used + info.spki_len > MAX_CA_SPKI_POOL) return 0;
    gs_memcpy(g_ca_spki_pool + g_ca_spki_used, info.spki_ptr, info.spki_len);
    info.spki_ptr = g_ca_spki_pool + g_ca_spki_used;
    info.ca_spki_off = (uint32_t)g_ca_spki_used;
    g_ca_spki_used += info.spki_len;
  }
  g_ca_certs[g_ca_count++] = info;
  st->parsed++;
  if (!info.has_bc || info.is_ca) st->ca_true++;
  return 1;
}

static int ca_bundle_load_mem(const uint8_t *data, size_t len, struct ca_bundle_stats *st) {
  g_ca_count = 0;
  g_ca_spki_used = 0;
  st->parsed = 0;
  st->ca_true = 0;
  if (len == 0) return 0;

  const char *BEGIN_TAG = "-----BEGIN CERTIFICATE-----";
  const char *END_TAG   = "-----END CERTIFICATE-----";
  size_t blen = gs_strlen(BEGIN_TAG);
  size_t elen = gs_strlen(END_TAG);

  int saw_pem = 0;
  size_t i = 0;
  while (i < len) {
    if (gs_memeq_prefix((const char *)(data + i), len - i, BEGIN_TAG)) {
      saw_pem = 1;
      size_t start = i + blen;
      size_t end = start;
      while (end < len && !gs_memeq_prefix((const char *)(data + end), len - end, END_TAG)) end++;
      if (end >= len) return 0; /* unclosed PEM block -> fail-closed */
      size_t der_len = 0;
      if (!b64_decode_strict((const char *)(data + start), end - start, g_der_tmp, MAX_DER_TMP, &der_len))
        return 0; /* malformed Base64 -> fail-closed */
      if (!ca_bundle_add_der(g_der_tmp, der_len, st)) return 0;
      i = end + elen;
    } else {
      i++;
    }
  }
  if (saw_pem) return st->parsed > 0 ? 1 : 0;

  /* Raw concatenated DER fallback */
  size_t off = 0;
  while (off < len) {
    struct der_tlv t;
    if (!der_read_tlv(data + off, len - off, &t) || t.tag != 0x30) return 0;
    if (!ca_bundle_add_der(data + off, t.total_len, st)) return 0;
    off += t.total_len;
  }
  return st->parsed > 0 ? 1 : 0;
}

static int read_file_all(const char *path, uint8_t *buf, size_t cap, size_t *out_len) {
  int fd = (int)sys3(SYS_OPEN, (long)path, O_RDONLY, 0);
  if (fd < 0) return 0;
  size_t off = 0;
  while (off < cap) {
    long n = sys3(SYS_READ, fd, (long)(buf + off), (long)(cap - off));
    if (n < 0) { sys1(SYS_CLOSE, fd); return 0; }
    if (n == 0) break;
    off += (size_t)n;
  }
  /* Reject truncated read if file exceeds cap */
  if (off == cap) {
    uint8_t extra;
    long n = sys3(SYS_READ, fd, (long)&extra, 1);
    if (n > 0) { sys1(SYS_CLOSE, fd); return 0; }
  }
  sys1(SYS_CLOSE, fd);
  *out_len = off;
  return 1;
}

static int ca_bundle_load_file(const char *path, struct ca_bundle_stats *st) {
  size_t len = 0;
  if (!read_file_all(path, g_bundle_raw, MAX_BUNDLE_RAW, &len)) return 0;
  return ca_bundle_load_mem(g_bundle_raw, len, st);
}

static int issuer_matches_ca(const struct x509_info *child, const struct x509_info *issuer) {
  if (gs_memcmp(child->issuer_hash, issuer->subject_hash, 32) != 0) return 0;
  if (child->aki_len > 0 && issuer->ski_len > 0) {
    if (child->aki_len != issuer->ski_len || gs_memcmp(child->aki, issuer->ski, child->aki_len) != 0)
      return 0;
  }
  return 1;
}

static int x509_verify_cert_sig(const struct x509_info *child, const struct x509_info *issuer) {
  if (!child->tbs_ptr || child->tbs_len == 0) return 0;
  if (!child->sig_ptr || child->sig_len == 0) return 0;
  if (!issuer->spki_ptr || issuer->spki_len == 0) return 0;
  return gs_verify_sig_with_spki(child->sig_alg,
                                 issuer->spki_ptr, issuer->spki_len,
                                 child->tbs_ptr, child->tbs_len,
                                 child->sig_ptr, child->sig_len);
}

/* Verifies chain[0]=leaf, chain[1..n-1]=intermediates against g_ca_certs, hostname, now_unix,
 * AND real cryptographic signatures at every link up to the trusted root CA. */
static int x509_verify_chain_ex(const uint8_t *certs[], const size_t lens[], size_t count,
                                const char *host, uint64_t now_unix,
                                const uint8_t **out_leaf_spki, size_t *out_leaf_spki_len) {
  if (count == 0 || count > 8 || g_ca_count == 0) return 0;
  struct x509_info parsed[8];
  if (!x509_parse_der(certs[0], lens[0], host, &parsed[0])) return 0;
  if (!parsed[0].san_matched) return 0;
  if (now_unix < parsed[0].not_before || now_unix > parsed[0].not_after) return 0;
  if (out_leaf_spki) *out_leaf_spki = parsed[0].spki_ptr;
  if (out_leaf_spki_len) *out_leaf_spki_len = parsed[0].spki_len;

  /* Direct pinned match against bundle (still requires valid self-signature if present) */
  for (size_t j = 0; j < g_ca_count; j++) {
    if (gs_memcmp(parsed[0].cert_hash, g_ca_certs[j].cert_hash, 32) == 0) {
      return x509_verify_cert_sig(&parsed[0], &g_ca_certs[j]);
    }
  }

  /* Validate intermediate chain links + real cryptographic signatures.
   * Per RFC 5280, stop cleanly if an earlier link is already signed by a trusted root
   * in g_ca_certs (handles cross-signed root certificates appended by CDNs). */
  for (size_t i = 1; i < count; i++) {
    for (size_t j = 0; j < g_ca_count; j++) {
      const struct x509_info *root = &g_ca_certs[j];
      if (now_unix < root->not_before || now_unix > root->not_after) continue;
      if (root->has_bc && !root->is_ca) continue;
      if (issuer_matches_ca(&parsed[i - 1], root) && x509_verify_cert_sig(&parsed[i - 1], root)) return 1;
    }
    if (!x509_parse_der(certs[i], lens[i], NULL, &parsed[i])) return 0;
    if (now_unix < parsed[i].not_before || now_unix > parsed[i].not_after) return 0;
    if (!parsed[i].has_bc || !parsed[i].is_ca) return 0;
    if (!issuer_matches_ca(&parsed[i - 1], &parsed[i])) return 0;
    if (!x509_verify_cert_sig(&parsed[i - 1], &parsed[i])) return 0;
  }

  /* Anchor top of chain in trusted CA bundle + real cryptographic signature */
  const struct x509_info *top = &parsed[count - 1];
  for (size_t j = 0; j < g_ca_count; j++) {
    const struct x509_info *root = &g_ca_certs[j];
    if (now_unix < root->not_before || now_unix > root->not_after) continue;
    if (root->has_bc && !root->is_ca) continue;
    if (issuer_matches_ca(top, root) && x509_verify_cert_sig(top, root)) return 1;
  }
  return 0;
}

static int x509_verify_chain(const uint8_t *certs[], const size_t lens[], size_t count,
                             const char *host, uint64_t now_unix) {
  return x509_verify_chain_ex(certs, lens, count, host, now_unix, NULL, NULL);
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

/* ---------- Streaming SHA-384, HMAC-SHA384 & HKDF-SHA384 (RFC 8446 0x1302) ---------- */
struct gs_sha384_ctx {
  uint64_t st[8];
  uint8_t  buf[128];
  size_t   buf_len;
  uint64_t total_len;
};

static void sha384_init(struct gs_sha384_ctx *c) {
  static const uint64_t IV[8] = {
    0xcbbb9d5dc1059ed8ULL,0x629a292a367cd507ULL,0x9159015a3070dd17ULL,0x152fecd8f70e5939ULL,
    0x67332667ffc00b31ULL,0x8eb44a8768581511ULL,0xdb0c2e0d64f98fa7ULL,0x47b5481dbefa4fa4ULL
  };
  for (int i = 0; i < 8; i++) c->st[i] = IV[i];
  c->buf_len = 0;
  c->total_len = 0;
}

static void sha384_update(struct gs_sha384_ctx *c, const uint8_t *data, size_t len) {
  c->total_len += len;
  size_t off = 0;
  if (c->buf_len > 0) {
    size_t take = 128 - c->buf_len;
    if (take > len) take = len;
    gs_memcpy(c->buf + c->buf_len, data, take);
    c->buf_len += take;
    off += take;
    if (c->buf_len == 128) {
      sha512_block(c->st, c->buf);
      c->buf_len = 0;
    }
  }
  while (len - off >= 128) {
    sha512_block(c->st, data + off);
    off += 128;
  }
  if (off < len) {
    gs_memcpy(c->buf, data + off, len - off);
    c->buf_len = len - off;
  }
}

static void sha384_final(const struct gs_sha384_ctx *in, uint8_t out[48]) {
  struct gs_sha384_ctx c = *in;
  uint64_t total_bits_lo = c.total_len * 8;
  uint64_t total_bits_hi = c.total_len >> 61;
  uint8_t tail[256];
  gs_memset(tail, 0, sizeof(tail));
  if (c.buf_len) gs_memcpy(tail, c.buf, c.buf_len);
  tail[c.buf_len] = 0x80;
  size_t total_tail = (c.buf_len + 1 + 16 <= 128) ? 128 : 256;
  for (int i = 0; i < 8; i++) {
    tail[total_tail - 16 + i] = (uint8_t)(total_bits_hi >> (56 - i * 8));
    tail[total_tail - 8  + i] = (uint8_t)(total_bits_lo >> (56 - i * 8));
  }
  sha512_block(c.st, tail);
  if (total_tail == 256) sha512_block(c.st, tail + 128);
  for (int i = 0; i < 6; i++) {
    for (int j = 0; j < 8; j++) out[i * 8 + j] = (uint8_t)(c.st[i] >> (56 - j * 8));
  }
}

static void hmac_sha384(const uint8_t *key, size_t klen, const uint8_t *msg, size_t mlen, uint8_t out[48]) {
  uint8_t kb[128], ipad[128], opad[128], ih[48];
  gs_memset(kb, 0, 128);
  if (klen > 128) sha384_once(key, klen, kb);
  else if (klen > 0) gs_memcpy(kb, key, klen);
  for (int i = 0; i < 128; i++) { ipad[i] = (uint8_t)(kb[i] ^ 0x36); opad[i] = (uint8_t)(kb[i] ^ 0x5c); }
  struct gs_sha384_ctx c;
  sha384_init(&c); sha384_update(&c, ipad, 128); if (mlen) sha384_update(&c, msg, mlen); sha384_final(&c, ih);
  sha384_init(&c); sha384_update(&c, opad, 128); sha384_update(&c, ih, 48); sha384_final(&c, out);
}

static void hkdf_extract_384(const uint8_t *salt, size_t slen, const uint8_t *ikm, size_t ilen, uint8_t prk[48]) {
  uint8_t zero48[48]; gs_memset(zero48, 0, 48);
  hmac_sha384(salt ? salt : zero48, salt ? slen : 48, ikm, ilen, prk);
}

static void hkdf_expand_label_384(const uint8_t secret[48], const char *label,
                                  const uint8_t *ctx, size_t ctx_len, uint8_t *out, size_t out_len) {
  uint8_t info[320], t[48], prev[48];
  size_t ll = gs_strlen(label), p = 0, out_off = 0;
  uint8_t counter = 1;
  put_u16(info + p, (uint16_t)out_len); p += 2;
  info[p++] = (uint8_t)(6 + ll);
  gs_memcpy(info + p, "tls13 ", 6); p += 6;
  gs_memcpy(info + p, label, ll); p += ll;
  info[p++] = (uint8_t)ctx_len;
  if (ctx_len > 0) { gs_memcpy(info + p, ctx, ctx_len); p += ctx_len; }
  while (out_off < out_len) {
    uint8_t in[384]; size_t ip = 0;
    if (counter > 1) { gs_memcpy(in, prev, 48); ip = 48; }
    gs_memcpy(in + ip, info, p); ip += p;
    in[ip++] = counter++;
    hmac_sha384(secret, 48, in, ip, t);
    gs_memcpy(prev, t, 48);
    size_t n = (out_len - out_off > 48) ? 48 : (out_len - out_off);
    gs_memcpy(out + out_off, t, n);
    out_off += n;
  }
}

/* ---------- TLS 1.3 Framing, Record Layer & Key Schedule ---------- */
#define TLS13_MAX_PT    16384u
#define TLS13_MAX_INNER 16640u
#define TLS13_MAX_CT    16640u
#define ERR_TLS_ALERT_ENC   31
#define ERR_TLS_ALERT_PLAIN 32
#define ERR_TLS_HRR         33
#define ERR_TLS_CCS_BAD     34
#define ERR_TLS_HS_OVERFLOW 35
#define ERR_TLS_BAD_MSG     36

static uint8_t g_last_alert_level = 0;
static uint8_t g_last_alert_desc  = 0;
static uint8_t g_tls_inner_tmp[TLS13_MAX_INNER];
static uint8_t g_tls_rec_buf[TLS13_MAX_CT + 5];
static uint8_t g_tls_pt_buf[TLS13_MAX_INNER];
static uint8_t g_tls_hs_buf[32768];

static void tls13_make_nonce(const uint8_t iv[12], uint64_t seq, uint8_t nonce[12]) {
  gs_memcpy(nonce, iv, 12);
  for (int i = 0; i < 8; i++) nonce[11 - i] ^= (uint8_t)((seq >> (i * 8)) & 0xffu);
}

static size_t tls13_seal_record(const uint8_t key[32], const uint8_t iv[12], uint64_t seq,
                                uint8_t inner_ct, const uint8_t *pt, size_t plen,
                                uint8_t *out_rec, size_t out_cap) {
  size_t inner_len = plen + 1, ct_len = inner_len + 16;
  if (inner_len > TLS13_MAX_INNER || 5 + ct_len > out_cap) return 0;
  if (plen > 0) gs_memcpy(g_tls_inner_tmp, pt, plen);
  g_tls_inner_tmp[plen] = inner_ct;
  out_rec[0] = 0x17; out_rec[1] = 0x03; out_rec[2] = 0x03; put_u16(out_rec + 3, (uint16_t)ct_len);
  uint8_t nonce[12]; tls13_make_nonce(iv, seq, nonce);
  aes256_gcm_seal(key, nonce, out_rec, 5, g_tls_inner_tmp, inner_len, out_rec + 5, out_rec + 5 + inner_len);
  return 5 + ct_len;
}

static int tls13_open_record(const uint8_t key[32], const uint8_t iv[12], uint64_t seq,
                             const uint8_t *rec, size_t rec_len,
                             uint8_t *out_ct, uint8_t *out_pt, size_t *out_plen) {
  if (rec_len < 22 || rec[0] != 0x17 || rec[1] != 0x03) return 0;
  size_t declared = get_u16(rec + 3);
  if (declared + 5 != rec_len || declared > TLS13_MAX_CT) return 0;
  size_t inner_len = declared - 16;
  if (inner_len == 0 || inner_len > TLS13_MAX_INNER) return 0;
  uint8_t nonce[12];
  tls13_make_nonce(iv, seq, nonce);
  if (!aes256_gcm_open(key, nonce, rec, 5, rec + 5, inner_len, rec + 5 + inner_len, g_tls_inner_tmp)) return 0;
  size_t end = inner_len;
  while (end > 0 && g_tls_inner_tmp[end - 1] == 0) end--;
  if (end == 0) return 0;
  *out_ct = g_tls_inner_tmp[end - 1];
  *out_plen = end - 1;
  if (end - 1 > 0) gs_memcpy(out_pt, g_tls_inner_tmp, end - 1);
  return 1;
}

static int tls13_send_rec(int fd, uint8_t ct, const uint8_t *body, size_t len) {
  uint8_t hdr[5]; hdr[0] = ct; hdr[1] = 0x03; hdr[2] = 0x03; put_u16(hdr + 3, (uint16_t)len);
  return write_all(fd, hdr, 5) && write_all(fd, body, len);
}

static int tls13_recv_rec(int fd, uint8_t *out_ct, uint8_t *buf, size_t cap, size_t *out_len) {
  uint8_t hdr[5];
  if (!read_exact(fd, hdr, 5) || hdr[1] != 0x03) return 0;
  size_t len = get_u16(hdr + 3);
  if (len == 0 || len > cap || len > TLS13_MAX_CT || !read_exact(fd, buf, len)) return 0;
  *out_ct = hdr[0]; *out_len = len;
  return 1;
}

/* Receive next non-CCS TLS 1.3 record.
 * Skips up to 8 RFC 8446 D.4 middlebox-compatibility ChangeCipherSpec (ct=20, len=1, body=0x01).
 * Returns: 1=ok, 0=io/framing error, -1=malformed CCS, -2=plaintext alert (saved in g_last_alert_*). */
static int tls13_recv_rec_skip_ccs(int fd, uint8_t *out_ct, uint8_t *buf, size_t cap, size_t *out_len) {
  for (int skipped = 0; skipped < 8; skipped++) {
    if (!tls13_recv_rec(fd, out_ct, buf, cap, out_len)) return 0;
    if (*out_ct == 20) {
      if (*out_len != 1 || buf[0] != 0x01) return -1;
      continue;
    }
    if (*out_ct == 21) {
      if (*out_len >= 2) { g_last_alert_level = buf[0]; g_last_alert_desc = buf[1]; }
      else { g_last_alert_level = 0; g_last_alert_desc = 0; }
      return -2;
    }
    return 1;
  }
  return -1;
}

/* TLS 1.3 Handshake Certificate (type=11) message build/parse */
static size_t tls13_build_cert_msg(uint8_t *out, size_t cap, const uint8_t *certs[], const size_t lens[], size_t count) {
  size_t p = 4;
  if (p + 4 > cap) return 0;
  out[p++] = 0; /* certificate_request_context len = 0 */
  size_t list_len_pos = p; p += 3;
  size_t list_bytes = 0;
  for (size_t i = 0; i < count; i++) {
    if (p + 3 + lens[i] + 2 > cap) return 0;
    put_u24(out + p, (uint32_t)lens[i]); p += 3;
    gs_memcpy(out + p, certs[i], lens[i]); p += lens[i];
    put_u16(out + p, 0); p += 2; /* empty extensions */
    list_bytes += 3 + lens[i] + 2;
  }
  put_u24(out + list_len_pos, (uint32_t)list_bytes);
  out[0] = 11;
  put_u24(out + 1, (uint32_t)(p - 4));
  return p;
}

static int tls13_parse_cert_msg(const uint8_t *msg, size_t len,
                                const uint8_t *out_certs[], size_t out_lens[], size_t max_certs, size_t *out_count) {
  if (len < 8 || msg[0] != 11 || get_u24(msg + 1) + 4 != len) return 0;
  size_t p = 4;
  uint8_t ctx_len = msg[p++];
  if (p + ctx_len + 3 > len) return 0;
  p += ctx_len;
  uint32_t list_len = get_u24(msg + p); p += 3;
  if (p + list_len != len) return 0;
  size_t cnt = 0;
  while (p < len) {
    if (cnt >= max_certs || p + 3 > len) return 0;
    uint32_t clen = get_u24(msg + p); p += 3;
    if (clen == 0 || p + clen + 2 > len) return 0;
    out_certs[cnt] = msg + p;
    out_lens[cnt] = clen;
    cnt++;
    p += clen;
    uint16_t ext_len = get_u16(msg + p); p += 2;
    if (p + ext_len > len) return 0;
    p += ext_len;
  }
  *out_count = cnt;
  return cnt > 0 ? 1 : 0;
}

/* TLS 1.3 Handshake Type 15: CertificateVerify (RFC 8446 4.4.3) */
static size_t tls13_build_cv_msg(uint8_t *out, size_t cap, uint16_t scheme,
                                 const uint8_t *sig, size_t sig_len) {
  size_t body = 2 + 2 + sig_len;
  if (4 + body > cap || sig_len > 1024) return 0;
  out[0] = 15;
  put_u24(out + 1, (uint32_t)body);
  put_u16(out + 4, scheme);
  put_u16(out + 6, (uint16_t)sig_len);
  gs_memcpy(out + 8, sig, sig_len);
  return 4 + body;
}

static int tls13_parse_cv_msg(const uint8_t *msg, size_t len,
                              uint16_t *out_scheme, const uint8_t **out_sig, size_t *out_sig_len) {
  if (len < 8 || msg[0] != 15) return 0;
  uint32_t body = get_u24(msg + 1);
  if (4 + body != len || body < 4) return 0;
  uint16_t scheme = get_u16(msg + 4);
  uint16_t slen = get_u16(msg + 6);
  if (4 + (size_t)slen != body || slen == 0) return 0;
  *out_scheme = scheme;
  *out_sig = msg + 8;
  *out_sig_len = slen;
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

static size_t build_http_get(char *out, const char *host, const char *path) {
  size_t p = 0;
  const char *a = "GET ", *b = " HTTP/1.1\r\nHost: ", *c = "\r\nConnection: close\r\n\r\n";
  size_t la = gs_strlen(a), lp = gs_strlen(path), lb = gs_strlen(b), lh = gs_strlen(host), lc = gs_strlen(c);
  gs_memcpy(out + p, a, la); p += la; gs_memcpy(out + p, path, lp); p += lp;
  gs_memcpy(out + p, b, lb); p += lb; gs_memcpy(out + p, host, lh); p += lh;
  gs_memcpy(out + p, c, lc); p += lc;
  return p;
}

/* Unified TLS 1.3 client with mandatory encrypted Certificate + CA bundle + SAN + expiry verification.
 * Returns 0 on success, non-zero fail-closed error code on any failure. */
static int run_verified_client_on_fd(int fd, const char *host, const char *path,
                                     uint64_t now_unix, const char *x25519_elf,
                                     const uint8_t priv[32], const uint8_t c_rand[32],
                                     uint8_t *resp_out, size_t *resp_len) {
  uint8_t c_pub[32], s_pub[32], shared[32];
  if (!gs_x25519_exec(x25519_elf, 1, priv, NULL, c_pub)) return 10;
  uint8_t ch[384], sh[384], ct = 0;
  size_t ch_len = build_client_hello(ch, c_rand, c_pub, host);
  if (!tls13_send_rec(fd, 22, ch, ch_len)) return 11;

  size_t sh_len = 0;
  if (!tls13_recv_rec(fd, &ct, sh, sizeof(sh), &sh_len) || ct != 22) return 12;
  uint16_t suite = 0;
  if (!parse_server_hello(sh, sh_len, &suite, s_pub)) return 13;
  if (!gs_x25519_exec(x25519_elf, 0, priv, s_pub, shared)) return 14;

  struct tls_keys keys;
  derive_tls_keys(shared, ch, ch_len, sh, sh_len, &keys);

  uint8_t c_vd[32], exp_s_vd[32], rec[2100], pt[2048], inner_ct = 0;
  /* 1. Client Finished (seq=0) */
  hmac_sha256(keys.c_fin, 32, keys.tx_hash, 32, c_vd);
  size_t rlen = tls13_seal_record(keys.c_key, keys.c_iv, 0, 22, c_vd, 32, rec, sizeof(rec));
  if (rlen == 0 || !write_all(fd, rec, rlen)) return 15;

  /* 2. Receive Server Encrypted Certificate (seq=0) & VERIFY FAIL-CLOSED against CA bundle + SAN + expiry */
  size_t rec_body = 0, pt_len = 0;
  int rrc = tls13_recv_rec_skip_ccs(fd, &ct, rec + 5, sizeof(rec) - 5, &rec_body);
  if (rrc == -1) return ERR_TLS_CCS_BAD;
  if (rrc == -2) return ERR_TLS_ALERT_PLAIN;
  if (rrc != 1 || ct != 23) return 16;
  rec[0] = ct; rec[1] = 0x03; rec[2] = 0x03; put_u16(rec + 3, (uint16_t)rec_body);
  if (!tls13_open_record(keys.s_key, keys.s_iv, 0, rec, rec_body + 5, &inner_ct, pt, &pt_len)) return 17;
  if (inner_ct == 21) {
    if (pt_len >= 2) { g_last_alert_level = pt[0]; g_last_alert_desc = pt[1]; }
    return ERR_TLS_ALERT_ENC;
  }
  if (inner_ct != 22) return 18;
  const uint8_t *chain_ptrs[8]; size_t chain_lens[8], chain_cnt = 0;
  const uint8_t *leaf_spki = NULL; size_t leaf_spki_len = 0;
  if (!tls13_parse_cert_msg(pt, pt_len, chain_ptrs, chain_lens, 8, &chain_cnt)) return 19;
  if (!x509_verify_chain_ex(chain_ptrs, chain_lens, chain_cnt, host, now_unix, &leaf_spki, &leaf_spki_len)) return 20;
  /* Copy leaf SPKI out of g_tls_hs_buf before next tls13_hs_next_msg() shifts/overwrites it */
  uint8_t leaf_spki_buf[1024];
  if (leaf_spki_len == 0 || leaf_spki_len > sizeof(leaf_spki_buf)) return 20;
  gs_memcpy(leaf_spki_buf, leaf_spki, leaf_spki_len);
  leaf_spki = leaf_spki_buf; /* CA/SAN/expiry/sig FAIL-CLOSED */

  /* Compute transcript hash through Certificate: SHA-256(tx_hash || cert_msg_hash) */
  uint8_t cv_tx_in[64], cv_tx_hash[32];
  gs_memcpy(cv_tx_in, keys.tx_hash, 32);
  sha256_once(pt, pt_len, cv_tx_in + 32);
  sha256_once(cv_tx_in, 64, cv_tx_hash);

  /* 2b. Receive Server Encrypted CertificateVerify (seq=1) & VERIFY FAIL-CLOSED */
  if (!tls13_recv_rec(fd, &ct, rec + 5, sizeof(rec) - 5, &rec_body) || ct != 23) return 28;
  rec[0] = ct; rec[1] = 0x03; rec[2] = 0x03; put_u16(rec + 3, (uint16_t)rec_body);
  if (!tls13_open_record(keys.s_key, keys.s_iv, 1, rec, rec_body + 5, &inner_ct, pt, &pt_len)) return 28;
  if (inner_ct != 22) return 28;
  uint16_t cv_scheme = 0; const uint8_t *cv_sig = NULL; size_t cv_sig_len = 0;
  if (!tls13_parse_cv_msg(pt, pt_len, &cv_scheme, &cv_sig, &cv_sig_len)) return 28;
  if (!gs_tls13_verify_cv(cv_scheme, leaf_spki, leaf_spki_len, cv_tx_hash, 32, cv_sig, cv_sig_len)) return 29;

  /* 3. Receive Server Finished (seq=2) */
  if (!tls13_recv_rec(fd, &ct, rec + 5, sizeof(rec) - 5, &rec_body) || ct != 23) return 21;
  rec[0] = ct; rec[1] = 0x03; rec[2] = 0x03; put_u16(rec + 3, (uint16_t)rec_body);
  if (!tls13_open_record(keys.s_key, keys.s_iv, 2, rec, rec_body + 5, &inner_ct, pt, &pt_len)) return 22;
  hmac_sha256(keys.s_fin, 32, keys.tx_hash, 32, exp_s_vd);
  if (inner_ct != 22 || pt_len != 32 || gs_memcmp(pt, exp_s_vd, 32) != 0) return 23;

  /* 4. Send Encrypted HTTP/1.1 GET (seq=1) — only reached AFTER cert chain + CertificateVerify verified! */
  char http_req[256];
  size_t req_len = build_http_get(http_req, host, path);
  rlen = tls13_seal_record(keys.c_key, keys.c_iv, 1, 23, (const uint8_t *)http_req, req_len, rec, sizeof(rec));
  if (rlen == 0 || !write_all(fd, rec, rlen)) return 24;

  /* 5. Receive Encrypted HTTP/1.1 Response (seq=3) */
  if (!tls13_recv_rec(fd, &ct, rec + 5, sizeof(rec) - 5, &rec_body) || ct != 23) return 25;
  rec[0] = ct; rec[1] = 0x03; rec[2] = 0x03; put_u16(rec + 3, (uint16_t)rec_body);
  if (!tls13_open_record(keys.s_key, keys.s_iv, 3, rec, rec_body + 5, &inner_ct, resp_out, resp_len)) return 26;
  if (inner_ct != 23) return 27;
  return 0;
}

/* ---------- Full RFC 8446 TLS 1.3 (TLS_AES_256_GCM_SHA384 + X25519) Live Client ---------- */
static const uint8_t TLS13_HRR_RANDOM[32] = {
  0xCF,0x21,0xAD,0x74,0xE5,0x9A,0x61,0x11,0xBE,0x1D,0x8C,0x02,0x1E,0x65,0xB8,0x91,
  0xC2,0xA2,0x11,0x16,0x7A,0xBB,0x8C,0x5E,0x07,0x9E,0x09,0xE2,0xC8,0xA8,0x33,0x9C
};

static size_t build_client_hello_rfc8446(uint8_t *buf, const uint8_t random[32],
                                         const uint8_t sid[32], const uint8_t x25519_pub[32],
                                         const char *sni) {
  uint8_t exts[320]; size_t e = 0;
  /* server_name (0) */
  if (sni && sni[0]) {
    size_t sl = gs_strlen(sni);
    if (sl <= 160) {
      put_u16(exts + e, 0); e += 2; put_u16(exts + e, (uint16_t)(sl + 5)); e += 2;
      put_u16(exts + e, (uint16_t)(sl + 3)); e += 2; exts[e++] = 0;
      put_u16(exts + e, (uint16_t)sl); e += 2; gs_memcpy(exts + e, sni, sl); e += sl;
    }
  }
  /* supported_versions (43): TLS 1.3 (0x0304) */
  put_u16(exts + e, 43); e += 2; put_u16(exts + e, 3); e += 2; exts[e++] = 2; put_u16(exts + e, 0x0304); e += 2;
  /* supported_groups (10): x25519 (29) */
  put_u16(exts + e, 10); e += 2; put_u16(exts + e, 4); e += 2; put_u16(exts + e, 2); e += 2; put_u16(exts + e, 29); e += 2;
  /* signature_algorithms (13): P-256, P-384, Ed25519, RSA-PSS-256, RSA-PSS-384, RSA-PKCS1-256 */
  put_u16(exts + e, 13); e += 2; put_u16(exts + e, 14); e += 2; put_u16(exts + e, 12); e += 2;
  put_u16(exts + e, 0x0403); e += 2;
  put_u16(exts + e, 0x0503); e += 2;
  put_u16(exts + e, 0x0807); e += 2;
  put_u16(exts + e, 0x0804); e += 2;
  put_u16(exts + e, 0x0805); e += 2;
  put_u16(exts + e, 0x0401); e += 2;
  /* psk_key_exchange_modes (45): psk_dhe_ke (1) */
  put_u16(exts + e, 45); e += 2; put_u16(exts + e, 2); e += 2; exts[e++] = 1; exts[e++] = 1;
  /* key_share (51): x25519 */
  put_u16(exts + e, 51); e += 2; put_u16(exts + e, 38); e += 2; put_u16(exts + e, 36); e += 2;
  put_u16(exts + e, 29); e += 2; put_u16(exts + e, 32); e += 2; gs_memcpy(exts + e, x25519_pub, 32); e += 32;

  size_t p = 4;
  put_u16(buf + p, 0x0303); p += 2;
  gs_memcpy(buf + p, random, 32); p += 32;
  buf[p++] = 32; gs_memcpy(buf + p, sid, 32); p += 32;
  /* Only advertise TLS_AES_256_GCM_SHA384 (0x1302) which matches our AEAD + SHA-384 schedule */
  put_u16(buf + p, 2); p += 2; put_u16(buf + p, 0x1302); p += 2;
  buf[p++] = 1; buf[p++] = 0;
  put_u16(buf + p, (uint16_t)e); p += 2;
  gs_memcpy(buf + p, exts, e); p += e;
  buf[0] = 1; put_u24(buf + 1, (uint32_t)(p - 4));
  return p;
}

static int parse_server_hello_rfc8446(const uint8_t *buf, size_t len, uint16_t *out_suite,
                                      uint8_t out_pub[32], int *is_hrr) {
  *is_hrr = 0;
  if (len < 44 || buf[0] != 2 || get_u24(buf + 1) + 4 != len) return 0;
  size_t p = 4;
  if (get_u16(buf + p) != 0x0303) return 0;
  p += 2;
  if (gs_memcmp(buf + p, TLS13_HRR_RANDOM, 32) == 0) *is_hrr = 1;
  p += 32;
  uint8_t sid_len = buf[p++];
  if (p + sid_len + 5 > len) return 0;
  p += sid_len;
  *out_suite = get_u16(buf + p); p += 2;
  if (*out_suite != 0x1302) return 0;
  if (buf[p++] != 0) return 0;
  uint16_t ex_len = get_u16(buf + p); p += 2;
  if (p + ex_len != len) return 0;
  int has_v13 = 0, got_pub = 0;
  size_t end = p + ex_len;
  while (p + 4 <= end) {
    uint16_t et = get_u16(buf + p), el = get_u16(buf + p + 2); p += 4;
    if (p + el > end) return 0;
    if (et == 43 && el == 2 && get_u16(buf + p) == 0x0304) has_v13 = 1;
    if (et == 51 && el == 36 && get_u16(buf + p) == 29 && get_u16(buf + p + 2) == 32) {
      gs_memcpy(out_pub, buf + p + 4, 32); got_pub = 1;
    }
    p += el;
  }
  if (*is_hrr) return 1;
  return (has_v13 && got_pub) ? 1 : 0;
}

struct tls13_hs_reader {
  int fd;
  uint8_t key[32];
  uint8_t iv[12];
  uint64_t seq;
  size_t off;
  size_t len;
};

/* Reads next complete TLS 1.3 handshake message (supporting fragmentation across records
 * AND multiple handshake messages coalesced inside a single record).
 * Returns 0 on success, non-zero fail-closed error code otherwise. */
static int tls13_hs_next_msg(struct tls13_hs_reader *hr, uint8_t *out_type,
                             const uint8_t **out_msg, size_t *out_len) {
  for (;;) {
    size_t avail = hr->len - hr->off;
    if (avail >= 4) {
      uint32_t body_len = get_u24(g_tls_hs_buf + hr->off + 1);
      size_t need = 4 + (size_t)body_len;
      if (need > sizeof(g_tls_hs_buf)) return ERR_TLS_HS_OVERFLOW;
      if (avail >= need) {
        *out_type = g_tls_hs_buf[hr->off];
        *out_msg  = g_tls_hs_buf + hr->off;
        *out_len  = need;
        hr->off  += need;
        return 0;
      }
    }
    if (hr->off > 0) {
      size_t rem = hr->len - hr->off;
      for (size_t i = 0; i < rem; i++) g_tls_hs_buf[i] = g_tls_hs_buf[hr->off + i];
      hr->len = rem;
      hr->off = 0;
    }
    uint8_t ct = 0, inner_ct = 0;
    size_t rec_body = 0, pt_len = 0;
    int rrc = tls13_recv_rec_skip_ccs(hr->fd, &ct, g_tls_rec_buf + 5, TLS13_MAX_CT, &rec_body);
    if (rrc == -1) return ERR_TLS_CCS_BAD;
    if (rrc == -2) return ERR_TLS_ALERT_PLAIN;
    if (rrc != 1 || ct != 23) return 16;
    g_tls_rec_buf[0] = ct; g_tls_rec_buf[1] = 0x03; g_tls_rec_buf[2] = 0x03;
    put_u16(g_tls_rec_buf + 3, (uint16_t)rec_body);
    if (!tls13_open_record(hr->key, hr->iv, hr->seq, g_tls_rec_buf, rec_body + 5,
                           &inner_ct, g_tls_pt_buf, &pt_len)) return 17;
    hr->seq++;
    if (inner_ct == 21) {
      if (pt_len >= 2) { g_last_alert_level = g_tls_pt_buf[0]; g_last_alert_desc = g_tls_pt_buf[1]; }
      return ERR_TLS_ALERT_ENC;
    }
    if (inner_ct != 22) return 18;
    if (hr->len + pt_len > sizeof(g_tls_hs_buf)) return ERR_TLS_HS_OVERFLOW;
    gs_memcpy(g_tls_hs_buf + hr->len, g_tls_pt_buf, pt_len);
    hr->len += pt_len;
  }
}

static int validate_ifname(const char *s) {
  if (!s || !s[0]) return 0;
  size_t n = 0;
  for (; s[n]; n++) {
    char c = s[n];
    int ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
             (c >= '0' && c <= '9') || c == '_' || c == '.' || c == '-';
    if (!ok || n >= MAX_IFNAME_LEN) return 0;
  }
  return n >= 1 && n <= MAX_IFNAME_LEN;
}

static int validate_custom_header(const char *h) {
  if (!h || !h[0]) return 0;
  size_t colon = 0;
  int found = 0;
  size_t i = 0;
  for (; h[i]; i++) {
    unsigned char c = (unsigned char)h[i];
    if (i >= 256) return 0;
    if (c == '\r' || c == '\n') return 0;
    if (!found) {
      if (c == ':') {
        if (i == 0) return 0;
        colon = i;
        found = 1;
      } else {
        if (c <= 0x20 || c >= 0x7f || c == '(' || c == ')' || c == '<' || c == '>' ||
            c == '@' || c == ',' || c == ';' || c == '\\' || c == '"' || c == '/' ||
            c == '[' || c == ']' || c == '?' || c == '=' || c == '{' || c == '}') {
          return 0;
        }
      }
    } else {
      if (c < 0x20 && c != 0x09) return 0;
      if (c == 0x7f) return 0;
    }
  }
  return found && colon > 0;
}

static void write_time_total_stderr(uint64_t t0_ns, uint64_t t1_ns) {
  uint64_t dt_ns = (t1_ns >= t0_ns) ? (t1_ns - t0_ns) : 0;
  uint64_t ms = dt_ns / 1000000ULL;
  uint64_t sec = ms / 1000ULL;
  uint64_t rem = ms % 1000ULL;
  char rem_buf[4];
  rem_buf[0] = (char)('0' + (rem / 100ULL) % 10ULL);
  rem_buf[1] = (char)('0' + (rem / 10ULL) % 10ULL);
  rem_buf[2] = (char)('0' + rem % 10ULL);
  rem_buf[3] = 0;
  write_str(2, "TIME_TOTAL_MS=");
  write_u64(2, ms);
  write_str(2, " TIME_TOTAL_S=");
  write_u64(2, sec);
  write_str(2, ".");
  write_str(2, rem_buf);
  write_str(2, "\n");
}

static size_t build_http_get_ext(char *out, size_t cap, const char *host, const char *path) {
  const char *a = "GET ", *b = " HTTP/1.1\r\nHost: ",
             *c1 = "\r\nUser-Agent: gs-https-fetch/1.0\r\nAccept: */*\r\n",
             *c2 = "Connection: close\r\n\r\n";
  size_t la = gs_strlen(a), lp = gs_strlen(path), lb = gs_strlen(b),
         lh = gs_strlen(host), lc1 = gs_strlen(c1), lc2 = gs_strlen(c2);
  size_t need = la + lp + lb + lh + lc1 + lc2;
  for (int i = 0; i < g_custom_header_count; i++) {
    need += gs_strlen(g_custom_headers[i]) + 2;
  }
  if (need > cap) return 0;
  size_t p = 0;
  gs_memcpy(out + p, a, la); p += la;
  gs_memcpy(out + p, path, lp); p += lp;
  gs_memcpy(out + p, b, lb); p += lb;
  gs_memcpy(out + p, host, lh); p += lh;
  gs_memcpy(out + p, c1, lc1); p += lc1;
  for (int i = 0; i < g_custom_header_count; i++) {
    size_t lh_i = gs_strlen(g_custom_headers[i]);
    gs_memcpy(out + p, g_custom_headers[i], lh_i); p += lh_i;
    out[p++] = '\r'; out[p++] = '\n';
  }
  gs_memcpy(out + p, c2, lc2); p += lc2;
  return p;
}

struct cert_probe_out {
  char subject[256];
  char cn[128];
  char san[512];
  char issuer[256];
  char serial_hex[128];
  uint64_t not_before;
  uint64_t not_after;
  uint32_t chain_depth;
  uint8_t parsed;
  uint8_t chain_ok;
};

static void append_str(char *dst, size_t cap, size_t *pos, const char *s) {
  while (*s && *pos + 1 < cap) dst[(*pos)++] = *s++;
  dst[*pos] = '\0';
}

static void append_n(char *dst, size_t cap, size_t *pos, const char *s, size_t n) {
  for (size_t i = 0; i < n && *pos + 1 < cap; i++) {
    char c = s[i];
    if (c < 0x20 || c > 0x7e) c = '?';
    dst[(*pos)++] = c;
  }
  dst[*pos] = '\0';
}

static void x509_format_dn(const uint8_t *val, size_t vlen,
                           char *dn_out, size_t dn_cap,
                           char *cn_out, size_t cn_cap) {
  size_t dp = 0, p = 0;
  dn_out[0] = '\0';
  if (cn_out && cn_cap > 0) cn_out[0] = '\0';
  while (p < vlen) {
    struct der_tlv rdn, atv, oid, sval;
    if (!der_read_tlv(val + p, vlen - p, &rdn) || rdn.tag != 0x31) break;
    p += rdn.total_len;
    size_t rp = 0;
    while (rp < rdn.vlen) {
      if (!der_read_tlv(rdn.val + rp, rdn.vlen - rp, &atv) || atv.tag != 0x30) break;
      rp += atv.total_len;
      if (!der_read_tlv(atv.val, atv.vlen, &oid) || oid.tag != 0x06) continue;
      if (oid.total_len >= atv.vlen) continue;
      if (!der_read_tlv(atv.val + oid.total_len, atv.vlen - oid.total_len, &sval)) continue;
      const char *k = NULL;
      int is_cn = 0;
      if (oid.vlen == 3 && oid.val[0] == 0x55 && oid.val[1] == 0x04) {
        if (oid.val[2] == 0x03) { k = "CN"; is_cn = 1; }
        else if (oid.val[2] == 0x06) k = "C";
        else if (oid.val[2] == 0x07) k = "L";
        else if (oid.val[2] == 0x08) k = "ST";
        else if (oid.val[2] == 0x0a) k = "O";
        else if (oid.val[2] == 0x0b) k = "OU";
      }
      if (!k) continue;
      if (dp > 0) append_str(dn_out, dn_cap, &dp, ", ");
      append_str(dn_out, dn_cap, &dp, k);
      append_str(dn_out, dn_cap, &dp, "=");
      append_n(dn_out, dn_cap, &dp, (const char *)sval.val, sval.vlen);
      if (is_cn && cn_out && cn_cap > 0 && cn_out[0] == '\0') {
        size_t cp = 0;
        append_n(cn_out, cn_cap, &cp, (const char *)sval.val, sval.vlen);
      }
    }
  }
}

static int x509_extract_probe_fields(const uint8_t *der, size_t der_len, struct cert_probe_out *p) {
  gs_memset(p, 0, sizeof(*p));
  struct der_tlv cert, tbs, field, issuer, validity, nb, na, subject, spki;
  if (!der_read_tlv(der, der_len, &cert) || cert.tag != 0x30 || cert.total_len != der_len) return 0;
  if (!der_read_tlv(cert.val, cert.vlen, &tbs) || tbs.tag != 0x30) return 0;
  size_t off = 0;
  if (!der_read_tlv(tbs.val + off, tbs.vlen - off, &field)) return 0;
  if (field.tag == 0xa0) {
    off += field.total_len;
    if (!der_read_tlv(tbs.val + off, tbs.vlen - off, &field)) return 0;
  }
  if (field.tag != 0x02 || field.vlen == 0) return 0;
  /* Serial hex (uppercase, matching openssl x509 -noout -serial) */
  static const char HEX[] = "0123456789ABCDEF";
  size_t si = 0, sl = field.vlen;
  const uint8_t *sv = field.val;
  if (sl > 1 && sv[0] == 0x00) { sv++; sl--; }
  for (size_t i = 0; i < sl && si + 3 < sizeof(p->serial_hex); i++) {
    p->serial_hex[si++] = HEX[(sv[i] >> 4) & 0x0f];
    p->serial_hex[si++] = HEX[sv[i] & 0x0f];
  }
  p->serial_hex[si] = '\0';
  off += field.total_len;

  if (!der_read_tlv(tbs.val + off, tbs.vlen - off, &field) || field.tag != 0x30) return 0;
  off += field.total_len;
  if (!der_read_tlv(tbs.val + off, tbs.vlen - off, &issuer) || issuer.tag != 0x30) return 0;
  off += issuer.total_len;
  x509_format_dn(issuer.val, issuer.vlen, p->issuer, sizeof(p->issuer), NULL, 0);

  if (!der_read_tlv(tbs.val + off, tbs.vlen - off, &validity) || validity.tag != 0x30) return 0;
  off += validity.total_len;
  if (!der_read_tlv(validity.val, validity.vlen, &nb)) return 0;
  if (!der_read_tlv(validity.val + nb.total_len, validity.vlen - nb.total_len, &na)) return 0;
  if (!der_parse_time(&nb, &p->not_before) || !der_parse_time(&na, &p->not_after)) return 0;

  if (!der_read_tlv(tbs.val + off, tbs.vlen - off, &subject) || subject.tag != 0x30) return 0;
  off += subject.total_len;
  x509_format_dn(subject.val, subject.vlen, p->subject, sizeof(p->subject), p->cn, sizeof(p->cn));

  if (!der_read_tlv(tbs.val + off, tbs.vlen - off, &spki) || spki.tag != 0x30) return 0;
  off += spki.total_len;

  size_t san_pos = 0;
  while (off < tbs.vlen) {
    struct der_tlv exts_wrap, exts, ext, oid, oct, next;
    if (!der_read_tlv(tbs.val + off, tbs.vlen - off, &exts_wrap)) break;
    off += exts_wrap.total_len;
    if (exts_wrap.tag != 0xa3) continue;
    if (!der_read_tlv(exts_wrap.val, exts_wrap.vlen, &exts) || exts.tag != 0x30) break;
    size_t ep = 0;
    while (ep < exts.vlen) {
      if (!der_read_tlv(exts.val + ep, exts.vlen - ep, &ext) || ext.tag != 0x30) break;
      ep += ext.total_len;
      if (!der_read_tlv(ext.val, ext.vlen, &oid) || oid.tag != 0x06) continue;
      if (oid.vlen != 3 || oid.val[0] != 0x55 || oid.val[1] != 0x1d || oid.val[2] != 0x11) continue;
      size_t sp = oid.total_len;
      if (!der_read_tlv(ext.val + sp, ext.vlen - sp, &next)) continue;
      if (next.tag == 0x01) {
        sp += next.total_len;
        if (!der_read_tlv(ext.val + sp, ext.vlen - sp, &oct)) continue;
      } else oct = next;
      if (oct.tag != 0x04) continue;
      struct der_tlv san_seq, gn;
      if (!der_read_tlv(oct.val, oct.vlen, &san_seq) || san_seq.tag != 0x30) continue;
      size_t gp = 0;
      while (gp < san_seq.vlen) {
        if (!der_read_tlv(san_seq.val + gp, san_seq.vlen - gp, &gn)) break;
        gp += gn.total_len;
        if (gn.tag == 0x82 && san_pos + gn.vlen + 2 < sizeof(p->san)) {
          if (san_pos > 0) append_str(p->san, sizeof(p->san), &san_pos, ",");
          append_n(p->san, sizeof(p->san), &san_pos, (const char *)gn.val, gn.vlen);
        }
      }
    }
  }
  p->parsed = 1;
  return 1;
}

static void format_iso8601_utc(uint64_t epoch, char out[24]) {
  int64_t z = (int64_t)(epoch / 86400ULL) + 719468;
  uint64_t sod = epoch % 86400ULL;
  int64_t era = (z >= 0 ? z : z - 146096) / 146097;
  uint64_t doe = (uint64_t)(z - era * 146097);
  uint64_t yoe = (doe - doe/1460 + doe/36524 - doe/146096) / 365;
  int64_t y = (int64_t)yoe + era * 400;
  uint64_t doy = doe - (365*yoe + yoe/4 - yoe/100);
  uint64_t mp = (5*doy + 2) / 153;
  uint64_t d = doy - (153*mp + 2)/5 + 1;
  uint64_t m = mp < 10 ? mp + 3 : mp - 9;
  y += (m <= 2);
  uint64_t hh = sod / 3600ULL;
  uint64_t mm = (sod % 3600ULL) / 60ULL;
  uint64_t ss = sod % 60ULL;
  out[0]  = (char)('0' + (y / 1000) % 10);
  out[1]  = (char)('0' + (y / 100) % 10);
  out[2]  = (char)('0' + (y / 10) % 10);
  out[3]  = (char)('0' + y % 10);
  out[4]  = '-';
  out[5]  = (char)('0' + (m / 10) % 10);
  out[6]  = (char)('0' + m % 10);
  out[7]  = '-';
  out[8]  = (char)('0' + (d / 10) % 10);
  out[9]  = (char)('0' + d % 10);
  out[10] = 'T';
  out[11] = (char)('0' + (hh / 10) % 10);
  out[12] = (char)('0' + hh % 10);
  out[13] = ':';
  out[14] = (char)('0' + (mm / 10) % 10);
  out[15] = (char)('0' + mm % 10);
  out[16] = ':';
  out[17] = (char)('0' + (ss / 10) % 10);
  out[18] = (char)('0' + ss % 10);
  out[19] = 'Z';
  out[20] = '\0';
}

static void write_u64(int fd, uint64_t v) {
  char buf[24]; size_t i = 0;
  if (v == 0) buf[i++] = '0';
  else {
    char t[24]; size_t j = 0;
    while (v > 0) { t[j++] = (char)('0' + (v % 10)); v /= 10; }
    while (j > 0) buf[i++] = t[--j];
  }
  write_all(fd, buf, i);
}

static void print_probe_cert_out(int fd, const struct cert_probe_out *p, int ok) {
  char iso_nb[24], iso_na[24];
  format_iso8601_utc(p->not_before, iso_nb);
  format_iso8601_utc(p->not_after, iso_na);
  write_str(fd, "subject="); write_str(fd, p->subject); write_str(fd, "\n");
  write_str(fd, "cn="); write_str(fd, p->cn); write_str(fd, "\n");
  write_str(fd, "san="); write_str(fd, p->san); write_str(fd, "\n");
  write_str(fd, "serial="); write_str(fd, p->serial_hex); write_str(fd, "\n");
  write_str(fd, "notBefore_epoch="); write_u64(fd, p->not_before); write_str(fd, "\n");
  write_str(fd, "notBefore_iso="); write_str(fd, iso_nb); write_str(fd, "\n");
  write_str(fd, "notAfter_epoch="); write_u64(fd, p->not_after); write_str(fd, "\n");
  write_str(fd, "notAfter_iso="); write_str(fd, iso_na); write_str(fd, "\n");
  write_str(fd, "issuer="); write_str(fd, p->issuer); write_str(fd, "\n");
  write_str(fd, "chain_depth="); write_u32(fd, p->chain_depth); write_str(fd, "\n");
  write_str(fd, "chain_verify="); write_str(fd, p->chain_ok ? "PASS\n" : "FAIL\n");
  write_str(fd, "probe_cert="); write_str(fd, ok ? "PASS\n" : "FAIL\n");
}

static int run_tls13_rfc8446_ex(int fd, const char *host, const char *path,
                                uint64_t now_unix, const char *x25519_elf,
                                const uint8_t priv[32], const uint8_t c_rand[32],
                                const uint8_t sid[32], int stream_fd,
                                uint8_t *resp_out, size_t resp_cap, size_t *resp_len,
                                int probe_only, struct cert_probe_out *probe) {
  g_last_alert_level = 0;
  g_last_alert_desc = 0;
  if (resp_len) *resp_len = 0;

  uint8_t c_pub[32], s_pub[32], shared[32];
  if (!gs_x25519_exec(x25519_elf, 1, priv, NULL, c_pub)) return 10;

  uint8_t ch[512], sh[512], ct = 0;
  size_t ch_len = build_client_hello_rfc8446(ch, c_rand, sid, c_pub, host);
  if (!tls13_send_rec(fd, 22, ch, ch_len)) return 11;

  size_t sh_len = 0;
  int rrc = tls13_recv_rec_skip_ccs(fd, &ct, sh, sizeof(sh), &sh_len);
  if (rrc == -1) return ERR_TLS_CCS_BAD;
  if (rrc == -2) return ERR_TLS_ALERT_PLAIN;
  if (rrc != 1 || ct != 22) return 12;

  uint16_t suite = 0; int is_hrr = 0;
  if (!parse_server_hello_rfc8446(sh, sh_len, &suite, s_pub, &is_hrr)) return 13;
  if (is_hrr) return ERR_TLS_HRR;
  if (!gs_x25519_exec(x25519_elf, 0, priv, s_pub, shared)) return 14;

  /* SHA-384 transcript & RFC 8446 key schedule for TLS_AES_256_GCM_SHA384 */
  struct gs_sha384_ctx tx;
  sha384_init(&tx);
  sha384_update(&tx, ch, ch_len);
  sha384_update(&tx, sh, sh_len);
  uint8_t th_sh[48];
  sha384_final(&tx, th_sh);

  uint8_t zero48[48], empty_h[48], early[48], d_early[48], hs[48], d_hs[48], master[48];
  uint8_t c_hs[48], s_hs[48], c_hs_key[32], c_hs_iv[12], s_hs_key[32], s_hs_iv[12];
  uint8_t c_fin_key[48], s_fin_key[48];
  gs_memset(zero48, 0, 48);
  sha384_once((const uint8_t *)"", 0, empty_h);
  hkdf_extract_384(NULL, 0, zero48, 48, early);
  hkdf_expand_label_384(early, "derived", empty_h, 48, d_early, 48);
  hkdf_extract_384(d_early, 48, shared, 32, hs);
  hkdf_expand_label_384(hs, "c hs traffic", th_sh, 48, c_hs, 48);
  hkdf_expand_label_384(hs, "s hs traffic", th_sh, 48, s_hs, 48);
  hkdf_expand_label_384(c_hs, "key", NULL, 0, c_hs_key, 32);
  hkdf_expand_label_384(c_hs, "iv",  NULL, 0, c_hs_iv,  12);
  hkdf_expand_label_384(s_hs, "key", NULL, 0, s_hs_key, 32);
  hkdf_expand_label_384(s_hs, "iv",  NULL, 0, s_hs_iv,  12);
  hkdf_expand_label_384(c_hs, "finished", NULL, 0, c_fin_key, 48);
  hkdf_expand_label_384(s_hs, "finished", NULL, 0, s_fin_key, 48);
  hkdf_expand_label_384(hs, "derived", empty_h, 48, d_hs, 48);
  hkdf_extract_384(d_hs, 48, zero48, 48, master);

  struct tls13_hs_reader hr;
  hr.fd = fd;
  gs_memcpy(hr.key, s_hs_key, 32);
  gs_memcpy(hr.iv,  s_hs_iv,  12);
  hr.seq = 0; hr.off = 0; hr.len = 0;

  /* Read Server EncryptedExtensions (8), optional CertificateRequest (13), Certificate (11),
   * CertificateVerify (15), Finished (20) */
  uint8_t mtype = 0; const uint8_t *msg = NULL; size_t mlen = 0;
  int rc = tls13_hs_next_msg(&hr, &mtype, &msg, &mlen);
  if (rc != 0) return rc;
  if (mtype != 8) return ERR_TLS_BAD_MSG;
  sha384_update(&tx, msg, mlen);

  rc = tls13_hs_next_msg(&hr, &mtype, &msg, &mlen);
  if (rc != 0) return rc;
  if (mtype == 13) { /* CertificateRequest — accept & include in transcript */
    sha384_update(&tx, msg, mlen);
    rc = tls13_hs_next_msg(&hr, &mtype, &msg, &mlen);
    if (rc != 0) return rc;
  }
  if (mtype != 11) return 19;

  /* Parse & FAIL-CLOSED verify X.509 Certificate chain */
  const uint8_t *chain_ptrs[16]; size_t chain_lens[16], chain_cnt = 0;
  const uint8_t *leaf_spki = NULL; size_t leaf_spki_len = 0;
  if (!tls13_parse_cert_msg(msg, mlen, chain_ptrs, chain_lens, 16, &chain_cnt)) return 19;
  if (probe) {
    x509_extract_probe_fields(chain_ptrs[0], chain_lens[0], probe);
    probe->chain_depth = (uint32_t)chain_cnt;
  }
  if (!x509_verify_chain_ex(chain_ptrs, chain_lens, chain_cnt, host, now_unix, &leaf_spki, &leaf_spki_len)) return 20;
  /* Copy leaf SPKI out of g_tls_hs_buf before next tls13_hs_next_msg() shifts/overwrites it */
  uint8_t leaf_spki_copy[1024];
  if (leaf_spki_len == 0 || leaf_spki_len > sizeof(leaf_spki_copy)) return 20;
  gs_memcpy(leaf_spki_copy, leaf_spki, leaf_spki_len);
  leaf_spki = leaf_spki_copy;
  if (probe) probe->chain_ok = 1;
  sha384_update(&tx, msg, mlen);
  uint8_t th_cert[48];
  sha384_final(&tx, th_cert);

  /* Read & FAIL-CLOSED verify CertificateVerify (15) */
  rc = tls13_hs_next_msg(&hr, &mtype, &msg, &mlen);
  if (rc != 0) return rc;
  if (mtype != 15) return 28;
  uint16_t cv_scheme = 0; const uint8_t *cv_sig = NULL; size_t cv_sig_len = 0;
  if (!tls13_parse_cv_msg(msg, mlen, &cv_scheme, &cv_sig, &cv_sig_len)) return 28;
  if (!gs_tls13_verify_cv(cv_scheme, leaf_spki, leaf_spki_len, th_cert, 48, cv_sig, cv_sig_len)) return 29;
  sha384_update(&tx, msg, mlen);
  uint8_t th_cv[48];
  sha384_final(&tx, th_cv);

  /* Read & verify Server Finished (20) */
  rc = tls13_hs_next_msg(&hr, &mtype, &msg, &mlen);
  if (rc != 0) return rc;
  if (mtype != 20 || mlen != 4 + 48 || get_u24(msg + 1) != 48) return 23;
  uint8_t exp_s_vd[48];
  hmac_sha384(s_fin_key, 48, th_cv, 48, exp_s_vd);
  if (gs_memcmp(msg + 4, exp_s_vd, 48) != 0) return 23;
  sha384_update(&tx, msg, mlen);
  uint8_t th_sfin[48];
  sha384_final(&tx, th_sfin);

  if (probe_only) return 0;

  /* Derive Application Traffic Secrets & Keys from Transcript-Hash(CH..ServerFinished) */
  uint8_t c_ap[48], s_ap[48], c_ap_key[32], c_ap_iv[12], s_ap_key[32], s_ap_iv[12];
  hkdf_expand_label_384(master, "c ap traffic", th_sfin, 48, c_ap, 48);
  hkdf_expand_label_384(master, "s ap traffic", th_sfin, 48, s_ap, 48);
  hkdf_expand_label_384(c_ap, "key", NULL, 0, c_ap_key, 32);
  hkdf_expand_label_384(c_ap, "iv",  NULL, 0, c_ap_iv,  12);
  hkdf_expand_label_384(s_ap, "key", NULL, 0, s_ap_key, 32);
  hkdf_expand_label_384(s_ap, "iv",  NULL, 0, s_ap_iv,  12);

  /* Send optional middlebox-compat ChangeCipherSpec + encrypted Client Finished (c_hs seq=0) */
  uint8_t ccs_byte = 0x01;
  if (!tls13_send_rec(fd, 20, &ccs_byte, 1)) return 15;
  uint8_t c_fin_msg[52];
  c_fin_msg[0] = 20; put_u24(c_fin_msg + 1, 48);
  hmac_sha384(c_fin_key, 48, th_sfin, 48, c_fin_msg + 4);
  size_t rlen = tls13_seal_record(c_hs_key, c_hs_iv, 0, 22, c_fin_msg, 52, g_tls_rec_buf, sizeof(g_tls_rec_buf));
  if (rlen == 0 || !write_all(fd, g_tls_rec_buf, rlen)) return 15;

  /* Send Encrypted HTTP/1.1 GET (c_ap seq=0) */
  uint64_t c_ap_seq = 0, s_ap_seq = 0;
  char http_req[2048];
  size_t req_len = build_http_get_ext(http_req, sizeof(http_req), host, path);
  if (req_len == 0) return 24;
  rlen = tls13_seal_record(c_ap_key, c_ap_iv, c_ap_seq++, 23, (const uint8_t *)http_req, req_len,
                           g_tls_rec_buf, sizeof(g_tls_rec_buf));
  if (rlen == 0 || !write_all(fd, g_tls_rec_buf, rlen)) return 24;

  /* Receive Encrypted HTTP/1.1 Response + handle post-handshake NewSessionTicket / KeyUpdate / close_notify */
  size_t got_total = 0;
  for (int iter = 0; iter < 128; iter++) {
    uint8_t inner_ct = 0;
    size_t rec_body = 0, pt_len = 0;
    rrc = tls13_recv_rec_skip_ccs(fd, &ct, g_tls_rec_buf + 5, TLS13_MAX_CT, &rec_body);
    if (rrc == 0) { if (got_total > 0) return 0; return 25; }
    if (rrc == -1) return ERR_TLS_CCS_BAD;
    if (rrc == -2) return ERR_TLS_ALERT_PLAIN;
    if (ct != 23) return 25;
    g_tls_rec_buf[0] = ct; g_tls_rec_buf[1] = 0x03; g_tls_rec_buf[2] = 0x03;
    put_u16(g_tls_rec_buf + 3, (uint16_t)rec_body);
    if (!tls13_open_record(s_ap_key, s_ap_iv, s_ap_seq++, g_tls_rec_buf, rec_body + 5,
                           &inner_ct, g_tls_pt_buf, &pt_len)) return 26;
    if (inner_ct == 21) {
      if (pt_len >= 2) { g_last_alert_level = g_tls_pt_buf[0]; g_last_alert_desc = g_tls_pt_buf[1]; }
      if (g_last_alert_desc == 0 && got_total > 0) return 0; /* close_notify EOF */
      return ERR_TLS_ALERT_ENC;
    }
    if (inner_ct == 22) {
      /* Post-handshake messages: NewSessionTicket (4), KeyUpdate (24) */
      size_t off = 0;
      while (off + 4 <= pt_len) {
        uint8_t ht = g_tls_pt_buf[off];
        uint32_t hl = get_u24(g_tls_pt_buf + off + 1);
        if (off + 4 + hl > pt_len) break;
        if (ht == 24 && hl == 1) {
          uint8_t req_upd = g_tls_pt_buf[off + 4];
          uint8_t next_s_ap[48];
          hkdf_expand_label_384(s_ap, "traffic upd", NULL, 0, next_s_ap, 48);
          gs_memcpy(s_ap, next_s_ap, 48);
          hkdf_expand_label_384(s_ap, "key", NULL, 0, s_ap_key, 32);
          hkdf_expand_label_384(s_ap, "iv",  NULL, 0, s_ap_iv,  12);
          s_ap_seq = 0;
          if (req_upd == 1) {
            uint8_t ku_msg[5] = { 24, 0, 0, 1, 0 };
            size_t kl = tls13_seal_record(c_ap_key, c_ap_iv, c_ap_seq++, 22, ku_msg, 5,
                                          g_tls_rec_buf, sizeof(g_tls_rec_buf));
            if (kl > 0) write_all(fd, g_tls_rec_buf, kl);
            uint8_t next_c_ap[48];
            hkdf_expand_label_384(c_ap, "traffic upd", NULL, 0, next_c_ap, 48);
            gs_memcpy(c_ap, next_c_ap, 48);
            hkdf_expand_label_384(c_ap, "key", NULL, 0, c_ap_key, 32);
            hkdf_expand_label_384(c_ap, "iv",  NULL, 0, c_ap_iv,  12);
            c_ap_seq = 0;
          }
        }
        /* ht == 4 (NewSessionTicket) silently ignored */
        off += 4 + hl;
      }
      continue;
    }
    if (inner_ct != 23) return 27;
    if (pt_len > 0) {
      if (stream_fd >= 0) write_all(stream_fd, g_tls_pt_buf, pt_len);
      if (resp_out && got_total < resp_cap) {
        size_t copy = pt_len;
        if (copy > resp_cap - got_total) copy = resp_cap - got_total;
        gs_memcpy(resp_out + got_total, g_tls_pt_buf, copy);
      }
      got_total += pt_len;
      if (resp_len) *resp_len = got_total;
      /* Stop cleanly if we're in buffered mode and already filled buffer */
      if (stream_fd < 0 && resp_out && got_total >= resp_cap) return 0;
    }
  }
  return got_total > 0 ? 0 : 25;
}

static int run_tls13_rfc8446_on_fd(int fd, const char *host, const char *path,
                                   uint64_t now_unix, const char *x25519_elf,
                                   const uint8_t priv[32], const uint8_t c_rand[32],
                                   const uint8_t sid[32], int stream_fd,
                                   uint8_t *resp_out, size_t resp_cap, size_t *resp_len) {
  return run_tls13_rfc8446_ex(fd, host, path, now_unix, x25519_elf,
                              priv, c_rand, sid, stream_fd, resp_out, resp_cap, resp_len,
                              0, NULL);
}

/* ---------- Synthetic X.509 DER & PEM Builders for Deterministic Selftests ---------- */
static size_t der_wrap(uint8_t tag, const uint8_t *body, size_t blen, uint8_t *out) {
  out[0] = tag; size_t off = 1;
  if (blen < 128) out[off++] = (uint8_t)blen;
  else if (blen < 256) { out[off++] = 0x81; out[off++] = (uint8_t)blen; }
  else { out[off++] = 0x82; out[off++] = (uint8_t)(blen >> 8); out[off++] = (uint8_t)(blen & 0xff); }
  gs_memcpy(out + off, body, blen);
  return off + blen;
}

static size_t der_build_cn_name(const char *cn, uint8_t *out) {
  uint8_t oid_cn[5] = { 0x06,0x03,0x55,0x04,0x03 };
  uint8_t atv_body[64], atv[72], rdn[80];
  size_t p = 0;
  gs_memcpy(atv_body + p, oid_cn, 5); p += 5;
  p += der_wrap(0x0c, (const uint8_t *)cn, gs_strlen(cn), atv_body + p);
  size_t al = der_wrap(0x30, atv_body, p, atv);
  size_t rl = der_wrap(0x31, atv, al, rdn);
  return der_wrap(0x30, rdn, rl, out);
}

static size_t build_ed25519_spki(const uint8_t pub[32], uint8_t *out) {
  /* SEQUENCE { SEQUENCE { OID 1.3.101.112 }, BIT STRING (0x00 || pub[32]) } */
  static const uint8_t HDR[12] = { 0x30,0x2a,0x30,0x05,0x06,0x03,0x2b,0x65,0x70,0x03,0x21,0x00 };
  gs_memcpy(out, HDR, 12);
  gs_memcpy(out + 12, pub, 32);
  return 44;
}

static size_t build_x509_test_cert(uint8_t *out, const char *issuer_cn, const char *subject_cn,
                                   const char *san_dns, const char *nb_utc, const char *na_utc,
                                   int has_bc, int is_ca, uint8_t ski_byte, uint8_t aki_byte,
                                   const uint8_t subj_pub[32],
                                   const uint8_t issuer_seed[32], const uint8_t issuer_pub[32]) {
  static const uint8_t ED_ALG_ID[7] = { 0x30,0x05,0x06,0x03,0x2b,0x65,0x70 };
  uint8_t tbs_body[640], tbs_der[660], tmp[256], tmp2[256], tmp3[256], ext_list[256];
  size_t p = 0, elp = 0;
  uint8_t ver[5] = { 0xa0,0x03,0x02,0x01,0x02 };
  gs_memcpy(tbs_body + p, ver, 5); p += 5;
  uint8_t ser[3] = { 0x02,0x01,0x01 };
  gs_memcpy(tbs_body + p, ser, 3); p += 3;
  gs_memcpy(tbs_body + p, ED_ALG_ID, 7); p += 7;
  p += der_build_cn_name(issuer_cn, tbs_body + p);
  size_t vp = 0;
  vp += der_wrap(0x17, (const uint8_t *)nb_utc, gs_strlen(nb_utc), tmp + vp);
  vp += der_wrap(0x17, (const uint8_t *)na_utc, gs_strlen(na_utc), tmp + vp);
  p += der_wrap(0x30, tmp, vp, tbs_body + p);
  p += der_build_cn_name(subject_cn, tbs_body + p);
  p += build_ed25519_spki(subj_pub, tbs_body + p);

  if (san_dns) {
    size_t gp = der_wrap(0x82, (const uint8_t *)san_dns, gs_strlen(san_dns), tmp);
    size_t sp = der_wrap(0x30, tmp, gp, tmp2);
    size_t ep = 0;
    uint8_t oid_san[5] = { 0x06,0x03,0x55,0x1d,0x11 };
    gs_memcpy(tmp3 + ep, oid_san, 5); ep += 5;
    ep += der_wrap(0x04, tmp2, sp, tmp3 + ep);
    elp += der_wrap(0x30, tmp3, ep, ext_list + elp);
  }
  if (has_bc) {
    size_t bp = 0;
    if (is_ca) { uint8_t btrue[3] = { 0x01,0x01,0xff }; gs_memcpy(tmp + bp, btrue, 3); bp += 3; }
    size_t bcs = der_wrap(0x30, tmp, bp, tmp2);
    size_t ep = 0;
    uint8_t oid_bc[5] = { 0x06,0x03,0x55,0x1d,0x13 };
    gs_memcpy(tmp3 + ep, oid_bc, 5); ep += 5;
    ep += der_wrap(0x04, tmp2, bcs, tmp3 + ep);
    elp += der_wrap(0x30, tmp3, ep, ext_list + elp);
  }
  if (ski_byte) {
    uint8_t keyid[4] = { ski_byte, ski_byte, ski_byte, ski_byte };
    size_t so = der_wrap(0x04, keyid, 4, tmp2);
    size_t ep = 0;
    uint8_t oid_ski[5] = { 0x06,0x03,0x55,0x1d,0x0e };
    gs_memcpy(tmp3 + ep, oid_ski, 5); ep += 5;
    ep += der_wrap(0x04, tmp2, so, tmp3 + ep);
    elp += der_wrap(0x30, tmp3, ep, ext_list + elp);
  }
  if (aki_byte) {
    uint8_t keyid[4] = { aki_byte, aki_byte, aki_byte, aki_byte };
    size_t ai = der_wrap(0x80, keyid, 4, tmp);
    size_t as = der_wrap(0x30, tmp, ai, tmp2);
    size_t ep = 0;
    uint8_t oid_aki[5] = { 0x06,0x03,0x55,0x1d,0x23 };
    gs_memcpy(tmp3 + ep, oid_aki, 5); ep += 5;
    ep += der_wrap(0x04, tmp2, as, tmp3 + ep);
    elp += der_wrap(0x30, tmp3, ep, ext_list + elp);
  }
  if (elp > 0) {
    size_t es = der_wrap(0x30, ext_list, elp, tmp2);
    p += der_wrap(0xa3, tmp2, es, tbs_body + p);
  }
  size_t tbs_len = der_wrap(0x30, tbs_body, p, tbs_der);
  uint8_t sig[64], sig_bs[65], cert_body[800];
  ed25519_sign(issuer_seed, issuer_pub, tbs_der, tbs_len, sig);
  sig_bs[0] = 0x00;
  gs_memcpy(sig_bs + 1, sig, 64);
  size_t cp = 0;
  gs_memcpy(cert_body + cp, tbs_der, tbs_len); cp += tbs_len;
  gs_memcpy(cert_body + cp, ED_ALG_ID, 7); cp += 7;
  cp += der_wrap(0x03, sig_bs, 65, cert_body + cp);
  return der_wrap(0x30, cert_body, cp, out);
}

static size_t pem_encode_cert(const uint8_t *der, size_t dlen, char *out, size_t cap) {
  static const char B64[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const char *hdr = "-----BEGIN CERTIFICATE-----\n";
  const char *ftr = "\n-----END CERTIFICATE-----\n";
  size_t p = 0, hl = gs_strlen(hdr), fl = gs_strlen(ftr);
  if (p + hl > cap) return 0;
  gs_memcpy(out + p, hdr, hl); p += hl;
  size_t col = 0;
  for (size_t i = 0; i < dlen; i += 3) {
    uint32_t v = ((uint32_t)der[i] << 16) |
                 ((i + 1 < dlen) ? ((uint32_t)der[i + 1] << 8) : 0) |
                 ((i + 2 < dlen) ? (uint32_t)der[i + 2] : 0);
    if (p + 5 > cap) return 0;
    out[p++] = B64[(v >> 18) & 63];
    out[p++] = B64[(v >> 12) & 63];
    out[p++] = (i + 1 < dlen) ? B64[(v >> 6) & 63] : '=';
    out[p++] = (i + 2 < dlen) ? B64[v & 63] : '=';
    col += 4;
    if (col == 64 && i + 3 < dlen) { out[p++] = '\n'; col = 0; }
  }
  if (p + fl > cap) return 0;
  gs_memcpy(out + p, ftr, fl); p += fl;
  return p;
}

/* ---------- Test Harness ---------- */
static uint32_t g_checks = 0, g_fails = 0;
static void check(int cond, const char *name) {
  g_checks++;
  if (!cond) { g_fails++; write_str(1, "FAIL: "); write_str(1, name); write_str(1, "\n"); }
}

/* cv_mode: 0=valid Ed25519 CV, 1=tamper CV sig, 2=wrong key CV, 3=mismatched alg (ECDSA P-256) */
static int run_loopback_server_once(int lfd, const char *x25519_elf, const uint8_t s_priv[32],
                                    const uint8_t s_rand[32], const uint8_t *certs[],
                                    const size_t lens[], size_t cert_cnt, int expect_abort,
                                    const uint8_t leaf_seed[32], const uint8_t leaf_pub[32],
                                    const uint8_t wrong_seed[32], const uint8_t wrong_pub[32],
                                    int cv_mode) {
  int afd = (int)sys3(SYS_ACCEPT, lfd, 0, 0);
  if (afd < 0) return 0;
  uint8_t ch[384], sh[384], c_pub[32], s_pub[32], shared[32], ct = 0;
  size_t ch_len = 0;
  int ok = 1;
  ok &= tls13_recv_rec(afd, &ct, ch, sizeof(ch), &ch_len) && ct == 22;
  ok &= parse_client_hello(ch, ch_len, c_pub);
  ok &= gs_x25519_exec(x25519_elf, 1, s_priv, NULL, s_pub);
  size_t sh_len = build_server_hello(sh, s_rand, 0x1302, s_pub);
  ok &= tls13_send_rec(afd, 22, sh, sh_len);
  ok &= gs_x25519_exec(x25519_elf, 0, s_priv, c_pub, shared);

  struct tls_keys keys;
  derive_tls_keys(shared, ch, ch_len, sh, sh_len, &keys);

  uint8_t rec[2100], pt[2048], cert_msg[1536], c_vd[32], s_vd[32], inner_ct = 0;
  size_t rec_body = 0, pt_len = 0;
  ok &= tls13_recv_rec(afd, &ct, rec + 5, sizeof(rec) - 5, &rec_body) && ct == 23;
  rec[0] = ct; rec[1] = 0x03; rec[2] = 0x03; put_u16(rec + 3, (uint16_t)rec_body);
  ok &= tls13_open_record(keys.c_key, keys.c_iv, 0, rec, rec_body + 5, &inner_ct, pt, &pt_len);
  hmac_sha256(keys.c_fin, 32, keys.tx_hash, 32, c_vd);
  ok &= (inner_ct == 22 && pt_len == 32 && gs_memcmp(pt, c_vd, 32) == 0);

  size_t cm_len = tls13_build_cert_msg(cert_msg, sizeof(cert_msg), certs, lens, cert_cnt);
  size_t rlen = tls13_seal_record(keys.s_key, keys.s_iv, 0, 22, cert_msg, cm_len, rec, sizeof(rec));
  ok &= (rlen > 0 && write_all(afd, rec, rlen));

  /* Send real TLS 1.3 CertificateVerify (seq=1) */
  uint8_t cv_tx_in[64], cv_tx_hash[32], cv_content[160], cv_sig[64], cv_msg[128];
  gs_memcpy(cv_tx_in, keys.tx_hash, 32);
  sha256_once(cert_msg, cm_len, cv_tx_in + 32);
  sha256_once(cv_tx_in, 64, cv_tx_hash);
  size_t clen = gs_tls13_build_cv_content(cv_content, cv_tx_hash, 32);
  uint16_t scheme = TLS_SIG_ED25519;
  if (cv_mode == 2) ed25519_sign(wrong_seed, wrong_pub, cv_content, clen, cv_sig);
  else ed25519_sign(leaf_seed, leaf_pub, cv_content, clen, cv_sig);
  if (cv_mode == 1) cv_sig[0] ^= 0x01;
  if (cv_mode == 3) scheme = TLS_SIG_ECDSA_P256_SHA256;
  size_t cvm_len = tls13_build_cv_msg(cv_msg, sizeof(cv_msg), scheme, cv_sig, 64);
  rlen = tls13_seal_record(keys.s_key, keys.s_iv, 1, 22, cv_msg, cvm_len, rec, sizeof(rec));
  write_all(afd, rec, rlen);

  hmac_sha256(keys.s_fin, 32, keys.tx_hash, 32, s_vd);
  rlen = tls13_seal_record(keys.s_key, keys.s_iv, 2, 22, s_vd, 32, rec, sizeof(rec));
  write_all(afd, rec, rlen);

  if (expect_abort) {
    /* Client MUST close socket without sending HTTP request */
    uint8_t tmp[5];
    long nr = sys3(SYS_READ, afd, (long)tmp, 5);
    sys1(SYS_CLOSE, afd);
    return ok && (nr <= 0);
  }

  ok &= tls13_recv_rec(afd, &ct, rec + 5, sizeof(rec) - 5, &rec_body) && ct == 23;
  rec[0] = ct; rec[1] = 0x03; rec[2] = 0x03; put_u16(rec + 3, (uint16_t)rec_body);
  ok &= tls13_open_record(keys.c_key, keys.c_iv, 1, rec, rec_body + 5, &inner_ct, pt, &pt_len);
  const char *exp_req = "GET /health HTTP/1.1\r\nHost: api.globalsystem.cc\r\nConnection: close\r\n\r\n";
  ok &= (inner_ct == 23 && pt_len == gs_strlen(exp_req) && gs_memcmp(pt, exp_req, pt_len) == 0);

  const char *http_resp = "HTTP/1.1 200 OK\r\nContent-Length: 23\r\nConnection: close\r\n\r\nGS-UNIFIED-FETCHER-OK!\n";
  rlen = tls13_seal_record(keys.s_key, keys.s_iv, 3, 23, (const uint8_t *)http_resp, gs_strlen(http_resp), rec, sizeof(rec));
  ok &= (rlen > 0 && write_all(afd, rec, rlen));

  /* Negative GCM tag tamper check */
  rec[rlen - 1] ^= 0x01;
  ok &= (tls13_open_record(keys.s_key, keys.s_iv, 3, rec, rlen, &inner_ct, pt, &pt_len) == 0);

  sys1(SYS_CLOSE, afd);
  return ok;
}

/* ---------- HTTP CONNECT proxy tunnel helpers ---------- */
#define ERR_PROXY_CONNECT 7

static const char *find_env_val(char **envp, const char *key) {
  if (!envp || !key || !key[0]) return NULL;
  size_t klen = gs_strlen(key);
  for (int i = 0; envp[i]; i++) {
    const char *e = envp[i];
    size_t j = 0;
    while (j < klen && e[j] == key[j]) j++;
    if (j == klen && e[j] == '=') return e + klen + 1;
  }
  return NULL;
}

static int parse_proxy_spec(const char *spec, uint32_t *out_ip, uint16_t *out_port) {
  if (!spec || !spec[0]) return 0;
  const char *p = spec;
  if (gs_memeq_prefix(p, 7, "http://")) p += 7;
  else if (gs_memeq_prefix(p, 8, "https://")) p += 8;
  char ipbuf[64]; size_t ilen = 0;
  while (*p && *p != ':' && *p != '/') {
    if (ilen + 1 >= sizeof(ipbuf)) return 0;
    ipbuf[ilen++] = *p++;
  }
  ipbuf[ilen] = '\0';
  if (ilen == 0 || *p != ':') return 0;
  p++;
  char pbuf[16]; size_t plen = 0;
  while (*p && *p != '/') {
    if (plen + 1 >= sizeof(pbuf)) return 0;
    pbuf[plen++] = *p++;
  }
  pbuf[plen] = '\0';
  if (plen == 0) return 0;
  if (*p == '/') {
    p++;
    if (*p != '\0') return 0;
  } else if (*p != '\0') {
    return 0;
  }
  uint32_t ip = 0; uint16_t port = 0;
  if (!parse_ipv4(ipbuf, &ip) || !parse_u16_str(pbuf, &port) || port == 0) return 0;
  *out_ip = ip;
  *out_port = port;
  return 1;
}

static int resolve_env_proxy(char **envp, int *use_proxy, uint32_t *proxy_ip, uint16_t *proxy_port) {
  if (*use_proxy) return 1;
  const char *px = find_env_val(envp, "HTTPS_PROXY");
  if (!px || !px[0]) px = find_env_val(envp, "https_proxy");
  if (!px || !px[0]) return 1;
  if (!parse_proxy_spec(px, proxy_ip, proxy_port)) return 0;
  *use_proxy = 1;
  return 1;
}

static int fmt_append_str(char *dst, size_t cap, size_t *pos, const char *lit) {
  while (*lit) {
    if (*pos + 1 >= cap) return 0;
    dst[(*pos)++] = *lit++;
  }
  return 1;
}

static int fmt_append_u16(char *dst, size_t cap, size_t *pos, uint16_t v) {
  char tmp[8]; size_t n = 0;
  if (v == 0) tmp[n++] = '0';
  else {
    while (v > 0 && n < sizeof(tmp)) { tmp[n++] = (char)('0' + (v % 10)); v /= 10; }
  }
  while (n > 0) {
    if (*pos + 1 >= cap) return 0;
    dst[(*pos)++] = tmp[--n];
  }
  return 1;
}

static int gs_http_connect_tunnel(int fd, const char *host, uint16_t port) {
  if (!host || !host[0] || port == 0) return -1;
  for (size_t i = 0; host[i]; i++) {
    char c = host[i];
    if (c == '\r' || c == '\n' || c == ' ' || c == '\t' || c == ':') return -1;
  }
  char req[640]; size_t rlen = 0;
  if (!fmt_append_str(req, sizeof(req), &rlen, "CONNECT ") ||
      !fmt_append_str(req, sizeof(req), &rlen, host) ||
      !fmt_append_str(req, sizeof(req), &rlen, ":") ||
      !fmt_append_u16(req, sizeof(req), &rlen, port) ||
      !fmt_append_str(req, sizeof(req), &rlen, " HTTP/1.1\r\nHost: ") ||
      !fmt_append_str(req, sizeof(req), &rlen, host) ||
      !fmt_append_str(req, sizeof(req), &rlen, ":") ||
      !fmt_append_u16(req, sizeof(req), &rlen, port) ||
      !fmt_append_str(req, sizeof(req), &rlen, "\r\n\r\n")) {
    return -1;
  }
  if (!write_all(fd, (const uint8_t *)req, rlen)) return -1;
  /* Read header bytes 1 at a time so we never consume TLS ServerHello bytes */
  char resp[4096]; size_t n = 0; int done = 0;
  while (n + 1 < sizeof(resp)) {
    char ch = 0;
    long r = sys3(SYS_READ, fd, (long)&ch, 1);
    if (r <= 0) break;
    resp[n++] = ch;
    if (n >= 4 && resp[n - 4] == '\r' && resp[n - 3] == '\n' &&
        resp[n - 2] == '\r' && resp[n - 1] == '\n') {
      done = 1;
      break;
    }
  }
  if (!done || n < 13) return -1;
  if (!gs_memeq_prefix(resp, n, "HTTP/1.")) return -1;
  if (resp[7] != '0' && resp[7] != '1') return -1;
  if (resp[8] != ' ' || resp[9] != '2' || resp[10] != '0' || resp[11] != '0') return -1;
  if (resp[12] != ' ' && resp[12] != '\r' && resp[12] != '\n') return -1;
  return 0;
}

static int gs_apply_bindtodevice(int fd, const char *ifname) {
  if (!ifname || !ifname[0]) return 0;
  if (!validate_ifname(ifname)) return ERR_BINDTODEVICE;
  char buf[MAX_IFNAME_LEN + 1];
  size_t len = gs_strlen(ifname);
  gs_memset(buf, 0, sizeof(buf));
  gs_memcpy(buf, ifname, len);
  if (sys5(SYS_SETSOCKOPT, fd, SOL_SOCKET, SO_BINDTODEVICE, (long)buf, (long)(len + 1)) != 0) {
    return ERR_BINDTODEVICE;
  }
  return 0;
}

static int tcp_connect_or_proxy(uint32_t dst_ip, uint16_t dst_port, const char *host,
                                int use_proxy, uint32_t proxy_ip, uint16_t proxy_port,
                                int *out_fd) {
  int fd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
  if (fd < 0) return 5;
  if (g_bind_ifname && g_bind_ifname[0]) {
    if (gs_apply_bindtodevice(fd, g_bind_ifname) != 0) {
      sys1(SYS_CLOSE, fd);
      return ERR_BINDTODEVICE;
    }
  }
  struct gs_sockaddr_in sa; gs_memset(&sa, 0, sizeof(sa));
  sa.sin_family = AF_INET;
  sa.sin_port = htons16(use_proxy ? proxy_port : dst_port);
  sa.sin_addr = use_proxy ? proxy_ip : dst_ip;
  if (sys3(SYS_CONNECT, fd, (long)&sa, sizeof(sa)) != 0) {
    sys1(SYS_CLOSE, fd);
    return 6;
  }
  if (use_proxy && gs_http_connect_tunnel(fd, host, dst_port) != 0) {
    sys1(SYS_CLOSE, fd);
    return ERR_PROXY_CONNECT;
  }
  *out_fd = fd;
  return 0;
}

static int run_loopback_selftest(const char *x25519_elf, const char *sys_bundle) {
  struct ca_bundle_stats bst;

  /* 1. Load real system CA bundle (PEM) if provided */
  if (sys_bundle && sys_bundle[0]) {
    int loaded = ca_bundle_load_file(sys_bundle, &bst);
    check(loaded == 1 && bst.parsed >= 100 && bst.ca_true >= 100, "sys_pem_ca_bundle_load");
  }

  /* 2. Generate real Ed25519 keypairs for Root CA, Intermediate CA, Leaf, and Wrong-Key attacker */
  uint8_t root_seed[32], root_pub[32], int_seed[32], int_pub[32];
  uint8_t leaf_seed[32], leaf_pub[32], wrong_seed[32], wrong_pub[32];
  for (int i = 0; i < 32; i++) {
    root_seed[i]  = (uint8_t)(0xA0 + i);
    int_seed[i]   = (uint8_t)(0xB0 + i);
    leaf_seed[i]  = (uint8_t)(0xC0 + i);
    wrong_seed[i] = (uint8_t)(0xD0 + i);
  }
  ed25519_pubkey(root_seed, root_pub);
  ed25519_pubkey(int_seed, int_pub);
  ed25519_pubkey(leaf_seed, leaf_pub);
  ed25519_pubkey(wrong_seed, wrong_pub);

  /* Build REAL Ed25519-signed Root CA -> Intermediate CA -> Leaf, Rogue CA, Expired CA, Non-CA Interm */
  uint8_t root_der[896], interm_der[896], leaf_der[896], rogue_der[896], exp_root[896], bad_interm[896], exp_leaf[896];
  size_t root_len  = build_x509_test_cert(root_der,  "GS-Root-CA", "GS-Root-CA", NULL, "250101000000Z", "300101000000Z", 1, 1, 0xAA, 0, root_pub, root_seed, root_pub);
  size_t inter_len = build_x509_test_cert(interm_der,"GS-Root-CA", "GS-Interm-CA", NULL, "250101000000Z", "280101000000Z", 1, 1, 0xBB, 0xAA, int_pub, root_seed, root_pub);
  size_t leaf_len  = build_x509_test_cert(leaf_der,  "GS-Interm-CA", "api.globalsystem.cc", "api.globalsystem.cc", "260101000000Z", "270601000000Z", 1, 0, 0, 0xBB, leaf_pub, int_seed, int_pub);
  size_t rogue_len = build_x509_test_cert(rogue_der, "Rogue-CA", "api.globalsystem.cc", "api.globalsystem.cc", "260101000000Z", "270601000000Z", 1, 0, 0, 0xCC, leaf_pub, wrong_seed, wrong_pub);
  size_t expr_len  = build_x509_test_cert(exp_root,  "GS-Root-CA", "GS-Root-CA", NULL, "200101000000Z", "250101000000Z", 1, 1, 0xAA, 0, root_pub, root_seed, root_pub);
  size_t badi_len  = build_x509_test_cert(bad_interm,"GS-Root-CA", "GS-Interm-CA", NULL, "250101000000Z", "280101000000Z", 1, 0, 0xBB, 0xAA, int_pub, root_seed, root_pub);
  size_t expl_len  = build_x509_test_cert(exp_leaf,  "GS-Interm-CA", "api.globalsystem.cc", "api.globalsystem.cc", "240101000000Z", "250101000000Z", 1, 0, 0, 0xBB, leaf_pub, int_seed, int_pub);

  /* 3. PEM encode Root CA and decode/load via zero-libc PEM parser */
  char pem_buf[2048];
  size_t pem_len = pem_encode_cert(root_der, root_len, pem_buf, sizeof(pem_buf));
  check(pem_len > 0, "pem_encode_root");
  check(ca_bundle_load_mem((const uint8_t *)pem_buf, pem_len, &bst) == 1 && bst.parsed == 1 && bst.ca_true == 1, "pem_decode_root_bundle");
  const char *bad_pem = "-----BEGIN CERTIFICATE-----\n!!!INVALID!!!\n-----END CERTIFICATE-----\n";
  check(ca_bundle_load_mem((const uint8_t *)bad_pem, gs_strlen(bad_pem), &bst) == 0, "neg_malformed_pem_reject");

  /* Reload valid Root CA PEM bundle for chain tests */
  check(ca_bundle_load_mem((const uint8_t *)pem_buf, pem_len, &bst) == 1, "pem_reload_root");
  uint64_t now_2026 = 1798156800u; /* 2026-12-25 */

  const uint8_t *good_chain[2] = { leaf_der, interm_der };
  size_t good_lens[2] = { leaf_len, inter_len };
  check(x509_verify_chain(good_chain, good_lens, 2, "api.globalsystem.cc", now_2026) == 1, "chain_leaf_interm_root_ok");
  check(x509_verify_chain(good_chain, good_lens, 2, "other.globalsystem.cc", now_2026) == 0, "neg_chain_san_mismatch");

  const uint8_t *rogue_chain[1] = { rogue_der };
  size_t rogue_lens[1] = { rogue_len };
  check(x509_verify_chain(rogue_chain, rogue_lens, 1, "api.globalsystem.cc", now_2026) == 0, "neg_chain_untrusted_root");

  const uint8_t *bad_i_chain[2] = { leaf_der, bad_interm };
  size_t bad_i_lens[2] = { leaf_len, badi_len };
  check(x509_verify_chain(bad_i_chain, bad_i_lens, 2, "api.globalsystem.cc", now_2026) == 0, "neg_chain_non_ca_interm");

  const uint8_t *exp_l_chain[2] = { exp_leaf, interm_der };
  size_t exp_l_lens[2] = { expl_len, inter_len };
  check(x509_verify_chain(exp_l_chain, exp_l_lens, 2, "api.globalsystem.cc", now_2026) == 0, "neg_chain_expired_leaf");

  check(ca_bundle_load_mem(exp_root, expr_len, &bst) == 1, "der_load_expired_root");
  check(x509_verify_chain(good_chain, good_lens, 2, "api.globalsystem.cc", now_2026) == 0, "neg_chain_expired_root");

  /* Reload valid Root CA PEM bundle for live loopback e2e */
  check(ca_bundle_load_mem((const uint8_t *)pem_buf, pem_len, &bst) == 1, "pem_reload_for_e2e");

  /* 4. Live UDP loopback DNS A-record resolving api.globalsystem.cc -> 127.0.0.1 */
  int dfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_DGRAM, 0);
  check(dfd >= 0, "dns_udp_sock");
  struct gs_sockaddr_in dsa; gs_memset(&dsa, 0, sizeof(dsa));
  dsa.sin_family = AF_INET; dsa.sin_port = 0; dsa.sin_addr = 0x0100007fu;
  check(sys3(SYS_BIND, dfd, (long)&dsa, sizeof(dsa)) == 0, "dns_udp_bind");
  uint32_t dsalen = sizeof(dsa);
  check(sys3(SYS_GETSOCKNAME, dfd, (long)&dsa, (long)&dsalen) == 0, "dns_getsockname");
  uint16_t dns_port = htons16(dsa.sin_port);

  long dpid = sys1(SYS_FORK, 0);
  if (dpid == 0) {
    uint8_t q[512]; struct gs_sockaddr_in cli; uint32_t clen = sizeof(cli);
    long n = sys6(SYS_RECVFROM, dfd, (long)q, sizeof(q), 0, (long)&cli, (long)&clen);
    if (n >= 12) {
      uint8_t resp[512]; gs_memcpy(resp, q, (size_t)n);
      put_u16(resp + 2, 0x8180); put_u16(resp + 6, 1);
      size_t p = (size_t)n;
      put_u16(resp + p, 0xc00c); p += 2; put_u16(resp + p, 1); p += 2;
      put_u16(resp + p, 1); p += 2;
      resp[p++]=0; resp[p++]=0; resp[p++]=0; resp[p++]=60;
      put_u16(resp + p, 4); p += 2;
      resp[p++]=127; resp[p++]=0; resp[p++]=0; resp[p++]=1;
      sys6(SYS_SENDTO, dfd, (long)resp, (long)p, 0, (long)&cli, clen);
    }
    sys1(SYS_CLOSE, dfd); sys1(SYS_EXIT, 0);
  }
  uint8_t resolved_ip[4] = {0};
  check(dns_udp_query_a(0x0100007fu, dns_port, 0x4242, "api.globalsystem.cc", resolved_ip) == 1 &&
        resolved_ip[0] == 127 && resolved_ip[1] == 0 && resolved_ip[2] == 0 && resolved_ip[3] == 1,
        "dns_live_udp_resolve_127_0_0_1");
  int dstatus = 0; sys4(SYS_WAIT4, dpid, (long)&dstatus, 0, 0);
  sys1(SYS_CLOSE, dfd);

  /* DNS fail-closed negatives */
  uint8_t loop_pkt[14] = { 0x12,0x34, 0x81,0x80, 0,1, 0,1, 0,0, 0,0, 0xc0,0x0c };
  uint8_t dummy_ip[4];
  check(dns_parse_a_response(loop_pkt, sizeof(loop_pkt), 0x1234, dummy_ip) == 0, "neg_dns_ptr_loop");
  uint8_t nx_pkt[12] = { 0x12,0x34, 0x81,0x83, 0,0, 0,0, 0,0, 0,0 };
  check(dns_parse_a_response(nx_pkt, sizeof(nx_pkt), 0x1234, dummy_ip) == 0, "neg_dns_nxdomain");

  /* 5. Full Unified Live Loopback E2E: resolved IP -> TCP -> TLS 1.3 -> Cert Chain Verify -> HTTP/1.1 200 */
  int lfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
  int one = 1; sys5(SYS_SETSOCKOPT, lfd, SOL_SOCKET, SO_REUSEADDR, (long)&one, sizeof(one));
  struct gs_sockaddr_in sa; gs_memset(&sa, 0, sizeof(sa));
  sa.sin_family = AF_INET; sa.sin_port = 0; sa.sin_addr = 0x0100007fu;
  check(sys3(SYS_BIND, lfd, (long)&sa, sizeof(sa)) == 0, "tcp_bind_loopback");
  uint32_t salen = sizeof(sa);
  check(sys3(SYS_GETSOCKNAME, lfd, (long)&sa, (long)&salen) == 0, "tcp_getsockname");
  check(sys2(SYS_LISTEN, lfd, 2) == 0, "tcp_listen");
  uint16_t port = htons16(sa.sin_port);
  uint32_t dst_ip = ((uint32_t)resolved_ip[0]) | ((uint32_t)resolved_ip[1] << 8) |
                    ((uint32_t)resolved_ip[2] << 16) | ((uint32_t)resolved_ip[3] << 24);

  uint8_t c_priv[32], s_priv[32], c_rand[32], s_rand[32];
  for (int i = 0; i < 32; i++) {
    c_priv[i] = (uint8_t)(0x11 + i); s_priv[i] = (uint8_t)(0x91 + i);
    c_rand[i] = (uint8_t)(0x21 + i); s_rand[i] = (uint8_t)(0xa1 + i);
  }

  /* 5a. Positive e2e: valid chain -> HTTP 200 */
  long pid = sys1(SYS_FORK, 0);
  if (pid == 0) {
    sys1(SYS_CLOSE, lfd);
    int cfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
    struct gs_sockaddr_in dst; gs_memset(&dst, 0, sizeof(dst));
    dst.sin_family = AF_INET; dst.sin_port = htons16(port); dst.sin_addr = dst_ip;
    if (sys3(SYS_CONNECT, cfd, (long)&dst, sizeof(dst)) != 0) sys1(SYS_EXIT, 32);
    uint8_t resp[2048]; size_t rlen = 0;
    int rc = run_verified_client_on_fd(cfd, "api.globalsystem.cc", "/health", now_2026,
                                       x25519_elf, c_priv, c_rand, resp, &rlen);
    sys1(SYS_CLOSE, cfd);
    const char *exp = "HTTP/1.1 200 OK\r\nContent-Length: 23\r\nConnection: close\r\n\r\nGS-UNIFIED-FETCHER-OK!\n";
    if (rc != 0 || rlen != gs_strlen(exp) || gs_memcmp(resp, exp, rlen) != 0) sys1(SYS_EXIT, 40 + rc);
    sys1(SYS_EXIT, 0);
  }
  check(run_loopback_server_once(lfd, x25519_elf, s_priv, s_rand, good_chain, good_lens, 2, 0,
                                 leaf_seed, leaf_pub, wrong_seed, wrong_pub, 0) == 1, "e2e_srv_verified_ok");
  int st1 = 0; sys4(SYS_WAIT4, pid, (long)&st1, 0, 0);
  check(st1 == 0, "e2e_client_verified_exit_0");

  /* 5b. Negative e2e: untrusted CA -> client aborts with rc=20 BEFORE sending HTTP GET */
  long pid2 = sys1(SYS_FORK, 0);
  if (pid2 == 0) {
    sys1(SYS_CLOSE, lfd);
    int cfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
    struct gs_sockaddr_in dst; gs_memset(&dst, 0, sizeof(dst));
    dst.sin_family = AF_INET; dst.sin_port = htons16(port); dst.sin_addr = dst_ip;
    if (sys3(SYS_CONNECT, cfd, (long)&dst, sizeof(dst)) != 0) sys1(SYS_EXIT, 32);
    uint8_t resp[2048]; size_t rlen = 0;
    int rc = run_verified_client_on_fd(cfd, "api.globalsystem.cc", "/health", now_2026,
                                       x25519_elf, c_priv, c_rand, resp, &rlen);
    sys1(SYS_CLOSE, cfd);
    sys1(SYS_EXIT, rc == 20 ? 0 : 99);
  }
  check(run_loopback_server_once(lfd, x25519_elf, s_priv, s_rand, rogue_chain, rogue_lens, 1, 1,
                                 leaf_seed, leaf_pub, wrong_seed, wrong_pub, 0) == 1, "neg_e2e_srv_no_http_on_untrusted");
  int st2 = 0; sys4(SYS_WAIT4, pid2, (long)&st2, 0, 0);
  check(st2 == 0, "neg_e2e_client_abort_rc20");

  /* 5c. Negative e2e: tampered TLS 1.3 CertificateVerify sig -> rc=29 BEFORE HTTP GET */
  long pid3 = sys1(SYS_FORK, 0);
  if (pid3 == 0) {
    sys1(SYS_CLOSE, lfd);
    int cfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
    struct gs_sockaddr_in dst; gs_memset(&dst, 0, sizeof(dst));
    dst.sin_family = AF_INET; dst.sin_port = htons16(port); dst.sin_addr = dst_ip;
    if (sys3(SYS_CONNECT, cfd, (long)&dst, sizeof(dst)) != 0) sys1(SYS_EXIT, 32);
    uint8_t resp[2048]; size_t rlen = 0;
    int rc = run_verified_client_on_fd(cfd, "api.globalsystem.cc", "/health", now_2026,
                                       x25519_elf, c_priv, c_rand, resp, &rlen);
    sys1(SYS_CLOSE, cfd);
    sys1(SYS_EXIT, rc == 29 ? 0 : 99);
  }
  check(run_loopback_server_once(lfd, x25519_elf, s_priv, s_rand, good_chain, good_lens, 2, 1,
                                 leaf_seed, leaf_pub, wrong_seed, wrong_pub, 1) == 1, "neg_e2e_srv_tampered_cv");
  int st3 = 0; sys4(SYS_WAIT4, pid3, (long)&st3, 0, 0);
  check(st3 == 0, "neg_e2e_client_tampered_cv_rc29");

  /* 5d. Negative e2e: wrong-key TLS 1.3 CertificateVerify -> rc=29 BEFORE HTTP GET */
  long pid4 = sys1(SYS_FORK, 0);
  if (pid4 == 0) {
    sys1(SYS_CLOSE, lfd);
    int cfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
    struct gs_sockaddr_in dst; gs_memset(&dst, 0, sizeof(dst));
    dst.sin_family = AF_INET; dst.sin_port = htons16(port); dst.sin_addr = dst_ip;
    if (sys3(SYS_CONNECT, cfd, (long)&dst, sizeof(dst)) != 0) sys1(SYS_EXIT, 32);
    uint8_t resp[2048]; size_t rlen = 0;
    int rc = run_verified_client_on_fd(cfd, "api.globalsystem.cc", "/health", now_2026,
                                       x25519_elf, c_priv, c_rand, resp, &rlen);
    sys1(SYS_CLOSE, cfd);
    sys1(SYS_EXIT, rc == 29 ? 0 : 99);
  }
  check(run_loopback_server_once(lfd, x25519_elf, s_priv, s_rand, good_chain, good_lens, 2, 1,
                                 leaf_seed, leaf_pub, wrong_seed, wrong_pub, 2) == 1, "neg_e2e_srv_wrong_key_cv");
  int st4 = 0; sys4(SYS_WAIT4, pid4, (long)&st4, 0, 0);
  check(st4 == 0, "neg_e2e_client_wrong_key_cv_rc29");

  /* 5e. Negative e2e: mismatched alg TLS 1.3 CertificateVerify -> rc=29 BEFORE HTTP GET */
  long pid5 = sys1(SYS_FORK, 0);
  if (pid5 == 0) {
    sys1(SYS_CLOSE, lfd);
    int cfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
    struct gs_sockaddr_in dst; gs_memset(&dst, 0, sizeof(dst));
    dst.sin_family = AF_INET; dst.sin_port = htons16(port); dst.sin_addr = dst_ip;
    if (sys3(SYS_CONNECT, cfd, (long)&dst, sizeof(dst)) != 0) sys1(SYS_EXIT, 32);
    uint8_t resp[2048]; size_t rlen = 0;
    int rc = run_verified_client_on_fd(cfd, "api.globalsystem.cc", "/health", now_2026,
                                       x25519_elf, c_priv, c_rand, resp, &rlen);
    sys1(SYS_CLOSE, cfd);
    sys1(SYS_EXIT, rc == 29 ? 0 : 99);
  }
  check(run_loopback_server_once(lfd, x25519_elf, s_priv, s_rand, good_chain, good_lens, 2, 1,
                                 leaf_seed, leaf_pub, wrong_seed, wrong_pub, 3) == 1, "neg_e2e_srv_alg_mismatch_cv");
  int st5 = 0; sys4(SYS_WAIT4, pid5, (long)&st5, 0, 0);
  check(st5 == 0, "neg_e2e_client_alg_mismatch_cv_rc29");
  sys1(SYS_CLOSE, lfd);

  /* 6. Real Cryptographic X.509 Chain Signature Negative Tests (Ed25519) */
  {
    uint8_t bad_sig_leaf[896];
    gs_memcpy(bad_sig_leaf, leaf_der, leaf_len);
    bad_sig_leaf[leaf_len - 1] ^= 0x40;
    const uint8_t *bc[2] = { bad_sig_leaf, interm_der };
    const size_t bl[2] = { leaf_len, inter_len };
    check(x509_verify_chain(bc, bl, 2, "api.globalsystem.cc", now_2026) == 0, "neg_x509_tampered_sig");

    uint8_t bad_tbs_leaf[896];
    gs_memcpy(bad_tbs_leaf, leaf_der, leaf_len);
    bad_tbs_leaf[40] ^= 0x01;
    const uint8_t *bt[2] = { bad_tbs_leaf, interm_der };
    check(x509_verify_chain(bt, bl, 2, "api.globalsystem.cc", now_2026) == 0, "neg_x509_tampered_tbs");

    uint8_t wrong_signed_leaf[896];
    size_t ws_len = build_x509_test_cert(wrong_signed_leaf, "GS-Interm-CA", "api.globalsystem.cc", "api.globalsystem.cc",
                                         "260101000000Z", "270601000000Z", 1, 0, 0, 0xBB, leaf_pub, wrong_seed, wrong_pub);
    const uint8_t *bw[2] = { wrong_signed_leaf, interm_der };
    const size_t bwl[2] = { ws_len, inter_len };
    check(x509_verify_chain(bw, bwl, 2, "api.globalsystem.cc", now_2026) == 0, "neg_x509_wrong_issuer_key");
  }

  /* 7. Real OpenSSL KAT Verification: Ed25519 + ECDSA P-256 + RSA-2048 PSS & PKCS#1 v1.5 */
  {
    struct x509_info ki;
    uint8_t tsig[256];

    /* 7a. Ed25519 (OpenSSL-signed cert + TLS 1.3 CV) */
    check(x509_parse_der(KAT_ED_CERT, sizeof(KAT_ED_CERT), NULL, &ki) && x509_verify_cert_sig(&ki, &ki), "kat_ed25519_x509_pass");
    check(gs_tls13_verify_cv(TLS_SIG_ED25519, KAT_ED_SPKI, sizeof(KAT_ED_SPKI), KAT_CV_TH, 32, KAT_ED_CV_SIG, sizeof(KAT_ED_CV_SIG)) == 1, "kat_ed25519_cv_pass");
    gs_memcpy(tsig, KAT_ED_CV_SIG, sizeof(KAT_ED_CV_SIG)); tsig[0] ^= 0x01;
    check(gs_tls13_verify_cv(TLS_SIG_ED25519, KAT_ED_SPKI, sizeof(KAT_ED_SPKI), KAT_CV_TH, 32, tsig, sizeof(KAT_ED_CV_SIG)) == 0, "kat_ed25519_cv_tamper_neg");
    check(gs_tls13_verify_cv(TLS_SIG_ECDSA_P256_SHA256, KAT_ED_SPKI, sizeof(KAT_ED_SPKI), KAT_CV_TH, 32, KAT_ED_CV_SIG, sizeof(KAT_ED_CV_SIG)) == 0, "kat_ed25519_alg_mismatch_neg");

    /* 7b. ECDSA P-256 (OpenSSL-signed cert + TLS 1.3 CV) */
    check(x509_parse_der(KAT_EC_CERT, sizeof(KAT_EC_CERT), NULL, &ki) && x509_verify_cert_sig(&ki, &ki), "kat_ecdsa_p256_x509_pass");
    check(gs_tls13_verify_cv(TLS_SIG_ECDSA_P256_SHA256, KAT_EC_SPKI, sizeof(KAT_EC_SPKI), KAT_CV_TH, 32, KAT_EC_CV_SIG, sizeof(KAT_EC_CV_SIG)) == 1, "kat_ecdsa_p256_cv_pass");
    gs_memcpy(tsig, KAT_EC_CV_SIG, sizeof(KAT_EC_CV_SIG)); tsig[sizeof(KAT_EC_CV_SIG) - 1] ^= 0x01;
    check(gs_tls13_verify_cv(TLS_SIG_ECDSA_P256_SHA256, KAT_EC_SPKI, sizeof(KAT_EC_SPKI), KAT_CV_TH, 32, tsig, sizeof(KAT_EC_CV_SIG)) == 0, "kat_ecdsa_p256_cv_tamper_neg");
    check(gs_tls13_verify_cv(TLS_SIG_ECDSA_P256_SHA256, KAT_EC_WRONG_SPKI, sizeof(KAT_EC_WRONG_SPKI), KAT_CV_TH, 32, KAT_EC_CV_SIG, sizeof(KAT_EC_CV_SIG)) == 0, "kat_ecdsa_p256_cv_wrong_key_neg");
    check(gs_tls13_verify_cv(TLS_SIG_RSA_PSS_SHA256, KAT_EC_SPKI, sizeof(KAT_EC_SPKI), KAT_CV_TH, 32, KAT_EC_CV_SIG, sizeof(KAT_EC_CV_SIG)) == 0, "kat_ecdsa_p256_alg_mismatch_neg");

    /* 7c. RSA-2048 PKCS#1 v1.5 (OpenSSL-signed cert) */
    check(x509_parse_der(KAT_RSA_CERT_PKCS1, sizeof(KAT_RSA_CERT_PKCS1), NULL, &ki) && x509_verify_cert_sig(&ki, &ki), "kat_rsa_pkcs1_x509_pass");
    {
      uint8_t bad_rsa[sizeof(KAT_RSA_CERT_PKCS1)];
      gs_memcpy(bad_rsa, KAT_RSA_CERT_PKCS1, sizeof(KAT_RSA_CERT_PKCS1));
      bad_rsa[sizeof(bad_rsa) - 1] ^= 0x01;
      check(x509_parse_der(bad_rsa, sizeof(bad_rsa), NULL, &ki) && x509_verify_cert_sig(&ki, &ki) == 0, "kat_rsa_pkcs1_tamper_neg");
    }

    /* 7d. RSA-2048 PSS-SHA256 (OpenSSL-signed cert + TLS 1.3 CV) */
    check(x509_parse_der(KAT_RSA_CERT_PSS, sizeof(KAT_RSA_CERT_PSS), NULL, &ki) && x509_verify_cert_sig(&ki, &ki), "kat_rsa_pss_x509_pass");
    check(gs_tls13_verify_cv(TLS_SIG_RSA_PSS_SHA256, KAT_RSA_SPKI, sizeof(KAT_RSA_SPKI), KAT_CV_TH, 32, KAT_RSA_PSS_CV_SIG, sizeof(KAT_RSA_PSS_CV_SIG)) == 1, "kat_rsa_pss_cv_pass");
    gs_memcpy(tsig, KAT_RSA_PSS_CV_SIG, sizeof(KAT_RSA_PSS_CV_SIG)); tsig[10] ^= 0x01;
    check(gs_tls13_verify_cv(TLS_SIG_RSA_PSS_SHA256, KAT_RSA_SPKI, sizeof(KAT_RSA_SPKI), KAT_CV_TH, 32, tsig, sizeof(KAT_RSA_PSS_CV_SIG)) == 0, "kat_rsa_pss_cv_tamper_neg");
    check(gs_tls13_verify_cv(TLS_SIG_RSA_PSS_SHA256, KAT_RSA_WRONG_SPKI, sizeof(KAT_RSA_WRONG_SPKI), KAT_CV_TH, 32, KAT_RSA_PSS_CV_SIG, sizeof(KAT_RSA_PSS_CV_SIG)) == 0, "kat_rsa_pss_cv_wrong_key_neg");
    check(gs_tls13_verify_cv(TLS_SIG_ED25519, KAT_RSA_SPKI, sizeof(KAT_RSA_SPKI), KAT_CV_TH, 32, KAT_RSA_PSS_CV_SIG, sizeof(KAT_RSA_PSS_CV_SIG)) == 0, "kat_rsa_pss_alg_mismatch_neg");

    /* 7e. ECDSA P-384 / secp384r1 (OpenSSL-signed certs + TLS 1.3 CV + fail-closed negatives) */
    check(p384_on_curve(&P384_GX, &P384_GY) == 1, "p384_on_curve_gen_pass");
    {
      u384 bad_y = P384_GY;
      bad_y.d[0] ^= 1ULL;
      check(p384_on_curve(&P384_GX, &bad_y) == 0, "p384_off_curve_neg");
    }
    check(x509_parse_der(KAT_P384_CERT, sizeof(KAT_P384_CERT), NULL, &ki) && x509_verify_cert_sig(&ki, &ki), "kat_ecdsa_p384_x509_pass");
    check(x509_parse_der(KAT_P384_SHA256_CERT, sizeof(KAT_P384_SHA256_CERT), NULL, &ki) && x509_verify_cert_sig(&ki, &ki), "kat_ecdsa_p384_x509_sha256_pass");
    {
      uint8_t bad_p384[sizeof(KAT_P384_CERT)];
      gs_memcpy(bad_p384, KAT_P384_CERT, sizeof(KAT_P384_CERT));
      bad_p384[sizeof(bad_p384) - 1] ^= 0x01;
      check(x509_parse_der(bad_p384, sizeof(bad_p384), NULL, &ki) && x509_verify_cert_sig(&ki, &ki) == 0, "kat_ecdsa_p384_x509_tamper_sig_neg");
      gs_memcpy(bad_p384, KAT_P384_CERT, sizeof(KAT_P384_CERT));
      /* Tamper TBS byte inside CN ("p384.test.gs" -> "q384.test.gs") */
      size_t tbs_hit = 0;
      for (size_t idx = 0; idx + 4 < sizeof(bad_p384); idx++) {
        if (bad_p384[idx] == 'p' && bad_p384[idx+1] == '3' && bad_p384[idx+2] == '8' && bad_p384[idx+3] == '4') {
          bad_p384[idx] = 'q'; tbs_hit = 1; break;
        }
      }
      check(tbs_hit == 1 && x509_parse_der(bad_p384, sizeof(bad_p384), NULL, &ki) && x509_verify_cert_sig(&ki, &ki) == 0, "kat_ecdsa_p384_x509_tamper_tbs_neg");
    }
    check(gs_tls13_verify_cv(TLS_SIG_ECDSA_P384_SHA384, KAT_P384_SPKI, sizeof(KAT_P384_SPKI), KAT_CV_TH, 32, KAT_P384_CV_SIG, sizeof(KAT_P384_CV_SIG)) == 1, "kat_ecdsa_p384_cv_pass");
    check(gs_tls13_verify_cv(TLS_SIG_ECDSA_P384_SHA384, KAT_P384_SPKI, sizeof(KAT_P384_SPKI), KAT_CV_TH48, 48, KAT_P384_CV48_SIG, sizeof(KAT_P384_CV48_SIG)) == 1, "kat_ecdsa_p384_cv48_pass");
    gs_memcpy(tsig, KAT_P384_CV_SIG, sizeof(KAT_P384_CV_SIG)); tsig[sizeof(KAT_P384_CV_SIG) - 1] ^= 0x01;
    check(gs_tls13_verify_cv(TLS_SIG_ECDSA_P384_SHA384, KAT_P384_SPKI, sizeof(KAT_P384_SPKI), KAT_CV_TH, 32, tsig, sizeof(KAT_P384_CV_SIG)) == 0, "kat_ecdsa_p384_cv_tamper_neg");
    check(gs_tls13_verify_cv(TLS_SIG_ECDSA_P384_SHA384, KAT_P384_WRONG_SPKI, sizeof(KAT_P384_WRONG_SPKI), KAT_CV_TH, 32, KAT_P384_CV_SIG, sizeof(KAT_P384_CV_SIG)) == 0, "kat_ecdsa_p384_cv_wrong_key_neg");
    check(gs_tls13_verify_cv(TLS_SIG_ECDSA_P256_SHA256, KAT_P384_SPKI, sizeof(KAT_P384_SPKI), KAT_CV_TH, 32, KAT_P384_CV_SIG, sizeof(KAT_P384_CV_SIG)) == 0, "kat_ecdsa_p384_curve_mismatch_p256_scheme_neg");
    check(gs_tls13_verify_cv(TLS_SIG_ECDSA_P384_SHA384, KAT_EC_SPKI, sizeof(KAT_EC_SPKI), KAT_CV_TH, 32, KAT_EC_CV_SIG, sizeof(KAT_EC_CV_SIG)) == 0, "kat_ecdsa_p256_curve_mismatch_p384_scheme_neg");
    check(gs_tls13_verify_cv(TLS_SIG_RSA_PSS_SHA384, KAT_P384_SPKI, sizeof(KAT_P384_SPKI), KAT_CV_TH, 32, KAT_P384_CV_SIG, sizeof(KAT_P384_CV_SIG)) == 0, "kat_ecdsa_p384_alg_mismatch_rsa_neg");
    {
      const uint8_t *rb = NULL, *sb = NULL; size_t rl = 0, sl = 0;
      gs_memcpy(tsig, KAT_P384_CV_SIG, sizeof(KAT_P384_CV_SIG));
      tsig[sizeof(KAT_P384_CV_SIG)] = 0x00;
      check(gs_parse_der_ecdsa_sig_max(tsig, sizeof(KAT_P384_CV_SIG) + 1, 48, &rb, &rl, &sb, &sl) == 0, "kat_ecdsa_p384_der_trailing_neg");
    }
  }

  /* 6. TLS 1.3 record-layer regressions: CCS (ct=20), Alert (ct=21), fragmented RFC 8446 Cert/CV, NST, KeyUpdate */
  {
    uint8_t s_priv[32], c_priv[32], c_rand[32], s_rand[32], sid[32];
    for (int i = 0; i < 32; i++) {
      s_priv[i] = (uint8_t)(0x41 + i); c_priv[i] = (uint8_t)(0x51 + i);
      c_rand[i] = (uint8_t)(0x61 + i); s_rand[i] = (uint8_t)(0x71 + i);
      sid[i]    = (uint8_t)(0x81 + i);
    }
    const uint8_t *chain2[2] = { leaf_der, interm_der };
    size_t clens2[2] = { leaf_len, inter_len };

    /* 6a. CCS (ct=20) skipped cleanly before encrypted Certificate */
    {
      int lfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
      int one = 1; sys5(SYS_SETSOCKOPT, lfd, SOL_SOCKET, SO_REUSEADDR, (long)&one, sizeof(one));
      struct gs_sockaddr_in sa; gs_memset(&sa, 0, sizeof(sa));
      sa.sin_family = AF_INET; sa.sin_addr = 0x0100007fu;
      sys3(SYS_BIND, lfd, (long)&sa, sizeof(sa)); sys2(SYS_LISTEN, lfd, 4);
      unsigned int salen = sizeof(sa); sys3(SYS_GETSOCKNAME, lfd, (long)&sa, (long)&salen);
      long pid = sys1(SYS_FORK, 0);
      if (pid == 0) {
        int afd = (int)sys3(SYS_ACCEPT, lfd, 0, 0);
        uint8_t ch[384], sh[384], cp[32], sp[32], shd[32], ct = 0; size_t chl = 0;
        int ok = tls13_recv_rec(afd, &ct, ch, sizeof(ch), &chl) && ct == 22 && parse_client_hello(ch, chl, cp);
        ok &= gs_x25519_exec(x25519_elf, 1, s_priv, NULL, sp);
        size_t shl = build_server_hello(sh, s_rand, 0x1302, sp);
        ok &= tls13_send_rec(afd, 22, sh, shl);
        ok &= gs_x25519_exec(x25519_elf, 0, s_priv, cp, shd);
        struct tls_keys keys; derive_tls_keys(shd, ch, chl, sh, shl, &keys);
        uint8_t rec[2100], pt[2048], cm[1536], s_vd[32], ict = 0; size_t rb = 0, pl = 0;
        ok &= tls13_recv_rec(afd, &ct, rec + 5, sizeof(rec) - 5, &rb) && ct == 23;
        uint8_t ccs = 0x01;
        ok &= tls13_send_rec(afd, 20, &ccs, 1); /* Middlebox-compat CCS before Cert! */
        size_t cml = tls13_build_cert_msg(cm, sizeof(cm), chain2, clens2, 2);
        size_t rl = tls13_seal_record(keys.s_key, keys.s_iv, 0, 22, cm, cml, rec, sizeof(rec));
        ok &= rl > 0 && write_all(afd, rec, rl);
        uint8_t cv_tx[64], cv_th[32], cv_c[160], cv_s[64], cv_m[128];
        gs_memcpy(cv_tx, keys.tx_hash, 32); sha256_once(cm, cml, cv_tx + 32); sha256_once(cv_tx, 64, cv_th);
        size_t cl = gs_tls13_build_cv_content(cv_c, cv_th, 32);
        ed25519_sign(leaf_seed, leaf_pub, cv_c, cl, cv_s);
        size_t cvml = tls13_build_cv_msg(cv_m, sizeof(cv_m), TLS_SIG_ED25519, cv_s, 64);
        rl = tls13_seal_record(keys.s_key, keys.s_iv, 1, 22, cv_m, cvml, rec, sizeof(rec));
        ok &= rl > 0 && write_all(afd, rec, rl);
        hmac_sha256(keys.s_fin, 32, keys.tx_hash, 32, s_vd);
        rl = tls13_seal_record(keys.s_key, keys.s_iv, 2, 22, s_vd, 32, rec, sizeof(rec));
        ok &= rl > 0 && write_all(afd, rec, rl);
        ok &= tls13_recv_rec(afd, &ct, rec + 5, sizeof(rec) - 5, &rb) && ct == 23;
        const char *hrsp = "HTTP/1.1 200 OK\r\nContent-Length: 6\r\n\r\nCCS-OK";
        rl = tls13_seal_record(keys.s_key, keys.s_iv, 3, 23, (const uint8_t *)hrsp, gs_strlen(hrsp), rec, sizeof(rec));
        ok &= rl > 0 && write_all(afd, rec, rl);
        sys1(SYS_CLOSE, afd); sys1(SYS_CLOSE, lfd); sys1(SYS_EXIT, ok ? 0 : 1);
      }
      int cfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
      sys3(SYS_CONNECT, cfd, (long)&sa, sizeof(sa));
      uint8_t resp[256]; size_t rlen = 0;
      int crc = run_verified_client_on_fd(cfd, "api.globalsystem.cc", "/health", now_2026,
                                          x25519_elf, c_priv, c_rand, resp, &rlen);
      sys1(SYS_CLOSE, cfd); sys1(SYS_CLOSE, lfd);
      int wst = 0; sys4(SYS_WAIT4, pid, (long)&wst, 0, 0);
      check(crc == 0 && rlen > 0 && wst == 0, "tls13_ccs_skip_before_cert_ok");
    }

    /* 6b. Malformed CCS (len=2) rejected fail-closed */
    {
      int lfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
      int one = 1; sys5(SYS_SETSOCKOPT, lfd, SOL_SOCKET, SO_REUSEADDR, (long)&one, sizeof(one));
      struct gs_sockaddr_in sa; gs_memset(&sa, 0, sizeof(sa));
      sa.sin_family = AF_INET; sa.sin_addr = 0x0100007fu;
      sys3(SYS_BIND, lfd, (long)&sa, sizeof(sa)); sys2(SYS_LISTEN, lfd, 4);
      unsigned int salen = sizeof(sa); sys3(SYS_GETSOCKNAME, lfd, (long)&sa, (long)&salen);
      long pid = sys1(SYS_FORK, 0);
      if (pid == 0) {
        int afd = (int)sys3(SYS_ACCEPT, lfd, 0, 0);
        uint8_t ch[384], sh[384], cp[32], sp[32], ct = 0; size_t chl = 0;
        tls13_recv_rec(afd, &ct, ch, sizeof(ch), &chl);
        parse_client_hello(ch, chl, cp);
        gs_x25519_exec(x25519_elf, 1, s_priv, NULL, sp);
        size_t shl = build_server_hello(sh, s_rand, 0x1302, sp);
        tls13_send_rec(afd, 22, sh, shl);
        uint8_t bad_ccs[2] = { 0x01, 0x02 };
        tls13_send_rec(afd, 20, bad_ccs, 2);
        sys1(SYS_CLOSE, afd); sys1(SYS_CLOSE, lfd); sys1(SYS_EXIT, 0);
      }
      int cfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
      sys3(SYS_CONNECT, cfd, (long)&sa, sizeof(sa));
      uint8_t resp[64]; size_t rlen = 0;
      int crc = run_verified_client_on_fd(cfd, "api.globalsystem.cc", "/health", now_2026,
                                          x25519_elf, c_priv, c_rand, resp, &rlen);
      sys1(SYS_CLOSE, cfd); sys1(SYS_CLOSE, lfd);
      int wst = 0; sys4(SYS_WAIT4, pid, (long)&wst, 0, 0);
      check(crc == ERR_TLS_CCS_BAD, "tls13_ccs_malformed_rejected");
    }

    /* 6c. Plaintext Alert (ct=21, fatal=2, handshake_failure=40) decoded cleanly */
    {
      int lfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
      int one = 1; sys5(SYS_SETSOCKOPT, lfd, SOL_SOCKET, SO_REUSEADDR, (long)&one, sizeof(one));
      struct gs_sockaddr_in sa; gs_memset(&sa, 0, sizeof(sa));
      sa.sin_family = AF_INET; sa.sin_addr = 0x0100007fu;
      sys3(SYS_BIND, lfd, (long)&sa, sizeof(sa)); sys2(SYS_LISTEN, lfd, 4);
      unsigned int salen = sizeof(sa); sys3(SYS_GETSOCKNAME, lfd, (long)&sa, (long)&salen);
      long pid = sys1(SYS_FORK, 0);
      if (pid == 0) {
        int afd = (int)sys3(SYS_ACCEPT, lfd, 0, 0);
        uint8_t ch[512], ct = 0; size_t chl = 0;
        tls13_recv_rec(afd, &ct, ch, sizeof(ch), &chl);
        uint8_t al[2] = { 2, 40 };
        tls13_send_rec(afd, 21, al, 2);
        sys1(SYS_CLOSE, afd); sys1(SYS_CLOSE, lfd); sys1(SYS_EXIT, 0);
      }
      int cfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
      sys3(SYS_CONNECT, cfd, (long)&sa, sizeof(sa));
      uint8_t resp[64]; size_t rlen = 0;
      int crc = run_tls13_rfc8446_on_fd(cfd, "api.globalsystem.cc", "/health", now_2026,
                                        x25519_elf, c_priv, c_rand, sid, -1, resp, sizeof(resp), &rlen);
      sys1(SYS_CLOSE, cfd); sys1(SYS_CLOSE, lfd);
      int wst = 0; sys4(SYS_WAIT4, pid, (long)&wst, 0, 0);
      check(crc == ERR_TLS_ALERT_PLAIN && g_last_alert_level == 2 && g_last_alert_desc == 40,
            "tls13_alert_plaintext_decoded");
    }

    /* 6d. Encrypted Alert (inner_ct=21, fatal=2, bad_certificate=42) decoded cleanly */
    {
      int lfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
      int one = 1; sys5(SYS_SETSOCKOPT, lfd, SOL_SOCKET, SO_REUSEADDR, (long)&one, sizeof(one));
      struct gs_sockaddr_in sa; gs_memset(&sa, 0, sizeof(sa));
      sa.sin_family = AF_INET; sa.sin_addr = 0x0100007fu;
      sys3(SYS_BIND, lfd, (long)&sa, sizeof(sa)); sys2(SYS_LISTEN, lfd, 4);
      unsigned int salen = sizeof(sa); sys3(SYS_GETSOCKNAME, lfd, (long)&sa, (long)&salen);
      long pid = sys1(SYS_FORK, 0);
      if (pid == 0) {
        int afd = (int)sys3(SYS_ACCEPT, lfd, 0, 0);
        uint8_t ch[512], sh[384], cp[32], sp[32], shd[32], ct = 0; size_t chl = 0;
        tls13_recv_rec(afd, &ct, ch, sizeof(ch), &chl);
        parse_client_hello(ch, chl, cp);
        gs_x25519_exec(x25519_elf, 1, s_priv, NULL, sp);
        size_t shl = build_server_hello(sh, s_rand, 0x1302, sp);
        tls13_send_rec(afd, 22, sh, shl);
        gs_x25519_exec(x25519_elf, 0, s_priv, cp, shd);
        struct gs_sha384_ctx tx; sha384_init(&tx); sha384_update(&tx, ch, chl); sha384_update(&tx, sh, shl);
        uint8_t th[48], z48[48], eh[48], e[48], de[48], hs[48], shs[48], sk[32], siv[12];
        gs_memset(z48, 0, 48); sha384_final(&tx, th); sha384_once((const uint8_t *)"", 0, eh);
        hkdf_extract_384(NULL, 0, z48, 48, e);
        hkdf_expand_label_384(e, "derived", eh, 48, de, 48);
        hkdf_extract_384(de, 48, shd, 32, hs);
        hkdf_expand_label_384(hs, "s hs traffic", th, 48, shs, 48);
        hkdf_expand_label_384(shs, "key", NULL, 0, sk, 32);
        hkdf_expand_label_384(shs, "iv",  NULL, 0, siv, 12);
        uint8_t al[2] = { 2, 42 };
        size_t rl = tls13_seal_record(sk, siv, 0, 21, al, 2, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        write_all(afd, g_tls_rec_buf, rl);
        sys1(SYS_CLOSE, afd); sys1(SYS_CLOSE, lfd); sys1(SYS_EXIT, 0);
      }
      int cfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
      sys3(SYS_CONNECT, cfd, (long)&sa, sizeof(sa));
      uint8_t resp[64]; size_t rlen = 0;
      int crc = run_tls13_rfc8446_on_fd(cfd, "api.globalsystem.cc", "/health", now_2026,
                                        x25519_elf, c_priv, c_rand, sid, -1, resp, sizeof(resp), &rlen);
      sys1(SYS_CLOSE, cfd); sys1(SYS_CLOSE, lfd);
      int wst = 0; sys4(SYS_WAIT4, pid, (long)&wst, 0, 0);
      check(crc == ERR_TLS_ALERT_ENC && g_last_alert_level == 2 && g_last_alert_desc == 42,
            "tls13_alert_encrypted_decoded");
    }

    /* 6e. Full RFC 8446 TLS_AES_256_GCM_SHA384 loopback: CCS + EE + fragmented Cert (2 recs)
     *     + fragmented CV (2 recs) + Finished + NewSessionTicket + KeyUpdate + 200 OK + close_notify */
    for (int mode = 0; mode < 2; mode++) {
      int lfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
      int one = 1; sys5(SYS_SETSOCKOPT, lfd, SOL_SOCKET, SO_REUSEADDR, (long)&one, sizeof(one));
      struct gs_sockaddr_in sa; gs_memset(&sa, 0, sizeof(sa));
      sa.sin_family = AF_INET; sa.sin_addr = 0x0100007fu;
      sys3(SYS_BIND, lfd, (long)&sa, sizeof(sa)); sys2(SYS_LISTEN, lfd, 4);
      unsigned int salen = sizeof(sa); sys3(SYS_GETSOCKNAME, lfd, (long)&sa, (long)&salen);
      long pid = sys1(SYS_FORK, 0);
      if (pid == 0) {
        int afd = (int)sys3(SYS_ACCEPT, lfd, 0, 0);
        uint8_t ch[512], sh[384], cp[32], sp[32], shd[32], ct = 0; size_t chl = 0;
        int ok = tls13_recv_rec(afd, &ct, ch, sizeof(ch), &chl) && ct == 22 && parse_client_hello(ch, chl, cp);
        ok &= gs_x25519_exec(x25519_elf, 1, s_priv, NULL, sp);
        size_t shl = build_server_hello(sh, s_rand, 0x1302, sp);
        ok &= tls13_send_rec(afd, 22, sh, shl);
        uint8_t ccs = 0x01;
        ok &= tls13_send_rec(afd, 20, &ccs, 1);
        ok &= gs_x25519_exec(x25519_elf, 0, s_priv, cp, shd);
        struct gs_sha384_ctx tx; sha384_init(&tx); sha384_update(&tx, ch, chl); sha384_update(&tx, sh, shl);
        uint8_t th[48], z48[48], eh[48], e[48], de[48], hs[48], dhs[48], master[48];
        uint8_t chs[48], shs[48], sk[32], siv[12], sfin[48];
        gs_memset(z48, 0, 48); sha384_final(&tx, th); sha384_once((const uint8_t *)"", 0, eh);
        hkdf_extract_384(NULL, 0, z48, 48, e);
        hkdf_expand_label_384(e, "derived", eh, 48, de, 48);
        hkdf_extract_384(de, 48, shd, 32, hs);
        hkdf_expand_label_384(hs, "c hs traffic", th, 48, chs, 48);
        hkdf_expand_label_384(hs, "s hs traffic", th, 48, shs, 48);
        hkdf_expand_label_384(shs, "key", NULL, 0, sk, 32);
        hkdf_expand_label_384(shs, "iv",  NULL, 0, siv, 12);
        hkdf_expand_label_384(shs, "finished", NULL, 0, sfin, 48);
        hkdf_expand_label_384(hs, "derived", eh, 48, dhs, 48);
        hkdf_extract_384(dhs, 48, z48, 48, master);

        uint64_t sseq = 0;
        /* EncryptedExtensions (empty list: 08 00 00 02 00 00) */
        uint8_t ee[6] = { 8, 0, 0, 2, 0, 0 };
        size_t rl = tls13_seal_record(sk, siv, sseq++, 22, ee, 6, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        sha384_update(&tx, ee, 6);

        /* Certificate fragmented across 2 TLS records */
        uint8_t cm[1536];
        size_t cml = tls13_build_cert_msg(cm, sizeof(cm), chain2, clens2, 2);
        size_t split = cml / 2;
        rl = tls13_seal_record(sk, siv, sseq++, 22, cm, split, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        rl = tls13_seal_record(sk, siv, sseq++, 22, cm + split, cml - split, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        sha384_update(&tx, cm, cml);
        uint8_t th_cert[48]; sha384_final(&tx, th_cert);

        /* CertificateVerify fragmented across 2 TLS records */
        uint8_t cv_c[160], cv_s[64], cv_m[128];
        size_t cl = gs_tls13_build_cv_content(cv_c, th_cert, 48);
        ed25519_sign(leaf_seed, leaf_pub, cv_c, cl, cv_s);
        if (mode == 1) cv_s[0] ^= 0x55; /* Tamper CV signature */
        size_t cvml = tls13_build_cv_msg(cv_m, sizeof(cv_m), TLS_SIG_ED25519, cv_s, 64);
        size_t csplit = 19;
        rl = tls13_seal_record(sk, siv, sseq++, 22, cv_m, csplit, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        rl = tls13_seal_record(sk, siv, sseq++, 22, cv_m + csplit, cvml - csplit, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        sha384_update(&tx, cv_m, cvml);
        uint8_t th_cv[48]; sha384_final(&tx, th_cv);

        /* Server Finished (20) */
        uint8_t sf[52]; sf[0] = 20; put_u24(sf + 1, 48);
        hmac_sha384(sfin, 48, th_cv, 48, sf + 4);
        rl = tls13_seal_record(sk, siv, sseq++, 22, sf, 52, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        sha384_update(&tx, sf, 52);
        uint8_t th_sf[48]; sha384_final(&tx, th_sf);

        if (mode == 1) {
          uint8_t tmp[5]; long nr = sys3(SYS_READ, afd, (long)tmp, 5);
          sys1(SYS_CLOSE, afd); sys1(SYS_CLOSE, lfd); sys1(SYS_EXIT, (ok && nr <= 0) ? 0 : 1);
        }

        /* Read Client CCS + Client Finished + Encrypted HTTP GET */
        uint8_t sap[48], sap_k[32], sap_iv[12];
        hkdf_expand_label_384(master, "s ap traffic", th_sf, 48, sap, 48);
        hkdf_expand_label_384(sap, "key", NULL, 0, sap_k, 32);
        hkdf_expand_label_384(sap, "iv",  NULL, 0, sap_iv, 12);
        uint64_t aseq = 0;
        size_t rb = 0;
        int rrc = tls13_recv_rec_skip_ccs(afd, &ct, g_tls_rec_buf + 5, TLS13_MAX_CT, &rb); /* Client Finished */
        ok &= (rrc == 1 && ct == 23);
        rrc = tls13_recv_rec_skip_ccs(afd, &ct, g_tls_rec_buf + 5, TLS13_MAX_CT, &rb); /* HTTP GET */
        ok &= (rrc == 1 && ct == 23);

        /* Post-handshake NewSessionTicket (type=4) */
        uint8_t nst[12] = { 4, 0, 0, 8, 0, 0, 1, 0, 0, 0, 0, 0 };
        rl = tls13_seal_record(sap_k, sap_iv, aseq++, 22, nst, 12, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);

        /* Post-handshake KeyUpdate (type=24, update_not_requested=0) */
        uint8_t ku[5] = { 24, 0, 0, 1, 0 };
        rl = tls13_seal_record(sap_k, sap_iv, aseq++, 22, ku, 5, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        uint8_t next_sap[48];
        hkdf_expand_label_384(sap, "traffic upd", NULL, 0, next_sap, 48);
        gs_memcpy(sap, next_sap, 48);
        hkdf_expand_label_384(sap, "key", NULL, 0, sap_k, 32);
        hkdf_expand_label_384(sap, "iv",  NULL, 0, sap_iv, 12);
        aseq = 0;

        /* Re-keyed HTTP/1.1 200 OK + close_notify Alert */
        const char *hrsp = "HTTP/1.1 200 OK\r\nContent-Length: 14\r\n\r\nGS-RFC8446-OK!";
        rl = tls13_seal_record(sap_k, sap_iv, aseq++, 23, (const uint8_t *)hrsp, gs_strlen(hrsp),
                               g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        uint8_t cn[2] = { 1, 0 };
        rl = tls13_seal_record(sap_k, sap_iv, aseq++, 21, cn, 2, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        sys1(SYS_CLOSE, afd); sys1(SYS_CLOSE, lfd); sys1(SYS_EXIT, ok ? 0 : 1);
      }
      int cfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
      sys3(SYS_CONNECT, cfd, (long)&sa, sizeof(sa));
      uint8_t resp[256]; size_t rlen = 0;
      int crc = run_tls13_rfc8446_on_fd(cfd, "api.globalsystem.cc", "/health", now_2026,
                                        x25519_elf, c_priv, c_rand, sid, -1, resp, sizeof(resp), &rlen);
      sys1(SYS_CLOSE, cfd); sys1(SYS_CLOSE, lfd);
      int wst = 0; sys4(SYS_WAIT4, pid, (long)&wst, 0, 0);
      if (mode == 0)
        check(crc == 0 && wst == 0 && rlen >= 15 && gs_memcmp(resp, "HTTP/1.1 200 OK", 15) == 0,
              "tls13_rfc8446_frag_cert_cv_nst_keyupdate_200ok");
      else
        check(crc == 29 && wst == 0, "tls13_rfc8446_bad_cv_rejected");
    }

    /* 6f. --probe-cert-ip loopback + negative regression tests (4 checks) */
    for (int pmode = 0; pmode < 4; pmode++) {
      int lfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
      int one = 1; sys5(SYS_SETSOCKOPT, lfd, SOL_SOCKET, SO_REUSEADDR, (long)&one, sizeof(one));
      struct gs_sockaddr_in sa; gs_memset(&sa, 0, sizeof(sa));
      sa.sin_family = AF_INET; sa.sin_addr = 0x0100007fu;
      sys3(SYS_BIND, lfd, (long)&sa, sizeof(sa)); sys2(SYS_LISTEN, lfd, 4);
      unsigned int salen = sizeof(sa); sys3(SYS_GETSOCKNAME, lfd, (long)&sa, (long)&salen);
      long pid = sys1(SYS_FORK, 0);
      if (pid == 0) {
        int afd = (int)sys3(SYS_ACCEPT, lfd, 0, 0);
        uint8_t ch[512], sh[384], cp[32], sp[32], shd[32], ct = 0; size_t chl = 0;
        int ok = tls13_recv_rec(afd, &ct, ch, sizeof(ch), &chl) && ct == 22 && parse_client_hello(ch, chl, cp);
        ok &= gs_x25519_exec(x25519_elf, 1, s_priv, NULL, sp);
        size_t shl = build_server_hello(sh, s_rand, 0x1302, sp);
        ok &= tls13_send_rec(afd, 22, sh, shl);
        ok &= gs_x25519_exec(x25519_elf, 0, s_priv, cp, shd);
        struct gs_sha384_ctx tx; sha384_init(&tx); sha384_update(&tx, ch, chl); sha384_update(&tx, sh, shl);
        uint8_t th[48], z48[48], eh[48], e[48], de[48], hs[48], shs[48], sk[32], siv[12], sfin[48];
        gs_memset(z48, 0, 48); sha384_final(&tx, th); sha384_once((const uint8_t *)"", 0, eh);
        hkdf_extract_384(NULL, 0, z48, 48, e);
        hkdf_expand_label_384(e, "derived", eh, 48, de, 48);
        hkdf_extract_384(de, 48, shd, 32, hs);
        hkdf_expand_label_384(hs, "s hs traffic", th, 48, shs, 48);
        hkdf_expand_label_384(shs, "key", NULL, 0, sk, 32);
        hkdf_expand_label_384(shs, "iv",  NULL, 0, siv, 12);
        hkdf_expand_label_384(shs, "finished", NULL, 0, sfin, 48);
        uint64_t sseq = 0;
        uint8_t ee[6] = { 8, 0, 0, 2, 0, 0 };
        size_t rl = tls13_seal_record(sk, siv, sseq++, 22, ee, 6, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        sha384_update(&tx, ee, 6);
        uint8_t cm[1536];
        size_t cml = tls13_build_cert_msg(cm, sizeof(cm), chain2, clens2, 2);
        rl = tls13_seal_record(sk, siv, sseq++, 22, cm, cml, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        sha384_update(&tx, cm, cml);
        uint8_t th_cert[48]; sha384_final(&tx, th_cert);
        if (pmode == 1 || pmode == 2) {
          sys1(SYS_CLOSE, afd); sys1(SYS_CLOSE, lfd); sys1(SYS_EXIT, ok ? 0 : 1);
        }
        uint8_t cv_c[160], cv_s[64], cv_m[128];
        size_t cl = gs_tls13_build_cv_content(cv_c, th_cert, 48);
        ed25519_sign(leaf_seed, leaf_pub, cv_c, cl, cv_s);
        if (pmode == 3) cv_s[0] ^= 0xaa;
        size_t cvml = tls13_build_cv_msg(cv_m, sizeof(cv_m), TLS_SIG_ED25519, cv_s, 64);
        rl = tls13_seal_record(sk, siv, sseq++, 22, cv_m, cvml, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        sha384_update(&tx, cv_m, cvml);
        uint8_t th_cv[48]; sha384_final(&tx, th_cv);
        uint8_t sf[52]; sf[0] = 20; put_u24(sf + 1, 48);
        hmac_sha384(sfin, 48, th_cv, 48, sf + 4);
        rl = tls13_seal_record(sk, siv, sseq++, 22, sf, 52, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        sys1(SYS_CLOSE, afd); sys1(SYS_CLOSE, lfd); sys1(SYS_EXIT, ok ? 0 : 1);
      }
      int cfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
      sys3(SYS_CONNECT, cfd, (long)&sa, sizeof(sa));
      struct cert_probe_out pr; gs_memset(&pr, 0, sizeof(pr));
      const char *thost = (pmode == 1) ? "wrong.example.com" : "api.globalsystem.cc";
      uint64_t tepoch = (pmode == 2) ? 2000000000ULL : now_2026;
      int crc = run_tls13_rfc8446_ex(cfd, thost, "/", tepoch, x25519_elf,
                                       c_priv, c_rand, sid, -1, NULL, 0, NULL, 1, &pr);
      sys1(SYS_CLOSE, cfd); sys1(SYS_CLOSE, lfd);
      int wst = 0; sys4(SYS_WAIT4, pid, (long)&wst, 0, 0);
      char iso_na[24]; format_iso8601_utc(pr.not_after, iso_na);
      if (pmode == 0)
        check(crc == 0 && pr.parsed == 1 && pr.chain_ok == 1 && pr.chain_depth == 2 &&
              pr.serial_hex[0] != '\0' && pr.not_before > 0 && pr.not_after > pr.not_before &&
              iso_na[19] == 'Z' && pr.cn[0] != '\0' && pr.issuer[0] != '\0',
              "probe_cert_ip_ok");
      else if (pmode == 1)
        check(crc == 20 && pr.parsed == 1 && pr.chain_ok == 0, "probe_cert_ip_bad_host_rejected");
      else if (pmode == 2)
        check(crc == 20 && pr.parsed == 1 && pr.chain_ok == 0, "probe_cert_ip_expired_rejected");
      else
        check(crc == 29 && pr.parsed == 1 && pr.chain_ok == 1, "probe_cert_ip_bad_cv_rejected");
    }

    /* 6g. HTTP CONNECT proxy tunnel loopback + negative regression tests (5 checks) */
    for (int xmode = 0; xmode < 4; xmode++) {
      int lfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_STREAM, 0);
      int one = 1; sys5(SYS_SETSOCKOPT, lfd, SOL_SOCKET, SO_REUSEADDR, (long)&one, sizeof(one));
      struct gs_sockaddr_in sa; gs_memset(&sa, 0, sizeof(sa));
      sa.sin_family = AF_INET; sa.sin_addr = 0x0100007fu;
      sys3(SYS_BIND, lfd, (long)&sa, sizeof(sa)); sys2(SYS_LISTEN, lfd, 4);
      unsigned int salen = sizeof(sa); sys3(SYS_GETSOCKNAME, lfd, (long)&sa, (long)&salen);
      uint16_t pport = (uint16_t)(((sa.sin_port & 0xffu) << 8) | ((sa.sin_port >> 8) & 0xffu));
      long pid = sys1(SYS_FORK, 0);
      if (pid == 0) {
        int afd = (int)sys3(SYS_ACCEPT, lfd, 0, 0);
        char reqbuf[512]; size_t rn = 0; int hdr_done = 0;
        while (rn + 1 < sizeof(reqbuf)) {
          char ch = 0;
          long r = sys3(SYS_READ, afd, (long)&ch, 1);
          if (r <= 0) break;
          reqbuf[rn++] = ch;
          if (rn >= 4 && reqbuf[rn - 4] == '\r' && reqbuf[rn - 3] == '\n' &&
              reqbuf[rn - 2] == '\r' && reqbuf[rn - 1] == '\n') { hdr_done = 1; break; }
        }
        int ok = hdr_done && gs_memeq_prefix(reqbuf, rn,
            "CONNECT api.globalsystem.cc:443 HTTP/1.1\r\nHost: api.globalsystem.cc:443\r\n\r\n");
        if (xmode == 1) {
          const char *r403 = "HTTP/1.1 403 Forbidden\r\n\r\n";
          ok &= write_all(afd, (const uint8_t *)r403, gs_strlen(r403));
          sys1(SYS_CLOSE, afd); sys1(SYS_CLOSE, lfd); sys1(SYS_EXIT, ok ? 0 : 1);
        }
        if (xmode == 2) {
          const char *rtrunc = "HTTP/1.1 200";
          ok &= write_all(afd, (const uint8_t *)rtrunc, gs_strlen(rtrunc));
          sys1(SYS_CLOSE, afd); sys1(SYS_CLOSE, lfd); sys1(SYS_EXIT, ok ? 0 : 1);
        }
        if (xmode == 3) {
          const char *r2000 = "HTTP/1.1 2000 Weird\r\n\r\n";
          ok &= write_all(afd, (const uint8_t *)r2000, gs_strlen(r2000));
          sys1(SYS_CLOSE, afd); sys1(SYS_CLOSE, lfd); sys1(SYS_EXIT, ok ? 0 : 1);
        }
        const char *r200 = "HTTP/1.1 200 Connection established\r\n\r\n";
        ok &= write_all(afd, (const uint8_t *)r200, gs_strlen(r200));
        uint8_t ch[512], sh[384], cp[32], sp[32], shd[32], ct = 0; size_t chl = 0;
        ok &= tls13_recv_rec(afd, &ct, ch, sizeof(ch), &chl) && ct == 22 && parse_client_hello(ch, chl, cp);
        ok &= gs_x25519_exec(x25519_elf, 1, s_priv, NULL, sp);
        size_t shl = build_server_hello(sh, s_rand, 0x1302, sp);
        ok &= tls13_send_rec(afd, 22, sh, shl);
        ok &= gs_x25519_exec(x25519_elf, 0, s_priv, cp, shd);
        struct gs_sha384_ctx tx; sha384_init(&tx); sha384_update(&tx, ch, chl); sha384_update(&tx, sh, shl);
        uint8_t th[48], z48[48], eh[48], e[48], de[48], hs[48], shs[48], sk[32], siv[12], sfin[48];
        gs_memset(z48, 0, 48); sha384_final(&tx, th); sha384_once((const uint8_t *)"", 0, eh);
        hkdf_extract_384(NULL, 0, z48, 48, e);
        hkdf_expand_label_384(e, "derived", eh, 48, de, 48);
        hkdf_extract_384(de, 48, shd, 32, hs);
        hkdf_expand_label_384(hs, "s hs traffic", th, 48, shs, 48);
        hkdf_expand_label_384(shs, "key", NULL, 0, sk, 32);
        hkdf_expand_label_384(shs, "iv",  NULL, 0, siv, 12);
        hkdf_expand_label_384(shs, "finished", NULL, 0, sfin, 48);
        uint64_t sseq = 0;
        uint8_t ee[6] = { 8, 0, 0, 2, 0, 0 };
        size_t rl = tls13_seal_record(sk, siv, sseq++, 22, ee, 6, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        sha384_update(&tx, ee, 6);
        uint8_t cm[1536];
        size_t cml = tls13_build_cert_msg(cm, sizeof(cm), chain2, clens2, 2);
        rl = tls13_seal_record(sk, siv, sseq++, 22, cm, cml, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        sha384_update(&tx, cm, cml);
        uint8_t th_cert[48]; sha384_final(&tx, th_cert);
        uint8_t cv_c[160], cv_s[64], cv_m[128];
        size_t cl = gs_tls13_build_cv_content(cv_c, th_cert, 48);
        ed25519_sign(leaf_seed, leaf_pub, cv_c, cl, cv_s);
        size_t cvml = tls13_build_cv_msg(cv_m, sizeof(cv_m), TLS_SIG_ED25519, cv_s, 64);
        rl = tls13_seal_record(sk, siv, sseq++, 22, cv_m, cvml, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        sha384_update(&tx, cv_m, cvml);
        uint8_t th_cv[48]; sha384_final(&tx, th_cv);
        uint8_t sf[52]; sf[0] = 20; put_u24(sf + 1, 48);
        hmac_sha384(sfin, 48, th_cv, 48, sf + 4);
        rl = tls13_seal_record(sk, siv, sseq++, 22, sf, 52, g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        sha384_update(&tx, sf, 52);
        uint8_t th_sfin[48]; sha384_final(&tx, th_sfin);
        uint8_t dhs[48], ms[48], cas[48], sas[48], ck[32], civ[12], sak[32], saiv[12];
        hkdf_expand_label_384(hs, "derived", eh, 48, dhs, 48);
        hkdf_extract_384(dhs, 48, z48, 48, ms);
        hkdf_expand_label_384(ms, "c ap traffic", th_sfin, 48, cas, 48);
        hkdf_expand_label_384(ms, "s ap traffic", th_sfin, 48, sas, 48);
        hkdf_expand_label_384(cas, "key", NULL, 0, ck, 32);
        hkdf_expand_label_384(cas, "iv",  NULL, 0, civ, 12);
        hkdf_expand_label_384(sas, "key", NULL, 0, sak, 32);
        hkdf_expand_label_384(sas, "iv",  NULL, 0, saiv, 12);
        uint8_t cf[52]; uint8_t cct = 0; size_t cfl = 0;
        uint8_t chs[48], chsk[32], chsiv[12];
        hkdf_expand_label_384(hs, "c hs traffic", th, 48, chs, 48);
        hkdf_expand_label_384(chs, "key", NULL, 0, chsk, 32);
        hkdf_expand_label_384(chs, "iv",  NULL, 0, chsiv, 12);
        {
          uint8_t rct = 0; size_t rb = 0;
          ok &= tls13_recv_rec_skip_ccs(afd, &rct, g_tls_rec_buf + 5, TLS13_MAX_CT, &rb) == 1 && rct == 23;
          ok &= tls13_recv_rec_skip_ccs(afd, &rct, g_tls_rec_buf + 5, TLS13_MAX_CT, &rb) == 1 && rct == 23;
        }
        const char *hresp = "HTTP/1.1 200 OK\r\nContent-Length: 8\r\n\r\nPROXY_OK";
        rl = tls13_seal_record(sak, saiv, 0, 23, (const uint8_t *)hresp, gs_strlen(hresp), g_tls_rec_buf, sizeof(g_tls_rec_buf));
        ok &= rl > 0 && write_all(afd, g_tls_rec_buf, rl);
        sys1(SYS_CLOSE, afd); sys1(SYS_CLOSE, lfd); sys1(SYS_EXIT, ok ? 0 : 1);
      }
      int cfd = -1;
      int trc = tcp_connect_or_proxy(0, 443, "api.globalsystem.cc", 1, 0x0100007fu, pport, &cfd);
      int crc = trc;
      if (trc == 0) {
        crc = run_tls13_rfc8446_on_fd(cfd, "api.globalsystem.cc", "/proxy-ok", now_2026,
                                      x25519_elf, c_priv, c_rand, sid, -1, NULL, 0, NULL);
        sys1(SYS_CLOSE, cfd);
      }
      sys1(SYS_CLOSE, lfd);
      int wst = 0; sys4(SYS_WAIT4, pid, (long)&wst, 0, 0);
      if (xmode == 0) check(crc == 0 && wst == 0, "http_connect_proxy_tls13_ok");
      else if (xmode == 1) check(trc == ERR_PROXY_CONNECT && wst == 0, "http_connect_proxy_403_rejected");
      else if (xmode == 2) check(trc == ERR_PROXY_CONNECT && wst == 0, "http_connect_proxy_truncated_rejected");
      else check(trc == ERR_PROXY_CONNECT && wst == 0, "http_connect_proxy_2000_rejected");
    }
    {
      uint32_t pip = 0; uint16_t pport = 0;
      int ok = parse_proxy_spec("127.0.0.1:39095", &pip, &pport) && pip == 0x0100007fu && pport == 39095;
      ok &= parse_proxy_spec("http://127.0.0.1:39095", &pip, &pport) && pip == 0x0100007fu && pport == 39095;
      ok &= parse_proxy_spec("https://127.0.0.1:8443/", &pip, &pport) && pip == 0x0100007fu && pport == 8443;
      ok &= !parse_proxy_spec("", &pip, &pport);
      ok &= !parse_proxy_spec("127.0.0.1", &pip, &pport);
      ok &= !parse_proxy_spec("127.0.0.1:0", &pip, &pport);
      ok &= !parse_proxy_spec("127.0.0.1:70000", &pip, &pport);
      ok &= !parse_proxy_spec("bad:3128", &pip, &pport);
      ok &= !parse_proxy_spec("127.0.0.1:3128/extra", &pip, &pport);
      check(ok, "http_connect_proxy_spec_parse");
    }
    /* 6h. --interface, custom -H headers, and --time-total regression tests (6 checks) */
    {
      int ok = validate_ifname("wg0") && validate_ifname("lo") && validate_ifname("ens3.100") && validate_ifname("eth-0_1");
      ok &= !validate_ifname("") && !validate_ifname("a/b") && !validate_ifname("wg0;id") && !validate_ifname("wg 0");
      ok &= !validate_ifname("0123456789abcdef");
      check(ok, "ifname_validate_pos_neg");
    }
    {
      int ok = validate_custom_header("X-Bridge-Key: secret123") &&
               validate_custom_header("Authorization: Bearer tok") &&
               validate_custom_header("X-Empty:");
      ok &= !validate_custom_header("") && !validate_custom_header("NoColon") &&
            !validate_custom_header(": empty") && !validate_custom_header("Bad Name: v") &&
            !validate_custom_header("X-A: b\r\nEvil: 1") && !validate_custom_header("X-A: b\nEvil: 1");
      check(ok, "custom_header_validate_pos_neg");
    }
    {
      const char *saved_hdrs[MAX_CUSTOM_HEADERS];
      int saved_cnt = g_custom_header_count;
      for (int i = 0; i < saved_cnt; i++) saved_hdrs[i] = g_custom_headers[i];
      g_custom_headers[0] = "X-Bridge-Key: abc123";
      g_custom_headers[1] = "X-Custom: ok";
      g_custom_header_count = 2;
      char req[512];
      size_t rlen = build_http_get_ext(req, sizeof(req), "api.globalsystem.cc", "/health");
      int ok = (rlen > 0);
      if (ok) {
        req[rlen] = 0;
        const char *m1 = "X-Bridge-Key: abc123\r\n";
        const char *m2 = "X-Custom: ok\r\n";
        const char *m3 = "Connection: close\r\n\r\n";
        size_t l1 = gs_strlen(m1), l2 = gs_strlen(m2), l3 = gs_strlen(m3);
        int f1 = 0, f2 = 0, f3 = 0;
        for (size_t i = 0; i + l1 <= rlen; i++) if (gs_memcmp(req + i, m1, l1) == 0) f1 = 1;
        for (size_t i = 0; i + l2 <= rlen; i++) if (gs_memcmp(req + i, m2, l2) == 0) f2 = 1;
        for (size_t i = 0; i + l3 <= rlen; i++) if (gs_memcmp(req + i, m3, l3) == 0) f3 = 1;
        ok = f1 && f2 && f3;
      }
      g_custom_header_count = saved_cnt;
      for (int i = 0; i < saved_cnt; i++) g_custom_headers[i] = saved_hdrs[i];
      check(ok, "build_http_get_ext_custom_headers");
    }
    {
      const char *saved_hdrs[MAX_CUSTOM_HEADERS];
      int saved_cnt = g_custom_header_count;
      for (int i = 0; i < saved_cnt; i++) saved_hdrs[i] = g_custom_headers[i];
      g_custom_headers[0] = "X-Bridge-Key: abc123";
      g_custom_header_count = 1;
      char tiny[64];
      size_t rlen = build_http_get_ext(tiny, sizeof(tiny), "api.globalsystem.cc", "/health");
      g_custom_header_count = saved_cnt;
      for (int i = 0; i < saved_cnt; i++) g_custom_headers[i] = saved_hdrs[i];
      check(rlen == 0, "build_http_get_ext_overflow_rejected");
    }
    {
      const char *saved_if = g_bind_ifname;
      g_bind_ifname = "gsnoif0";
      int fd = -1;
      int trc = tcp_connect_or_proxy(0x0100007fu, 443, "localhost", 0, 0, 0, &fd);
      g_bind_ifname = saved_if;
      check(trc == ERR_BINDTODEVICE && fd == -1, "bindtodevice_invalid_iface_rejected");
    }
    {
      uint64_t t0 = now_mono_ns();
      uint64_t t1 = now_mono_ns();
      check(t0 > 0 && t1 >= t0, "mono_clock_monotonic_non_decreasing");
    }

  }

  write_str(1, "GS_HTTPS_FETCH_SELFTEST=");
  write_str(1, g_fails == 0 ? "PASS" : "FAIL");
  write_str(1, " checks=");
  write_u32(1, g_checks - g_fails);
  write_str(1, "/");
  write_u32(1, g_checks);
  write_str(1, " sys_ca_bundle=");
  write_u32(1, (uint32_t)(sys_bundle ? 1 : 0));
  write_str(1, "\n");
  return g_fails == 0 ? 0 : 1;
}

static int run_fetch_mode(int argc, char **argv, int use_proxy, uint32_t proxy_ip, uint16_t proxy_port) {
  /* --fetch <dns_ip> <dns_port> <host> <tls_port> <path> <ca_bundle> <unix_epoch> <x25519_elf> */
  if (argc != 10) { write_str(2, "ERR_ARGS\n"); return 2; }
  uint32_t dns_ip = 0; uint16_t dns_port = 0, tls_port = 0; uint64_t now_unix = 0;
  if (!parse_ipv4(argv[2], &dns_ip) || !parse_u16_str(argv[3], &dns_port) ||
      !parse_u16_str(argv[5], &tls_port) || !parse_u64_str(argv[8], &now_unix)) {
    write_str(2, "ERR_BAD_PARAM\n"); return 2;
  }
  struct ca_bundle_stats bst;
  if (!ca_bundle_load_file(argv[7], &bst)) { write_str(2, "ERR_CA_BUNDLE\n"); return 3; }

  uint32_t dst_ip = 0;
  if (!use_proxy) {
    uint8_t ip4[4] = {0};
    if (!dns_udp_query_a(dns_ip, dns_port, 0x7711, argv[4], ip4)) { write_str(2, "ERR_DNS\n"); return 4; }
    dst_ip = ((uint32_t)ip4[0]) | ((uint32_t)ip4[1] << 8) |
             ((uint32_t)ip4[2] << 16) | ((uint32_t)ip4[3] << 24);
  }
  int fd = -1;
  int trc = tcp_connect_or_proxy(dst_ip, tls_port, argv[4], use_proxy, proxy_ip, proxy_port, &fd);
  if (trc != 0) {
    if (trc == 5) write_str(2, "ERR_SOCKET\n");
    else if (trc == 6) write_str(2, "ERR_CONNECT\n");
      else if (trc == ERR_BINDTODEVICE) write_str(2, "ERR_BINDTODEVICE\n");
    else write_str(2, "ERR_PROXY_CONNECT\n");
    return trc;
  }
  uint8_t priv[32], c_rand[32], sid[32];
  if (sys3(SYS_GETRANDOM, (long)priv, 32, 0) != 32 ||
      sys3(SYS_GETRANDOM, (long)c_rand, 32, 0) != 32 ||
      sys3(SYS_GETRANDOM, (long)sid, 32, 0) != 32) {
    for (int i = 0; i < 32; i++) {
      priv[i] = (uint8_t)(0x31 + i); c_rand[i] = (uint8_t)(0x71 + i); sid[i] = (uint8_t)(0x91 + i);
    }
  }
  int rc = run_tls13_rfc8446_on_fd(fd, argv[4], argv[6], now_unix, argv[9],
                                   priv, c_rand, sid, 1, NULL, 0, NULL);
  sys1(SYS_CLOSE, fd);
  if (rc != 0) {
    write_str(2, "ERR_TLS_FETCH code="); write_u32(2, (uint32_t)rc);
    if (rc == ERR_TLS_ALERT_ENC || rc == ERR_TLS_ALERT_PLAIN) {
      write_str(2, " alert_level="); write_u32(2, (uint32_t)g_last_alert_level);
      write_str(2, " alert_desc=");  write_u32(2, (uint32_t)g_last_alert_desc);
    }
    write_str(2, "\n");
    return rc;
  }
  return 0;
}

static void ignore_sigpipe(void) {
  struct { uint64_t handler, flags, restorer, mask; } sa;
  sa.handler = 1u; /* SIG_IGN */
  sa.flags = 0; sa.restorer = 0; sa.mask = 0;
  sys4(SYS_RT_SIGACTION, SIGPIPE, (long)&sa, 0, 8);
}

int gs_main(int argc, char **argv, char **envp) {
  ignore_sigpipe();
  int use_proxy = 0; uint32_t proxy_ip = 0; uint16_t proxy_port = 0;
  while (argc >= 2) {
    if (argc >= 3 && gs_streq(argv[1], "--proxy")) {
      if (!parse_proxy_spec(argv[2], &proxy_ip, &proxy_port)) {
        write_str(2, "ERR_BAD_PROXY\n"); return 2;
      }
      use_proxy = 1; argc -= 2; argv += 2;
    } else if (argc >= 3 && gs_streq(argv[1], "--interface")) {
      if (!validate_ifname(argv[2])) {
        write_str(2, "ERR_BAD_IFACE\n"); return 2;
      }
      g_bind_ifname = argv[2]; argc -= 2; argv += 2;
    } else if (argc >= 3 && (gs_streq(argv[1], "-H") || gs_streq(argv[1], "--header"))) {
      if (g_custom_header_count >= MAX_CUSTOM_HEADERS || !validate_custom_header(argv[2])) {
        write_str(2, "ERR_BAD_HEADER\n"); return 2;
      }
      g_custom_headers[g_custom_header_count++] = argv[2]; argc -= 2; argv += 2;
    } else if (gs_streq(argv[1], "--time-total")) {
      g_show_time_total = 1; argc -= 1; argv += 1;
    } else {
      break;
    }
  }
  if (argc >= 3 && gs_streq(argv[1], "--loopback-selftest")) {
    return run_loopback_selftest(argv[2], argc >= 4 ? argv[3] : NULL);
  }
  if (argc == 3 && gs_streq(argv[1], "--verify-bundle")) {
    struct ca_bundle_stats bst;
    if (!ca_bundle_load_file(argv[2], &bst)) { write_str(2, "BUNDLE_VERIFY=FAIL\n"); return 1; }
    write_str(1, "BUNDLE_VERIFY=PASS certs=");
    write_u32(1, (uint32_t)bst.parsed);
    write_str(1, " ca_certs=");
    write_u32(1, (uint32_t)bst.ca_true);
    write_str(1, "\n");
    return 0;
  }
  if (argc == 5 && gs_streq(argv[1], "--verify-chain-stdin")) {
    uint64_t now_unix = 0; struct ca_bundle_stats bst;
    if (!parse_u64_str(argv[4], &now_unix) || !ca_bundle_load_file(argv[2], &bst)) {
      write_str(2, "CHAIN_VERIFY=FAIL_INPUT\n"); return 2;
    }
    static uint8_t inbuf[65536];
    size_t total = 0;
    while (total < sizeof(inbuf)) {
      long n = sys3(SYS_READ, 0, (long)(inbuf + total), (long)(sizeof(inbuf) - total));
      if (n <= 0) break;
      total += (size_t)n;
    }
    const uint8_t *ptrs[8]; size_t lens[8], cnt = 0, off = 0;
    while (off < total && cnt < 8) {
      struct der_tlv t;
      if (!der_read_tlv(inbuf + off, total - off, &t) || t.tag != 0x30) {
        write_str(2, "CHAIN_VERIFY=FAIL_DER\n"); return 1;
      }
      ptrs[cnt] = inbuf + off; lens[cnt] = t.total_len; cnt++; off += t.total_len;
    }
    if (off != total || !x509_verify_chain(ptrs, lens, cnt, argv[3], now_unix)) {
      write_str(2, "CHAIN_VERIFY=FAIL\n"); return 1;
    }
    write_str(1, "CHAIN_VERIFY=PASS depth=");
    write_u32(1, (uint32_t)cnt);
    write_str(1, "\n");
    return 0;
  }
  if (argc >= 2 && gs_streq(argv[1], "--fetch")) {
    if (!resolve_env_proxy(envp, &use_proxy, &proxy_ip, &proxy_port)) {
      write_str(2, "ERR_BAD_PROXY\n"); return 2;
    }
    uint64_t t0 = g_show_time_total ? now_mono_ns() : 0;
    int frc = run_fetch_mode(argc, argv, use_proxy, proxy_ip, proxy_port);
    if (g_show_time_total) write_time_total_stderr(t0, now_mono_ns());
    return frc;
  }
  if (argc == 9 && gs_streq(argv[1], "--fetch-ip")) {
    uint32_t dst_ip = 0; uint16_t tls_port = 0; uint64_t now_unix = 0;
    if (!parse_ipv4(argv[2], &dst_ip) || !parse_u16_str(argv[4], &tls_port) ||
        !parse_u64_str(argv[7], &now_unix)) {
      write_str(2, "ERR_BAD_PARAM\n"); return 2;
    }
    struct ca_bundle_stats bst;
    if (!ca_bundle_load_file(argv[6], &bst)) { write_str(2, "ERR_CA_BUNDLE\n"); return 3; }
    if (!resolve_env_proxy(envp, &use_proxy, &proxy_ip, &proxy_port)) {
      write_str(2, "ERR_BAD_PROXY\n"); return 2;
    }
    uint64_t t0 = g_show_time_total ? now_mono_ns() : 0;
    int fd = -1;
    int trc = tcp_connect_or_proxy(dst_ip, tls_port, argv[3], use_proxy, proxy_ip, proxy_port, &fd);
    if (trc != 0) {
      if (trc == 5) write_str(2, "ERR_SOCKET\n");
      else if (trc == 6) write_str(2, "ERR_CONNECT\n");
      else if (trc == ERR_BINDTODEVICE) write_str(2, "ERR_BINDTODEVICE\n");
      else write_str(2, "ERR_PROXY_CONNECT\n");
      if (g_show_time_total) write_time_total_stderr(t0, now_mono_ns());
      return trc;
    }
    uint8_t priv[32], c_rand[32], sid[32];
    if (sys3(SYS_GETRANDOM, (long)priv, 32, 0) != 32 ||
        sys3(SYS_GETRANDOM, (long)c_rand, 32, 0) != 32 ||
        sys3(SYS_GETRANDOM, (long)sid, 32, 0) != 32) {
      for (int i = 0; i < 32; i++) {
        priv[i] = (uint8_t)(0x31 + i); c_rand[i] = (uint8_t)(0x71 + i); sid[i] = (uint8_t)(0x91 + i);
      }
    }
    int rc = run_tls13_rfc8446_on_fd(fd, argv[3], argv[5], now_unix, argv[8],
                                     priv, c_rand, sid, 1, NULL, 0, NULL);
    sys1(SYS_CLOSE, fd);
    if (g_show_time_total) write_time_total_stderr(t0, now_mono_ns());
    if (rc != 0) {
      write_str(2, "ERR_TLS_FETCH code="); write_u32(2, (uint32_t)rc);
      if (rc == ERR_TLS_ALERT_ENC || rc == ERR_TLS_ALERT_PLAIN) {
        write_str(2, " alert_level="); write_u32(2, (uint32_t)g_last_alert_level);
        write_str(2, " alert_desc=");  write_u32(2, (uint32_t)g_last_alert_desc);
      }
      write_str(2, "\n");
      return rc;
    }
    return 0;
  }
  if (argc == 8 && gs_streq(argv[1], "--probe-cert-ip")) {
    uint32_t dst_ip = 0; uint16_t tls_port = 0; uint64_t now_unix = 0;
    if (!parse_ipv4(argv[2], &dst_ip) || !parse_u16_str(argv[4], &tls_port) ||
        !parse_u64_str(argv[6], &now_unix)) {
      write_str(2, "ERR_BAD_PARAM\n"); return 2;
    }
    struct ca_bundle_stats bst;
    if (!ca_bundle_load_file(argv[5], &bst)) { write_str(2, "ERR_CA_BUNDLE\n"); return 3; }
    if (!resolve_env_proxy(envp, &use_proxy, &proxy_ip, &proxy_port)) {
      write_str(2, "ERR_BAD_PROXY\n"); return 2;
    }
    uint64_t t0 = g_show_time_total ? now_mono_ns() : 0;
    int fd = -1;
    int trc = tcp_connect_or_proxy(dst_ip, tls_port, argv[3], use_proxy, proxy_ip, proxy_port, &fd);
    if (trc != 0) {
      if (trc == 5) write_str(2, "ERR_SOCKET\n");
      else if (trc == 6) write_str(2, "ERR_CONNECT\n");
      else if (trc == ERR_BINDTODEVICE) write_str(2, "ERR_BINDTODEVICE\n");
      else write_str(2, "ERR_PROXY_CONNECT\n");
      if (g_show_time_total) write_time_total_stderr(t0, now_mono_ns());
      return trc;
    }
    uint8_t priv[32], c_rand[32], sid[32];
    if (sys3(SYS_GETRANDOM, (long)priv, 32, 0) != 32 ||
        sys3(SYS_GETRANDOM, (long)c_rand, 32, 0) != 32 ||
        sys3(SYS_GETRANDOM, (long)sid, 32, 0) != 32) {
      for (int i = 0; i < 32; i++) {
        priv[i] = (uint8_t)(0x31 + i); c_rand[i] = (uint8_t)(0x71 + i); sid[i] = (uint8_t)(0x91 + i);
      }
    }
    struct cert_probe_out pr; gs_memset(&pr, 0, sizeof(pr));
    int rc = run_tls13_rfc8446_ex(fd, argv[3], "/", now_unix, argv[7],
                                  priv, c_rand, sid, -1, NULL, 0, NULL, 1, &pr);
    sys1(SYS_CLOSE, fd);
    if (g_show_time_total) write_time_total_stderr(t0, now_mono_ns());
    if (pr.parsed) print_probe_cert_out(1, &pr, rc == 0);
    if (rc != 0) {
      write_str(2, "ERR_TLS_PROBE code="); write_u32(2, (uint32_t)rc);
      if (rc == ERR_TLS_ALERT_ENC || rc == ERR_TLS_ALERT_PLAIN) {
        write_str(2, " alert_level="); write_u32(2, (uint32_t)g_last_alert_level);
        write_str(2, " alert_desc=");  write_u32(2, (uint32_t)g_last_alert_desc);
      }
      write_str(2, "\n");
      return rc;
    }
    return 0;
  }
  write_str(2, "USAGE: gs_https_fetch.elf [--proxy <ip:port>] [--interface <ifname>] [-H <Name: Value>]... [--time-total] --loopback-selftest <x25519_elf> [sys_ca_bundle] | --verify-bundle <path> | --verify-chain-stdin <ca_bundle> <host> <unix_epoch> | --fetch <dns_ip> <dns_port> <host> <tls_port> <path> <ca_bundle> <unix_epoch> <x25519_elf> | --fetch-ip <ip> <host> <tls_port> <path> <ca_bundle> <unix_epoch> <x25519_elf> | --probe-cert-ip <ip> <host> <tls_port> <ca_bundle> <unix_epoch> <x25519_elf>\n");
  return 2;
}

__attribute__((naked)) void _start(void) {
  __asm__ volatile(
    "xor %rbp, %rbp\n"
    "mov (%rsp), %rdi\n"
    "lea 8(%rsp), %rsi\n"
    "lea 16(%rsp, %rdi, 8), %rdx\n"
    "and $-16, %rsp\n"
    "call gs_main\n"
    "mov %rax, %rdi\n"
    "mov $60, %rax\n"
    "syscall\n"
  );
}
