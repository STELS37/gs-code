/* Standalone zero-libc freestanding x86-64 DNS A-record (UDP/53, RFC 1035)
 * and minimal DER / X.509 Certificate parser, SAN-hostname & expiry validator (RFC 5280 / RFC 6125).
 * Zero libc, zero OpenSSL, zero Python/Node at runtime.
 *
 * Modes:
 *   gs_dns_x509.elf --selftest
 *   gs_dns_x509.elf --dns-query <dns_ipv4> <port> <hostname>
 *   gs_dns_x509.elf --verify-cert-stdin <hostname> <unix_epoch>
 *
 * Build:
 *   gcc -nostdlib -ffreestanding -O2 -static -fno-stack-protector \
 *       -o gs_dns_x509.elf gs_dns_x509.c
 */
#include <stdint.h>
#include <stddef.h>

#define SYS_READ        0
#define SYS_WRITE       1
#define SYS_CLOSE       3
#define SYS_SOCKET      41
#define SYS_SENDTO      44
#define SYS_RECVFROM    45
#define SYS_BIND        49
#define SYS_GETSOCKNAME 51
#define SYS_SETSOCKOPT  54
#define SYS_FORK        57
#define SYS_EXIT        60
#define SYS_WAIT4       61

#define AF_INET      2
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
static void write_ipv4(int fd, const uint8_t ip[4]) {
  for (int i = 0; i < 4; i++) {
    write_u32(fd, ip[i]);
    if (i < 3) write_str(fd, ".");
  }
}

static uint16_t htons16(uint16_t v) { return (uint16_t)((v >> 8) | (v << 8)); }
static void put_u16(uint8_t *p, uint16_t v) { p[0] = (uint8_t)(v >> 8); p[1] = (uint8_t)(v & 0xff); }
static uint16_t get_u16(const uint8_t *p) { return (uint16_t)(((uint16_t)p[0] << 8) | p[1]); }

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

static int parse_u64_str(const char *s, uint64_t *out) {
  uint64_t v = 0;
  if (!*s) return 0;
  while (*s) { if (*s < '0' || *s > '9') return 0; v = v * 10 + (uint64_t)(*s - '0'); s++; }
  *out = v; return 1;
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
  put_u16(pkt + 2, 0x0100); /* RD=1 */
  put_u16(pkt + 4, 1);      /* QDCOUNT=1 */
  size_t qn = dns_encode_qname(host, pkt + 12, cap - 16);
  if (qn == 0) return 0;
  size_t p = 12 + qn;
  put_u16(pkt + p, 1); p += 2; /* QTYPE=A */
  put_u16(pkt + p, 1); p += 2; /* QCLASS=IN */
  return p;
}

static int dns_skip_name(const uint8_t *pkt, size_t len, size_t off, size_t *out_next) {
  int hops = 0;
  int jumped = 0;
  size_t cur = off;
  while (cur < len) {
    if (++hops > 32) return 0; /* fail-closed against compression loops */
    uint8_t b = pkt[cur];
    if (b == 0) {
      if (!jumped) *out_next = cur + 1;
      return 1;
    }
    if ((b & 0xc0) == 0xc0) {
      if (cur + 1 >= len) return 0;
      uint16_t ptr = (uint16_t)(((uint16_t)(b & 0x3f) << 8) | pkt[cur + 1]);
      if (ptr >= len) return 0;
      if (!jumped) { *out_next = cur + 2; jumped = 1; }
      cur = ptr;
      continue;
    }
    if ((b & 0xc0) != 0) return 0;
    size_t lab = b;
    if (cur + 1 + lab > len) return 0;
    cur += 1 + lab;
  }
  return 0;
}

static int dns_parse_a_response(const uint8_t *pkt, size_t len, uint16_t expect_txid, uint8_t out_ip[4]) {
  if (len < 12) return 0;
  if (get_u16(pkt + 0) != expect_txid) return 0;
  uint16_t flags = get_u16(pkt + 2);
  if ((flags & 0x8000) == 0) return 0; /* must be QR=1 response */
  if ((flags & 0x0200) != 0) return 0; /* reject truncated TC=1 response (require TCP fallback) */
  if ((flags & 0x000f) != 0) return 0; /* RCODE must be NOERROR(0) */
  uint16_t qd = get_u16(pkt + 4);
  uint16_t an = get_u16(pkt + 6);
  if (an == 0) return 0;
  size_t p = 12;
  for (uint16_t i = 0; i < qd; i++) {
    if (!dns_skip_name(pkt, len, p, &p)) return 0;
    if (p + 4 > len) return 0;
    p += 4;
  }
  for (uint16_t i = 0; i < an; i++) {
    if (!dns_skip_name(pkt, len, p, &p)) return 0;
    if (p + 10 > len) return 0;
    uint16_t rtype = get_u16(pkt + p);
    uint16_t rclass = get_u16(pkt + p + 2);
    uint16_t rdlen = get_u16(pkt + p + 8);
    p += 10;
    if (p + rdlen > len) return 0;
    if (rtype == 1 && rclass == 1 && rdlen == 4) {
      gs_memcpy(out_ip, pkt + p, 4);
      return 1;
    }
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
  struct gs_sockaddr_in sa;
  gs_memset(&sa, 0, sizeof(sa));
  sa.sin_family = AF_INET;
  sa.sin_port = htons16(port);
  sa.sin_addr = dns_ip_net;
  long s = sys6(SYS_SENDTO, fd, (long)q, (long)qlen, 0, (long)&sa, sizeof(sa));
  if (s != (long)qlen) { sys1(SYS_CLOSE, fd); return 0; }
  long n = sys6(SYS_RECVFROM, fd, (long)r, sizeof(r), 0, 0, 0);
  sys1(SYS_CLOSE, fd);
  if (n <= 0) return 0;
  return dns_parse_a_response(r, (size_t)n, txid, out_ip);
}

/* ---------- Minimal DER / ASN.1 + X.509 Certificate Parser & Validator ---------- */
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
  if ((lb & 0x80) == 0) {
    vlen = lb;
  } else {
    uint8_t nlen = (uint8_t)(lb & 0x7f);
    if (nlen == 0 || nlen > 4) return 0; /* reject indefinite length 0x80 & overflow */
    if (len < 2 + (size_t)nlen) return 0;
    for (uint8_t i = 0; i < nlen; i++) vlen = (vlen << 8) | buf[2 + i];
    off = 2 + nlen;
  }
  if (off + vlen > len || off + vlen < off) return 0;
  out->val = buf + off;
  out->vlen = vlen;
  out->total_len = off + vlen;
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
  int y, mo, d, hh, mm, ss;
  const uint8_t *p = t->val;
  if (t->tag == 0x17 && t->vlen == 13 && p[12] == 'Z') { /* UTCTime */
    int yy = parse_2d(p); mo = parse_2d(p + 2); d = parse_2d(p + 4);
    hh = parse_2d(p + 6); mm = parse_2d(p + 8); ss = parse_2d(p + 10);
    if (yy < 0 || mo < 0 || d < 0 || hh < 0 || mm < 0 || ss < 0) return 0;
    y = (yy >= 50) ? (1900 + yy) : (2000 + yy);
  } else if (t->tag == 0x18 && t->vlen == 15 && p[14] == 'Z') { /* GeneralizedTime */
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

/* RFC 6125 single-label wildcard hostname match */
static int san_hostname_match(const char *pattern, size_t plen, const char *host, size_t hlen) {
  if (plen == 0 || hlen == 0) return 0;
  if (plen >= 2 && pattern[0] == '*' && pattern[1] == '.') {
    const char *suffix = pattern + 1; /* includes leading '.' */
    size_t slen = plen - 1;
    if (hlen <= slen) return 0;
    size_t prefix_len = hlen - slen;
    /* single-label wildcard: prefix before '.' must not contain '.' */
    for (size_t i = 0; i < prefix_len; i++) if (host[i] == '.') return 0;
    return gs_strcaseeq_n(suffix, slen, host + prefix_len, slen);
  }
  return gs_strcaseeq_n(pattern, plen, host, hlen);
}

/* Returns 1 if cert DER parses cleanly, now_unix in [notBefore, notAfter], and SAN matches host */
static int x509_verify_der(const uint8_t *der, size_t der_len,
                           const char *host, uint64_t now_unix) {
  struct der_tlv cert, tbs, field, validity, nb, na, exts_wrap, exts, ext, oid, oct, san_seq, gn;
  if (!der_read_tlv(der, der_len, &cert) || cert.tag != 0x30) return 0;
  if (cert.total_len != der_len) return 0;
  if (!der_read_tlv(cert.val, cert.vlen, &tbs) || tbs.tag != 0x30) return 0;

  size_t p = 0;
  /* Optional [0] EXPLICIT version */
  if (!der_read_tlv(tbs.val + p, tbs.vlen - p, &field)) return 0;
  if (field.tag == 0xa0) {
    p += field.total_len;
    if (!der_read_tlv(tbs.val + p, tbs.vlen - p, &field)) return 0;
  }
  /* serialNumber (INTEGER) */
  if (field.tag != 0x02) return 0; p += field.total_len;
  /* signature AlgorithmIdentifier (SEQUENCE) */
  if (!der_read_tlv(tbs.val + p, tbs.vlen - p, &field) || field.tag != 0x30) return 0; p += field.total_len;
  /* issuer (SEQUENCE) */
  if (!der_read_tlv(tbs.val + p, tbs.vlen - p, &field) || field.tag != 0x30) return 0; p += field.total_len;
  /* validity (SEQUENCE { notBefore, notAfter }) */
  if (!der_read_tlv(tbs.val + p, tbs.vlen - p, &validity) || validity.tag != 0x30) return 0; p += validity.total_len;
  if (!der_read_tlv(validity.val, validity.vlen, &nb)) return 0;
  if (!der_read_tlv(validity.val + nb.total_len, validity.vlen - nb.total_len, &na)) return 0;
  uint64_t t_nb = 0, t_na = 0;
  if (!der_parse_time(&nb, &t_nb) || !der_parse_time(&na, &t_na)) return 0;
  if (now_unix < t_nb || now_unix > t_na) return 0; /* expired or not-yet-valid */

  /* subject (SEQUENCE) */
  if (!der_read_tlv(tbs.val + p, tbs.vlen - p, &field) || field.tag != 0x30) return 0; p += field.total_len;
  /* subjectPublicKeyInfo (SEQUENCE) */
  if (!der_read_tlv(tbs.val + p, tbs.vlen - p, &field) || field.tag != 0x30) return 0; p += field.total_len;

  /* Scan optional fields for [3] EXPLICIT extensions containing SAN OID 2.5.29.17 (55 1d 11) */
  size_t hlen = gs_strlen(host);
  int san_matched = 0;
  while (p < tbs.vlen) {
    if (!der_read_tlv(tbs.val + p, tbs.vlen - p, &exts_wrap)) return 0;
    p += exts_wrap.total_len;
    if (exts_wrap.tag == 0xa3) {
      if (!der_read_tlv(exts_wrap.val, exts_wrap.vlen, &exts) || exts.tag != 0x30) return 0;
      size_t ep = 0;
      while (ep < exts.vlen) {
        if (!der_read_tlv(exts.val + ep, exts.vlen - ep, &ext) || ext.tag != 0x30) return 0;
        ep += ext.total_len;
        if (!der_read_tlv(ext.val, ext.vlen, &oid) || oid.tag != 0x06) return 0;
        if (oid.vlen == 3 && oid.val[0] == 0x55 && oid.val[1] == 0x1d && oid.val[2] == 0x11) {
          size_t sp = oid.total_len;
          struct der_tlv next;
          if (!der_read_tlv(ext.val + sp, ext.vlen - sp, &next)) return 0;
          if (next.tag == 0x01) { /* optional critical BOOLEAN */
            sp += next.total_len;
            if (!der_read_tlv(ext.val + sp, ext.vlen - sp, &oct)) return 0;
          } else oct = next;
          if (oct.tag != 0x04) return 0;
          if (!der_read_tlv(oct.val, oct.vlen, &san_seq) || san_seq.tag != 0x30) return 0;
          size_t gp = 0;
          while (gp < san_seq.vlen) {
            if (!der_read_tlv(san_seq.val + gp, san_seq.vlen - gp, &gn)) return 0;
            gp += gn.total_len;
            if (gn.tag == 0x82) { /* dNSName [2] IMPLICIT IA5String */
              if (san_hostname_match((const char *)gn.val, gn.vlen, host, hlen)) san_matched = 1;
            }
          }
        }
      }
    }
  }
  return san_matched;
}

/* ---------- Synthetic X.509 DER builder for deterministic selftest ---------- */
static size_t der_wrap(uint8_t tag, const uint8_t *body, size_t blen, uint8_t *out) {
  out[0] = tag;
  size_t off = 1;
  if (blen < 128) out[off++] = (uint8_t)blen;
  else { out[off++] = 0x81; out[off++] = (uint8_t)blen; }
  gs_memcpy(out + off, body, blen);
  return off + blen;
}

static size_t build_test_cert(uint8_t *out, const char *san_dns, const char *nb_str, int nb_gen, const char *na_str, int na_gen) {
  uint8_t tbs_body[256], tmp[128], tmp2[128], tmp3[128];
  size_t p = 0;
  /* version v3: A0 03 02 01 02 */
  uint8_t ver[5] = { 0xa0,0x03,0x02,0x01,0x02 };
  gs_memcpy(tbs_body + p, ver, 5); p += 5;
  /* serial */
  uint8_t ser[3] = { 0x02,0x01,0x01 };
  gs_memcpy(tbs_body + p, ser, 3); p += 3;
  /* sigAlg */
  uint8_t seq_empty[2] = { 0x30,0x00 };
  gs_memcpy(tbs_body + p, seq_empty, 2); p += 2;
  /* issuer */
  gs_memcpy(tbs_body + p, seq_empty, 2); p += 2;
  /* validity */
  size_t vp = 0;
  vp += der_wrap(nb_gen ? 0x18 : 0x17, (const uint8_t *)nb_str, gs_strlen(nb_str), tmp + vp);
  vp += der_wrap(na_gen ? 0x18 : 0x17, (const uint8_t *)na_str, gs_strlen(na_str), tmp + vp);
  p += der_wrap(0x30, tmp, vp, tbs_body + p);
  /* subject & spki */
  gs_memcpy(tbs_body + p, seq_empty, 2); p += 2;
  gs_memcpy(tbs_body + p, seq_empty, 2); p += 2;
  /* extension: SAN OID 2.5.29.17 */
  size_t gp = der_wrap(0x82, (const uint8_t *)san_dns, gs_strlen(san_dns), tmp);
  size_t sp = der_wrap(0x30, tmp, gp, tmp2);
  size_t ep = 0;
  uint8_t oid_san[5] = { 0x06,0x03,0x55,0x1d,0x11 };
  gs_memcpy(tmp3 + ep, oid_san, 5); ep += 5;
  ep += der_wrap(0x04, tmp2, sp, tmp3 + ep);
  size_t ext_len = der_wrap(0x30, tmp3, ep, tmp);
  size_t exts_len = der_wrap(0x30, tmp, ext_len, tmp2);
  p += der_wrap(0xa3, tmp2, exts_len, tbs_body + p);

  uint8_t cert_body[320];
  size_t cp = der_wrap(0x30, tbs_body, p, cert_body);
  return der_wrap(0x30, cert_body, cp, out);
}

static uint32_t g_checks = 0, g_fails = 0;
static void check(int cond, const char *name) {
  g_checks++;
  if (!cond) { g_fails++; write_str(1, "FAIL: "); write_str(1, name); write_str(1, "\n"); }
}

static int run_selftest(void) {
  /* 1. DNS QNAME encoding & negative checks */
  uint8_t qname[64];
  size_t qn = dns_encode_qname("api.globalsystem.cc", qname, sizeof(qname));
  check(qn == 21 && qname[0] == 3 && qname[4] == 12 && qname[17] == 2 && qname[20] == 0, "dns_qname_encode");
  check(dns_encode_qname("", qname, sizeof(qname)) == 0, "dns_qname_empty_reject");
  check(dns_encode_qname("a..b", qname, sizeof(qname)) == 0, "dns_qname_double_dot_reject");

  /* 2. Live UDP loopback DNS A-record query with compression pointer 0xC00C */
  int sfd = (int)sys3(SYS_SOCKET, AF_INET, SOCK_DGRAM, 0);
  check(sfd >= 0, "dns_udp_socket");
  struct gs_sockaddr_in sa; gs_memset(&sa, 0, sizeof(sa));
  sa.sin_family = AF_INET; sa.sin_port = 0; sa.sin_addr = 0x0100007fu;
  check(sys3(SYS_BIND, sfd, (long)&sa, sizeof(sa)) == 0, "dns_udp_bind");
  uint32_t salen = sizeof(sa);
  check(sys3(SYS_GETSOCKNAME, sfd, (long)&sa, (long)&salen) == 0, "dns_udp_getsockname");
  uint16_t port = htons16(sa.sin_port);

  long pid = sys1(SYS_FORK, 0);
  if (pid == 0) {
    uint8_t req[256], resp[256];
    struct gs_sockaddr_in cli; uint32_t clen = sizeof(cli);
    long n = sys6(SYS_RECVFROM, sfd, (long)req, sizeof(req), 0, (long)&cli, (long)&clen);
    if (n >= 17) {
      gs_memcpy(resp, req, (size_t)n);
      put_u16(resp + 2, 0x8180); /* QR=1, RD=1, RA=1, NOERROR */
      put_u16(resp + 6, 1);      /* ANCOUNT=1 */
      size_t p = (size_t)n;
      put_u16(resp + p, 0xc00c); p += 2; /* compressed pointer to QNAME */
      put_u16(resp + p, 1); p += 2;      /* TYPE=A */
      put_u16(resp + p, 1); p += 2;      /* CLASS=IN */
      resp[p++]=0; resp[p++]=0; resp[p++]=0; resp[p++]=60; /* TTL=60 */
      put_u16(resp + p, 4); p += 2;      /* RDLENGTH=4 */
      resp[p++]=203; resp[p++]=0; resp[p++]=113; resp[p++]=42;
      sys6(SYS_SENDTO, sfd, (long)resp, (long)p, 0, (long)&cli, clen);
    }
    sys1(SYS_CLOSE, sfd);
    sys1(SYS_EXIT, 0);
  }
  uint8_t ip[4] = {0,0,0,0};
  check(dns_udp_query_a(0x0100007fu, port, 0x4242, "api.globalsystem.cc", ip) == 1 &&
        ip[0] == 203 && ip[1] == 0 && ip[2] == 113 && ip[3] == 42, "dns_udp_loopback_resolve_ok");
  sys1(SYS_CLOSE, sfd);
  int st = 0; sys4(SYS_WAIT4, pid, (long)&st, 0, 0);

  /* 3. Fail-closed DNS parser negatives */
  uint8_t bad[32]; gs_memset(bad, 0, sizeof(bad));
  put_u16(bad + 0, 0x4242); put_u16(bad + 2, 0x8183); /* NXDOMAIN RCODE=3 */
  put_u16(bad + 4, 1); put_u16(bad + 6, 1);
  check(dns_parse_a_response(bad, sizeof(bad), 0x4242, ip) == 0, "dns_nxdomain_reject");
  put_u16(bad + 2, 0x8180);
  check(dns_parse_a_response(bad, sizeof(bad), 0x9999, ip) == 0, "dns_bad_txid_reject");
  /* Compression loop 0xC00C -> 0xC00C */
  bad[12] = 0xc0; bad[13] = 0x0c;
  check(dns_parse_a_response(bad, sizeof(bad), 0x4242, ip) == 0, "dns_compression_loop_reject");

  /* 4. Unix epoch conversion & leap year */
  check(ymdhms_to_unix(2026, 1, 1, 0, 0, 0) == 1767225600u, "epoch_2026_01_01");
  check(ymdhms_to_unix(2027, 1, 1, 0, 0, 0) == 1798761600u, "epoch_2027_01_01");
  check(ymdhms_to_unix(2024, 2, 29, 12, 0, 0) > 0, "epoch_leap_2024_ok");
  check(ymdhms_to_unix(2025, 2, 29, 12, 0, 0) == 0, "epoch_nonleap_2025_reject");

  /* 5. X.509 DER parser, SAN matching (exact + wildcard), expiry, fail-closed checks */
  uint8_t cert[384];
  uint64_t now = 1798233600u; /* 2026-12-25T21:20Z */
  size_t cl = build_test_cert(cert, "api.globalsystem.cc", "260101000000Z", 0, "20270101000000Z", 1);
  check(x509_verify_der(cert, cl, "api.globalsystem.cc", now) == 1, "x509_exact_san_valid");
  check(x509_verify_der(cert, cl, "API.GlobalSystem.CC", now) == 1, "x509_exact_san_case_insensitive");
  check(x509_verify_der(cert, cl, "evil.example", now) == 0, "x509_host_mismatch_reject");
  check(x509_verify_der(cert, cl, "api.globalsystem.cc", 1798761601u) == 0, "x509_expired_reject");
  check(x509_verify_der(cert, cl, "api.globalsystem.cc", 1767225599u) == 0, "x509_not_yet_valid_reject");
  check(x509_verify_der(cert, cl - 2, "api.globalsystem.cc", now) == 0, "x509_truncated_der_reject");

  cl = build_test_cert(cert, "*.globalsystem.cc", "260101000000Z", 0, "270101000000Z", 0);
  check(x509_verify_der(cert, cl, "edge.globalsystem.cc", now) == 1, "x509_wildcard_single_label_ok");
  check(x509_verify_der(cert, cl, "a.b.globalsystem.cc", now) == 0, "x509_wildcard_deep_reject");
  check(x509_verify_der(cert, cl, "globalsystem.cc", now) == 0, "x509_wildcard_apex_reject");

  /* Indefinite length DER (0x80) must be rejected */
  uint8_t indef[6] = { 0x30, 0x80, 0x02, 0x01, 0x00, 0x00 };
  check(x509_verify_der(indef, sizeof(indef), "api.globalsystem.cc", now) == 0, "x509_indefinite_len_reject");

  write_str(1, "GS_DNS_X509_SELFTEST=");
  write_str(1, g_fails == 0 ? "PASS" : "FAIL");
  write_str(1, " checks=");
  write_u32(1, g_checks - g_fails);
  write_str(1, "/");
  write_u32(1, g_checks);
  write_str(1, "\n");
  return g_fails == 0 ? 0 : 1;
}

int c_main(int argc, char **argv) {
  if (argc == 2 && gs_streq(argv[1], "--selftest")) return run_selftest();
  if (argc == 5 && gs_streq(argv[1], "--dns-query")) {
    uint32_t ip_net = 0; uint64_t port = 0; uint8_t out[4];
    if (!parse_ipv4(argv[2], &ip_net) || !parse_u64_str(argv[3], &port) || port == 0 || port > 65535) return 2;
    if (!dns_udp_query_a(ip_net, (uint16_t)port, 0x51a3, argv[4], out)) return 3;
    write_ipv4(1, out); write_str(1, "\n");
    return 0;
  }
  if (argc == 4 && gs_streq(argv[1], "--verify-cert-stdin")) {
    uint64_t now = 0;
    if (!parse_u64_str(argv[3], &now)) return 2;
    uint8_t buf[4096]; size_t total = 0;
    while (total < sizeof(buf)) {
      long n = sys3(SYS_READ, 0, (long)(buf + total), (long)(sizeof(buf) - total));
      if (n <= 0) break;
      total += (size_t)n;
    }
    return x509_verify_der(buf, total, argv[2], now) ? 0 : 4;
  }
  write_str(2, "usage: gs_dns_x509.elf --selftest | --dns-query <ip> <port> <host> | --verify-cert-stdin <host> <unix_epoch>\n");
  return 64;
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
