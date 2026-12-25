/* Shared zero-libc X.509 CA trust bundle & TLS 1.3 Certificate/CertificateVerify
 * verifier for gs_smtp_proto.elf and gs_imap_proto.elf.
 * Reuses single source of truth ../native-https-client-zero-libc/gs_crypto_verify.h
 * (real Ed25519 / ECDSA-P256 / RSA-PSS / RSA-PKCS#1 v1.5) and X.509 logic from gs_https_fetch.c.
 */
#ifndef GS_MAIL_X509_VERIFY_H
#define GS_MAIL_X509_VERIFY_H

#define SYS_TIME 201
static uint64_t gs_now_unix(void) {
  long t = sys1(SYS_TIME, 0);
  return t > 0 ? (uint64_t)t : 0;
}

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


#include "../native-https-client-zero-libc/gs_crypto_verify.h"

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

  /* Validate intermediate chain links + real cryptographic signatures */
  for (size_t i = 1; i < count; i++) {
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

/* File-based CA bundle + PEM/DER chain verification (fail-closed). */
static int gs_x509_verify_pem_chain_file(const char *ca_bundle_path,
                                         const char *host,
                                         const char *chain_pem_path,
                                         uint64_t now_unix,
                                         struct ca_bundle_stats *out_ca_stats) {
  static uint8_t chain_raw[65536];
  static uint8_t chain_ders[8][MAX_DER_TMP];
  const uint8_t *cert_ptrs[8];
  size_t cert_lens[8];
  size_t count = 0;

  struct ca_bundle_stats st;
  if (!ca_bundle_load_file(ca_bundle_path, &st)) return 0;
  if (out_ca_stats) *out_ca_stats = st;

  size_t raw_len = 0;
  if (!read_file_all(chain_pem_path, chain_raw, sizeof(chain_raw), &raw_len)) return 0;
  if (raw_len == 0) return 0;

  const char *BEGIN_TAG = "-----BEGIN CERTIFICATE-----";
  const char *END_TAG   = "-----END CERTIFICATE-----";
  size_t blen = gs_strlen(BEGIN_TAG);
  size_t elen = gs_strlen(END_TAG);
  int saw_pem = 0;
  size_t i = 0;
  while (i < raw_len) {
    if (gs_memeq_prefix((const char *)(chain_raw + i), raw_len - i, BEGIN_TAG)) {
      saw_pem = 1;
      if (count >= 8) return 0;
      size_t start = i + blen;
      size_t end = start;
      while (end < raw_len && !gs_memeq_prefix((const char *)(chain_raw + end), raw_len - end, END_TAG)) end++;
      if (end >= raw_len) return 0;
      size_t dlen = 0;
      if (!b64_decode_strict((const char *)(chain_raw + start), end - start, chain_ders[count], MAX_DER_TMP, &dlen))
        return 0;
      cert_ptrs[count] = chain_ders[count];
      cert_lens[count] = dlen;
      count++;
      i = end + elen;
    } else {
      i++;
    }
  }
  if (!saw_pem) {
    size_t off = 0;
    while (off < raw_len) {
      if (count >= 8) return 0;
      struct der_tlv t;
      if (!der_read_tlv(chain_raw + off, raw_len - off, &t) || t.tag != 0x30) return 0;
      cert_ptrs[count] = chain_raw + off;
      cert_lens[count] = t.total_len;
      count++;
      off += t.total_len;
    }
  }
  if (count == 0) return 0;
  return x509_verify_chain(cert_ptrs, cert_lens, count, host, now_unix);
}

/* Self-contained X.509 test certificate generator (Ed25519) for loopback selftests */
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


#endif /* GS_MAIL_X509_VERIFY_H */
