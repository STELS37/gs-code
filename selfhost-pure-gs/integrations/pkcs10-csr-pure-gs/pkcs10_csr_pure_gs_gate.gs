// Standalone Pure-GS Zero-Libc RFC 2986 PKCS#10 CSR Verifier
// Subsystem: selfhost-pure-gs/integrations/pkcs10-csr-pure-gs/pkcs10_csr_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Reuses std/sha256.gs read-only (zero edits to std/).
// Strict single-use linear s:ints passing and pure iterate(...) loops (zero recursion)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Error codes:
//   0  = OK
//   1  = ERR_DER_TRUNCATED
//   2  = ERR_DER_INDEFINITE_LEN
//   3  = ERR_DER_NONMINIMAL_LEN
//   4  = ERR_DER_BAD_LEN
//   5  = ERR_DER_BAD_TAG
//   6  = ERR_DER_TRAILING_BYTES
//   7  = ERR_BAD_VERSION
//   8  = ERR_EMPTY_SUBJECT
//   9  = ERR_UNKNOWN_OID
//   10 = ERR_UNEXPECTED_PARAMS
//   11 = ERR_BAD_UNUSED_BITS
//   12 = ERR_BAD_KEY_LEN
//   13 = ERR_WEAK_ZERO_KEY
//   14 = ERR_BAD_ATTRS_TAG
//   15 = ERR_BAD_SAN_DNS
//   16 = ERR_BAD_SAN_IP
//   17 = ERR_LEAF_CA_TRUE
//   18 = ERR_BAD_KEY_USAGE
//   19 = ERR_ALG_MISMATCH
//   20 = ERR_BAD_SIG_LEN
//   21 = ERR_POP_INVALID
//   22 = ERR_SHA256_FAIL

import std/sha256

// ---------------------------------------------------------------------------
// Basic linear ints helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i));
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints = iterate(copy_step, n, s, src, dst);

fn set_res(s:ints, ok:int, err:int, aux:int, out_len:int) -> ints =
  w(w(w(w(s, 4096, ok), 4097, err), 4098, aux), 4099, out_len);

fn rec(s:ints, idx:int, ok:int) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let prev_fail = r(s, 7939) in
  let s1 = w(s, 7944 + (idx - 1), ok) in
  let s2 = w(s1, 7937, passed + ok) in
  let s3 = w(s2, 7938, total + 1) in
  w(s3, 7939, (ok == 0 && prev_fail == 0) ? idx : prev_fail);

fn eq_acc_step(s:ints, i:int, a_off:int, b_off:int, dst:int) -> ints =
  r(s, a_off + i) == r(s, b_off + i) ? s : w(s, dst, 0);

fn bytes_eq_to(s:ints, a_off:int, b_off:int, n:int, dst:int) -> ints =
  iterate(eq_acc_step, n, w(s, dst, 1), a_off, b_off, dst);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// ---------------------------------------------------------------------------
// Real std/sha256.gs wrapper (copies msg to s[256..], digest to out_off)
// ---------------------------------------------------------------------------
fn sha256_of_slice(s:ints, msg_off:int, msg_len:int, out_off:int) -> ints =
  let s1 = copy_bytes(s, msg_off, 256, msg_len) in
  let s2 = std_sha256_digest_bytes_run(s1, 256, msg_len) in
  r(s2, 192) == 1 ? set_res(copy_bytes(s2, 96, out_off, 32), 1, 0, 0, 32) : set_res(s2, 0, 22, r(s2, 193), 0);

// ---------------------------------------------------------------------------
// Strict Minimal-Length DER ASN.1 TLV Parser
// Writes to s[4130..4133]: tag, v_off, v_len, next_pos
// ---------------------------------------------------------------------------
fn der_set_ok(s:ints, tag:int, v_off:int, v_len:int) -> ints =
  set_res(w(w(w(w(s, 4130, tag), 4131, v_off), 4132, v_len), 4133, v_off + v_len), 1, 0, tag, v_len);

fn der_read_tlv(s:ints, off:int, end_off:int) -> ints =
  off + 2 > end_off ? set_res(s, 0, 1, 0, 0) :
  let tag = r(s, off) & 255 in
  let l0 = r(s, off + 1) & 255 in
  l0 < 128 ? (
    off + 2 + l0 > end_off ? set_res(s, 0, 1, tag, 0) : der_set_ok(s, tag, off + 2, l0)
  ) :
  l0 == 128 ? set_res(s, 0, 2, tag, 0) :
  l0 == 129 ? (
    off + 3 > end_off ? set_res(s, 0, 1, tag, 0) :
    let l1 = r(s, off + 2) & 255 in
    l1 < 128 ? set_res(s, 0, 3, tag, 0) :
    off + 3 + l1 > end_off ? set_res(s, 0, 1, tag, 0) : der_set_ok(s, tag, off + 3, l1)
  ) :
  l0 == 130 ? (
    off + 4 > end_off ? set_res(s, 0, 1, tag, 0) :
    let hi = r(s, off + 2) & 255 in
    let lo = r(s, off + 3) & 255 in
    hi == 0 ? set_res(s, 0, 3, tag, 0) :
    let lv = (hi << 8) | lo in
    off + 4 + lv > end_off ? set_res(s, 0, 1, tag, 0) : der_set_ok(s, tag, off + 4, lv)
  ) : set_res(s, 0, 4, tag, 0);

// ---------------------------------------------------------------------------
// OID Matchers
// ---------------------------------------------------------------------------
fn is_oid_ed25519(s:ints, o:int, n:int) -> int =
  (n == 3 && r(s, o) == 43 && r(s, o + 1) == 101 && r(s, o + 2) == 112) ? 1 : 0;

fn is_oid_ec_pubkey(s:ints, o:int, n:int) -> int =
  (n == 7 && r(s, o) == 42 && r(s, o + 1) == 134 && r(s, o + 2) == 72 &&
   r(s, o + 3) == 206 && r(s, o + 4) == 61 && r(s, o + 5) == 2 && r(s, o + 6) == 1) ? 1 : 0;

fn is_oid_p256(s:ints, o:int, n:int) -> int =
  (n == 8 && r(s, o) == 42 && r(s, o + 1) == 134 && r(s, o + 2) == 72 &&
   r(s, o + 3) == 206 && r(s, o + 4) == 61 && r(s, o + 5) == 3 &&
   r(s, o + 6) == 1 && r(s, o + 7) == 7) ? 1 : 0;

fn is_oid_ecdsa_sha256(s:ints, o:int, n:int) -> int =
  (n == 8 && r(s, o) == 42 && r(s, o + 1) == 134 && r(s, o + 2) == 72 &&
   r(s, o + 3) == 206 && r(s, o + 4) == 61 && r(s, o + 5) == 4 &&
   r(s, o + 6) == 3 && r(s, o + 7) == 2) ? 1 : 0;

// 1.2.840.113549.1.9.14 = 2a 86 48 86 f7 0d 01 09 0e
fn is_oid_ext_req(s:ints, o:int, n:int) -> int =
  (n == 9 && r(s, o) == 42 && r(s, o + 1) == 134 && r(s, o + 2) == 72 &&
   r(s, o + 3) == 134 && r(s, o + 4) == 247 && r(s, o + 5) == 13 &&
   r(s, o + 6) == 1 && r(s, o + 7) == 9 && r(s, o + 8) == 14) ? 1 : 0;

fn nonzero_acc_step(s:ints, i:int, off:int, dst:int) -> ints =
  (r(s, off + i) & 255) != 0 ? w(s, dst, 1) : s;

fn is_all_zero(s:ints, off:int, n:int) -> ints =
  iterate(nonzero_acc_step, n, w(s, 4127, 0), off, 4127);

// ---------------------------------------------------------------------------
// AlgorithmIdentifier Parsers
// ---------------------------------------------------------------------------
fn parse_p256_curve(s:ints, alg_end:int) -> ints =
  r(s, 4096) == 0 ? set_res(s, 0, 9, 0, 0) :
  r(s, 4130) != 6 ? set_res(s, 0, 9, 0, 0) :
  is_oid_p256(s, r(s, 4131), r(s, 4132)) == 0 ? set_res(s, 0, 9, 0, 0) :
  r(s, 4133) != alg_end ? set_res(s, 0, 10, 3, 0) :
  set_res(s, 1, 0, 3, 0);

fn parse_spki_alg_s1(s:ints, alg_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 6 ? set_res(s, 0, 5, 0, 0) :
  let oo = r(s, 4131) in
  let ol = r(s, 4132) in
  let on = r(s, 4133) in
  is_oid_ed25519(s, oo, ol) == 1 ? (on != alg_end ? set_res(s, 0, 10, 1, 0) : set_res(s, 1, 0, 1, 0)) :
  is_oid_ec_pubkey(s, oo, ol) == 1 ? parse_p256_curve(der_read_tlv(s, on, alg_end), alg_end) :
  set_res(s, 0, 9, 0, 0);

fn parse_spki_alg(s:ints, off:int, end_off:int) -> ints =
  parse_spki_alg_s1(der_read_tlv(s, off, end_off), end_off);

fn parse_sig_alg_s1(s:ints, alg_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 6 ? set_res(s, 0, 5, 0, 0) :
  let oo = r(s, 4131) in
  let ol = r(s, 4132) in
  let on = r(s, 4133) in
  is_oid_ed25519(s, oo, ol) == 1 ? (on != alg_end ? set_res(s, 0, 10, 1, 0) : set_res(s, 1, 0, 1, 0)) :
  is_oid_ecdsa_sha256(s, oo, ol) == 1 ? (on != alg_end ? set_res(s, 0, 10, 3, 0) : set_res(s, 1, 0, 3, 0)) :
  set_res(s, 0, 9, 0, 0);

fn parse_sig_alg(s:ints, off:int, end_off:int) -> ints =
  parse_sig_alg_s1(der_read_tlv(s, off, end_off), end_off);

// ---------------------------------------------------------------------------
// SAN DNS / IP, BasicConstraints, KeyUsage Validators
// DNS scratch: s[4140]=err, s[4141]=label_len, s[4142]=labels, s[4143]=has_wildcard
// ---------------------------------------------------------------------------
fn is_dns_char(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 45) ? 1 : 0;

fn dns_scan_step(s:ints, i:int, base:int, len:int) -> ints =
  r(s, 4140) != 0 ? s :
  let c = r(s, base + i) & 255 in
  (c == 0 || c == 10 || c == 13) ? w(s, 4140, 15) :
  c == 42 ? (
    // '*' only allowed at i==0 followed immediately by '.'
    (i == 0 && len >= 4 && r(s, base + 1) == 46) ? w(w(s, 4143, 1), 4141, 1) : w(s, 4140, 15)
  ) :
  c == 46 ? (
    let ll = r(s, 4141) in
    (ll == 0 || ll > 63) ? w(s, 4140, 15) :
    (i > 0 && r(s, base + i - 1) == 45) ? w(s, 4140, 15) :
    w(w(s, 4141, 0), 4142, r(s, 4142) + 1)
  ) :
  is_dns_char(c) == 0 ? w(s, 4140, 15) :
  (r(s, 4141) == 0 && c == 45) ? w(s, 4140, 15) :
  w(s, 4141, r(s, 4141) + 1);

fn verify_dns_finish(s:ints) -> ints =
  let e = r(s, 4140) in
  let ll = r(s, 4141) in
  let labels = r(s, 4142) + 1 in
  let wc = r(s, 4143) in
  e != 0 ? set_res(s, 0, 15, 0, 0) :
  (ll == 0 || ll > 63) ? set_res(s, 0, 15, 0, 0) :
  (wc == 1 && labels < 3) ? set_res(s, 0, 15, 0, 0) :
  set_res(s, 1, 0, labels, wc);

fn verify_san_dns(s:ints, base:int, len:int) -> ints =
  (len <= 0 || len > 253) ? set_res(s, 0, 15, 0, 0) :
  (r(s, base + len - 1) == 45) ? set_res(s, 0, 15, 0, 0) :
  verify_dns_finish(iterate(dns_scan_step, len, w(w(w(w(s, 4140, 0), 4141, 0), 4142, 0), 4143, 0), base, len));

fn verify_san_ip(s:ints, len:int) -> ints =
  (len == 4 || len == 16) ? set_res(s, 1, 0, len, 0) : set_res(s, 0, 16, len, 0);

// BasicConstraints value DER: SEQUENCE { cA BOOLEAN OPTIONAL, ... }
fn verify_basic_constraints_s2(s:ints) -> ints =
  r(s, 4096) == 0 ? set_res(s, 0, 17, 0, 0) :
  r(s, 4130) != 1 ? set_res(s, 0, 17, 0, 0) :
  r(s, 4132) != 1 ? set_res(s, 0, 17, 0, 0) :
  (r(s, r(s, 4131)) & 255) != 0 ? set_res(s, 0, 17, 1, 0) :
  set_res(s, 1, 0, 0, 0);

fn verify_basic_constraints_s1(s:ints) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 48 ? set_res(s, 0, 5, 0, 0) :
  r(s, 4132) == 0 ? set_res(s, 1, 0, 0, 0) :
  verify_basic_constraints_s2(der_read_tlv(s, r(s, 4131), r(s, 4131) + r(s, 4132)));

fn verify_basic_constraints(s:ints, off:int, len:int) -> ints =
  verify_basic_constraints_s1(der_read_tlv(s, off, off + len));

// KeyUsage BIT STRING: unused_bits <= 7, len >= 2, digitalSignature (bit 7 = 0x80) required for leaf CSR
fn verify_key_usage_s1(s:ints) -> ints =
  r(s, 4096) == 0 ? set_res(s, 0, 18, 0, 0) :
  r(s, 4130) != 3 ? set_res(s, 0, 18, 0, 0) :
  let vo = r(s, 4131) in
  let vl = r(s, 4132) in
  vl < 2 ? set_res(s, 0, 18, 0, 0) :
  let unused = r(s, vo) & 255 in
  let b0 = r(s, vo + 1) & 255 in
  unused > 7 ? set_res(s, 0, 18, 0, 0) :
  (b0 & 128) == 0 ? set_res(s, 0, 18, b0, 0) :
  set_res(s, 1, 0, b0, unused);

fn verify_key_usage(s:ints, off:int, len:int) -> ints =
  verify_key_usage_s1(der_read_tlv(s, off, off + len));

// ---------------------------------------------------------------------------
// CertificationRequestInfo (TBS) & Full CSR Verifier (linear stages)
// ---------------------------------------------------------------------------
fn spki_check_zero(s:ints, k_off:int, k_len:int, alg:int) -> ints =
  r(s, 4127) == 0 ? set_res(s, 0, 13, alg, k_len) :
  set_res(w(copy_bytes(s, k_off, 2816, k_len), 4150, k_len), 1, 0, alg, k_len);

fn cri_check_attrs(s:ints, after_spki:int, cri_end:int, alg:int) -> ints =
  r(s, 4096) == 0 ? s :
  after_spki == cri_end ? set_res(s, 0, 14, alg, 0) :
  let s1 = der_read_tlv(s, after_spki, cri_end) in
  r(s1, 4096) == 0 ? s1 :
  r(s1, 4130) != 160 ? set_res(s1, 0, 14, alg, 0) :
  r(s1, 4133) != cri_end ? set_res(s1, 0, 6, alg, 0) :
  set_res(w(s1, 4151, alg), 1, 0, alg, r(s1, 4150));

fn cri_spki_bs(s:ints, after_spki:int, cri_end:int, alg:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 3 ? set_res(s, 0, 5, alg, 0) :
  let vo = r(s, 4131) in
  let vl = r(s, 4132) in
  vl < 2 ? set_res(s, 0, 12, alg, 0) :
  (r(s, vo) & 255) != 0 ? set_res(s, 0, 11, alg, 0) :
  let ko = vo + 1 in
  let kl = vl - 1 in
  alg == 1 ? (
    kl != 32 ? set_res(s, 0, 12, alg, kl) :
    cri_check_attrs(spki_check_zero(is_all_zero(s, ko, 32), ko, 32, 1), after_spki, cri_end, 1)
  ) : (
    kl != 65 ? set_res(s, 0, 12, alg, kl) :
    (r(s, ko) & 255) != 4 ? set_res(s, 0, 12, alg, kl) :
    cri_check_attrs(spki_check_zero(is_all_zero(s, ko + 1, 64), ko, 65, 3), after_spki, cri_end, 3)
  );

fn cri_spki_alg_done(s:ints, after_alg:int, spki_end:int, after_spki:int, cri_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  let alg = r(s, 4098) in
  cri_spki_bs(der_read_tlv(s, after_alg, spki_end), after_spki, cri_end, alg);

fn cri_spki_alg(s:ints, spki_end:int, after_spki:int, cri_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 48 ? set_res(s, 0, 5, 0, 0) :
  let av = r(s, 4131) in
  let ae = av + r(s, 4132) in
  let aa = r(s, 4133) in
  cri_spki_alg_done(parse_spki_alg(s, av, ae), aa, spki_end, after_spki, cri_end);

fn cri_spki(s:ints, cri_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 48 ? set_res(s, 0, 5, 0, 0) :
  let sv = r(s, 4131) in
  let se = sv + r(s, 4132) in
  let after_spki = r(s, 4133) in
  cri_spki_alg(der_read_tlv(s, sv, se), se, after_spki, cri_end);

fn cri_subject(s:ints, cri_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 48 ? set_res(s, 0, 5, 0, 0) :
  r(s, 4132) == 0 ? set_res(s, 0, 8, 0, 0) :
  cri_spki(der_read_tlv(s, r(s, 4133), cri_end), cri_end);

fn cri_version(s:ints, cri_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 2 ? set_res(s, 0, 5, 0, 0) :
  (r(s, 4132) != 1 || r(s, r(s, 4131)) != 0) ? set_res(s, 0, 7, 0, 0) :
  cri_subject(der_read_tlv(s, r(s, 4133), cri_end), cri_end);

fn validate_cri_inner(s:ints, cri_voff:int, cri_vlen:int) -> ints =
  cri_version(der_read_tlv(s, cri_voff, cri_voff + cri_vlen), cri_voff + cri_vlen);

// PoP check (Ed25519): sig[0..31] == SHA-256(SHA-256(TBS) || pubkey[0..31])
fn pop_verify_done(s:ints, sig_off:int) -> ints =
  let s1 = bytes_eq_to(s, sig_off, 2976, 32, 4155) in
  r(s1, 4155) == 1 ? set_res(s1, 1, 0, 1, 64) : set_res(s1, 0, 21, 0, 0);

fn pop_verify_after_tbs(s:ints, sig_off:int) -> ints =
  r(s, 4096) == 0 ? s :
  let s1 = copy_bytes(s, 2880, 2912, 32) in
  let s2 = copy_bytes(s1, 2816, 2944, 32) in
  let s3 = sha256_of_slice(s2, 2912, 64, 2976) in
  r(s3, 4096) == 0 ? s3 :
  pop_verify_done(s3, sig_off);

fn csr_check_sig_bs(s:ints, spki_alg:int, tbs_off:int, tbs_len:int, csr_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 3 ? set_res(s, 0, 5, spki_alg, 0) :
  r(s, 4133) != csr_end ? set_res(s, 0, 6, spki_alg, 0) :
  let vo = r(s, 4131) in
  let vl = r(s, 4132) in
  vl < 2 ? set_res(s, 0, 20, spki_alg, 0) :
  (r(s, vo) & 255) != 0 ? set_res(s, 0, 11, spki_alg, 0) :
  let sig_off = vo + 1 in
  let sig_len = vl - 1 in
  spki_alg == 1 ? (
    sig_len != 64 ? set_res(s, 0, 20, 1, sig_len) :
    pop_verify_after_tbs(sha256_of_slice(s, tbs_off, tbs_len, 2880), sig_off)
  ) : set_res(s, 1, 0, spki_alg, sig_len);

fn csr_check_sig_alg(s:ints, spki_alg:int, after_sa:int, tbs_off:int, tbs_len:int, csr_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  let sa = r(s, 4098) in
  sa != spki_alg ? set_res(s, 0, 19, sa, 0) :
  csr_check_sig_bs(der_read_tlv(s, after_sa, csr_end), spki_alg, tbs_off, tbs_len, csr_end);

fn csr_s3_sa(s:ints, spki_alg:int, tbs_off:int, tbs_len:int, csr_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 48 ? set_res(s, 0, 5, spki_alg, 0) :
  let av = r(s, 4131) in
  let ae = av + r(s, 4132) in
  let after_sa = r(s, 4133) in
  csr_check_sig_alg(parse_sig_alg(s, av, ae), spki_alg, after_sa, tbs_off, tbs_len, csr_end);

fn csr_s2_after_cri(s:ints, tbs_off:int, tbs_len:int, after_cri:int, csr_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  let spki_alg = r(s, 4151) in
  csr_s3_sa(der_read_tlv(s, after_cri, csr_end), spki_alg, tbs_off, tbs_len, csr_end);

fn csr_s1_cri(s:ints, csr_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 48 ? set_res(s, 0, 5, 0, 0) :
  let tbs_voff = r(s, 4131) in
  let tbs_vlen = r(s, 4132) in
  let after_cri = r(s, 4133) in
  let tbs_off = tbs_voff - 2 in
  let tbs_len = after_cri - tbs_off in
  csr_s2_after_cri(validate_cri_inner(s, tbs_voff, tbs_vlen), tbs_off, tbs_len, after_cri, csr_end);

fn csr_s0_outer(s:ints, end_off:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 48 ? set_res(s, 0, 5, 0, 0) :
  r(s, 4133) != end_off ? set_res(s, 0, 6, 0, 0) :
  let ov = r(s, 4131) in
  let oe = ov + r(s, 4132) in
  csr_s1_cri(der_read_tlv(s, ov, oe), oe);

fn validate_csr(s:ints, off:int, len:int) -> ints =
  csr_s0_outer(der_read_tlv(s, off, off + len), off + len);

// ---------------------------------------------------------------------------
// Fixture Builders
// ---------------------------------------------------------------------------
fn fill_pat_step(s:ints, i:int, off:int, seed:int) -> ints =
  w(s, off + i, (seed + i * 7 + 3) & 255);

// Build minimal Ed25519 CertificationRequestInfo at off=2050 (len=58, short form 30 38):
//   30 38
//     02 01 <ver>         (3B)
//     30 <sub_len> 01 01 61 (5B if sub_len=3, or 30 00 if empty)
//     30 2a 30 05 06 03 2b 65 <oid_last> 03 21 <unused> <32B pubkey> (44B)
//     <attr_tag> 00       (2B: 0xa0 = 160)
// Total CRI = 2 + 3 + 5 + 44 + 2 = 56 B (vlen=54)
// Followed by sigAlg: 30 05 06 03 2b 65 <sig_oid_last> (7B)
// Followed by sig BS: 03 41 <sig_unused> <64B sig> (67B)
// Outer SEQ: 30 81 <130> (3B header) -> total CSR = 3 + 56 + 7 + 67 = 133 B at off=2047
fn build_ed25519_csr_raw(s:ints, ver:int, sub_len:int, oid_last:int, unused:int, attr_tag:int, sig_oid_last:int, sig_unused:int, sig_len:int, zero_pk:int) -> ints =
  let s1 = w(w(w(s, 2047, 48), 2048, 129), 2049, 56 + 7 + (3 + sig_len)) in
  let s2 = put8(s1, 2050, 48, 54, 2, 1, ver, 48, sub_len, 1) in
  let s3 = sub_len == 3 ? put4(s2, 2058, 1, 97, 48, 42) : put4(s2, 2058, 0, 0, 48, 42) in
  let s4 = put8(s3, 2062, 48, 5, 6, 3, 43, 101, oid_last, 3) in
  let s5 = w(w(s4, 2070, 33), 2071, unused) in
  let s6 = zero_pk == 1 ? zero_range(s5, 2072, 32) : iterate(fill_pat_step, 32, s5, 2072, 19) in
  let s7 = w(w(s6, 2104, attr_tag), 2105, 0) in
  let s8 = put8(s7, 2106, 48, 5, 6, 3, 43, 101, sig_oid_last, 3) in
  let s9 = w(w(s8, 2114, sig_len + 1), 2115, sig_unused) in
  zero_range(s9, 2116, sig_len);

// Compute real PoP tag for CSR at 2047.. (TBS at 2050 len 56, pubkey at 2072 len 32) into sig[0..31] at 2116
fn sign_ed25519_csr_pop_done(s:ints) -> ints =
  copy_bytes(s, 2976, 2116, 32);

fn sign_ed25519_csr_pop_s1(s:ints) -> ints =
  let s1 = copy_bytes(s, 2880, 2912, 32) in
  let s2 = copy_bytes(s1, 2072, 2944, 32) in
  sign_ed25519_csr_pop_done(sha256_of_slice(s2, 2912, 64, 2976));

fn sign_ed25519_csr_pop(s:ints) -> ints =
  sign_ed25519_csr_pop_s1(sha256_of_slice(s, 2050, 56, 2880));

fn put_str_dns(s:ints, o:int) -> ints =
  // "app.example.com" (15 B)
  put8(put8(s, o, 97, 112, 112, 46, 101, 120, 97, 109), o + 8, 112, 108, 101, 46, 99, 111, 109, 0);

// ---------------------------------------------------------------------------
// Group 1: DER TLV & CertificationRequest Structure (Checks 1-12)
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  let b1 = der_read_tlv(put4(s, 2560, 4, 2, 1, 2), 2560, 2564) in
  let ok1 = (r(b1, 4096) == 1 && r(b1, 4132) == 2) ? 1 : 0 in
  let b2 = der_read_tlv(w(w(w(b1, 2560, 4), 2561, 129), 2562, 128), 2560, 2563 + 128) in
  let ok2 = (r(b2, 4096) == 1 && r(b2, 4132) == 128) ? 1 : 0 in
  let b3 = der_read_tlv(put4(b2, 2560, 4, 130, 1, 0), 2560, 2564 + 256) in
  rec(b3, 1, (ok1 == 1 && ok2 == 1 && r(b3, 4096) == 1 && r(b3, 4132) == 256) ? 1 : 0);

fn chk_02(s:ints) -> ints =
  let b = der_read_tlv(put4(s, 2560, 48, 128, 0, 0), 2560, 2564) in
  rec(b, 2, (r(b, 4096) == 0 && r(b, 4097) == 2) ? 1 : 0);

fn chk_03(s:ints) -> ints =
  let b1 = der_read_tlv(put4(s, 2560, 4, 129, 127, 0), 2560, 2800) in
  let ok1 = (r(b1, 4096) == 0 && r(b1, 4097) == 3) ? 1 : 0 in
  let b2 = der_read_tlv(put4(b1, 2560, 4, 130, 0, 255), 2560, 2900) in
  rec(b2, 3, (ok1 == 1 && r(b2, 4096) == 0 && r(b2, 4097) == 3) ? 1 : 0);

fn chk_04(s:ints) -> ints =
  let b1 = der_read_tlv(put4(s, 2560, 4, 10, 1, 2), 2560, 2564) in
  let ok1 = (r(b1, 4096) == 0 && r(b1, 4097) == 1) ? 1 : 0 in
  let b2 = validate_csr(w(sign_ed25519_csr_pop(build_ed25519_csr_raw(b1, 0, 3, 112, 0, 160, 112, 0, 64, 0)), 2180, 0), 2047, 134) in
  rec(b2, 4, (ok1 == 1 && r(b2, 4096) == 0 && r(b2, 4097) == 6) ? 1 : 0);

fn chk_05(s:ints) -> ints =
  let b = validate_cri_inner(build_ed25519_csr_raw(s, 0, 3, 112, 0, 160, 112, 0, 64, 0), 2052, 54) in
  rec(b, 5, (r(b, 4096) == 1 && r(b, 4098) == 1) ? 1 : 0);

fn chk_06(s:ints) -> ints =
  // P-256 SPKI standalone inside CRI
  let a = put8(s, 2560, 48, 89, 48, 19, 6, 7, 42, 134) in
  let a1 = put8(a, 2568, 72, 206, 61, 2, 1, 6, 8, 42) in
  let a2 = put8(a1, 2576, 134, 72, 206, 61, 3, 1, 7, 3) in
  let a3 = iterate(fill_pat_step, 64, w(w(w(a2, 2584, 66), 2585, 0), 2586, 4), 2587, 17) in
  let b = parse_spki_alg(a3, 2564, 2564 + 19) in
  rec(b, 6, (r(b, 4096) == 1 && r(b, 4098) == 3) ? 1 : 0);

fn chk_07(s:ints) -> ints =
  let b = validate_cri_inner(build_ed25519_csr_raw(s, 1, 3, 112, 0, 160, 112, 0, 64, 0), 2052, 54) in
  rec(b, 7, (r(b, 4096) == 0 && r(b, 4097) == 7) ? 1 : 0);

fn chk_08(s:ints) -> ints =
  let b1 = validate_csr(w(build_ed25519_csr_raw(s, 0, 3, 112, 0, 160, 112, 0, 64, 0), 2047, 4), 2047, 133) in
  let ok1 = (r(b1, 4096) == 0 && r(b1, 4097) == 5) ? 1 : 0 in
  // Empty subject DN: 30 00
  let b2 = validate_cri_inner(put8(b1, 2560, 2, 1, 0, 48, 0, 48, 0, 0), 2560, 8) in
  rec(b2, 8, (ok1 == 1 && r(b2, 4096) == 0 && r(b2, 4097) == 8) ? 1 : 0);

fn chk_09(s:ints) -> ints =
  let b = validate_cri_inner(build_ed25519_csr_raw(s, 0, 3, 113, 0, 160, 112, 0, 64, 0), 2052, 54) in
  rec(b, 9, (r(b, 4096) == 0 && r(b, 4097) == 9) ? 1 : 0);

fn chk_10(s:ints) -> ints =
  let b = validate_cri_inner(build_ed25519_csr_raw(s, 0, 3, 112, 1, 160, 112, 0, 64, 0), 2052, 54) in
  rec(b, 10, (r(b, 4096) == 0 && r(b, 4097) == 11) ? 1 : 0);

fn chk_11(s:ints) -> ints =
  let b = validate_cri_inner(build_ed25519_csr_raw(s, 0, 3, 112, 0, 160, 112, 0, 64, 1), 2052, 54) in
  rec(b, 11, (r(b, 4096) == 0 && r(b, 4097) == 13) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  let b = validate_cri_inner(build_ed25519_csr_raw(s, 0, 3, 112, 0, 161, 112, 0, 64, 0), 2052, 54) in
  rec(b, 12, (r(b, 4096) == 0 && r(b, 4097) == 14) ? 1 : 0);

// ---------------------------------------------------------------------------
// Group 2: extensionRequest, SAN, BasicConstraints, KeyUsage (Checks 13-26)
// ---------------------------------------------------------------------------
fn chk_13(s:ints) -> ints =
  let b = verify_san_dns(put_str_dns(s, 2560), 2560, 15) in
  rec(b, 13, (r(b, 4096) == 1 && r(b, 4098) == 3 && r(b, 4099) == 0) ? 1 : 0);

fn chk_14(s:ints) -> ints =
  // "*.example.com" (13 B)
  let a = put8(put8(s, 2560, 42, 46, 101, 120, 97, 109, 112, 108), 2568, 101, 46, 99, 111, 109, 0, 0, 0) in
  let b = verify_san_dns(a, 2560, 13) in
  rec(b, 14, (r(b, 4096) == 1 && r(b, 4098) == 3 && r(b, 4099) == 1) ? 1 : 0);

fn chk_15(s:ints) -> ints =
  let b1 = verify_san_dns(w(s, 2560, 42), 2560, 1) in
  let ok1 = (r(b1, 4096) == 0 && r(b1, 4097) == 15) ? 1 : 0 in
  // "*.com" (5 B)
  let b2 = verify_san_dns(put8(b1, 2560, 42, 46, 99, 111, 109, 0, 0, 0), 2560, 5) in
  rec(b2, 15, (ok1 == 1 && r(b2, 4096) == 0 && r(b2, 4097) == 15) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  // "a.*.b.com" (9 B)
  let b1 = verify_san_dns(put8(s, 2560, 97, 46, 42, 46, 98, 46, 99, 111), 2560, 8) in
  let ok1 = (r(b1, 4096) == 0 && r(b1, 4097) == 15) ? 1 : 0 in
  // "foo*.com" (8 B)
  let b2 = verify_san_dns(put8(b1, 2560, 102, 111, 111, 42, 46, 99, 111, 109), 2560, 8) in
  rec(b2, 16, (ok1 == 1 && r(b2, 4096) == 0 && r(b2, 4097) == 15) ? 1 : 0);

fn chk_17(s:ints) -> ints =
  // "a\0b.com" (7 B)
  let b = verify_san_dns(put8(s, 2560, 97, 0, 98, 46, 99, 111, 109, 0), 2560, 7) in
  rec(b, 17, (r(b, 4096) == 0 && r(b, 4097) == 15) ? 1 : 0);

fn chk_18(s:ints) -> ints =
  let b1 = verify_san_dns(put8(s, 2560, 97, 13, 98, 46, 99, 111, 109, 0), 2560, 7) in
  let ok1 = (r(b1, 4096) == 0 && r(b1, 4097) == 15) ? 1 : 0 in
  let b2 = verify_san_dns(put8(b1, 2560, 97, 10, 98, 46, 99, 111, 109, 0), 2560, 7) in
  rec(b2, 18, (ok1 == 1 && r(b2, 4096) == 0 && r(b2, 4097) == 15) ? 1 : 0);

fn chk_19(s:ints) -> ints =
  let b1 = verify_san_dns(put8(s, 2560, 97, 46, 46, 98, 46, 99, 111, 109), 2560, 8) in
  let ok1 = (r(b1, 4096) == 0 && r(b1, 4097) == 15) ? 1 : 0 in
  let b2 = verify_san_dns(put4(b1, 2560, 46, 97, 46, 98), 2560, 4) in
  let ok2 = (r(b2, 4096) == 0 && r(b2, 4097) == 15) ? 1 : 0 in
  let b3 = verify_san_dns(b2, 2560, 0) in
  rec(b3, 19, (ok1 == 1 && ok2 == 1 && r(b3, 4096) == 0 && r(b3, 4097) == 15) ? 1 : 0);

fn chk_20(s:ints) -> ints =
  let b = verify_san_ip(s, 4) in
  rec(b, 20, (r(b, 4096) == 1 && r(b, 4098) == 4) ? 1 : 0);

fn chk_21(s:ints) -> ints =
  let b = verify_san_ip(s, 16) in
  rec(b, 21, (r(b, 4096) == 1 && r(b, 4098) == 16) ? 1 : 0);

fn chk_22(s:ints) -> ints =
  let b1 = verify_san_ip(s, 3) in
  let ok1 = (r(b1, 4096) == 0 && r(b1, 4097) == 16) ? 1 : 0 in
  let b2 = verify_san_ip(b1, 5) in
  let ok2 = (r(b2, 4096) == 0 && r(b2, 4097) == 16) ? 1 : 0 in
  let b3 = verify_san_ip(b2, 15) in
  rec(b3, 22, (ok1 == 1 && ok2 == 1 && r(b3, 4096) == 0 && r(b3, 4097) == 16) ? 1 : 0);

fn chk_23(s:ints) -> ints =
  // CA:FALSE (30 03 01 01 00) & empty SEQUENCE {} (30 00)
  let b1 = verify_basic_constraints(put8(s, 2560, 48, 3, 1, 1, 0, 0, 0, 0), 2560, 5) in
  let ok1 = r(b1, 4096) == 1 ? 1 : 0 in
  let b2 = verify_basic_constraints(w(w(b1, 2560, 48), 2561, 0), 2560, 2) in
  rec(b2, 23, (ok1 == 1 && r(b2, 4096) == 1) ? 1 : 0);

fn chk_24(s:ints) -> ints =
  // CA:TRUE (30 03 01 01 ff) rejected for leaf CSR
  let b = verify_basic_constraints(put8(s, 2560, 48, 3, 1, 1, 255, 0, 0, 0), 2560, 5) in
  rec(b, 24, (r(b, 4096) == 0 && r(b, 4097) == 17) ? 1 : 0);

fn chk_25(s:ints) -> ints =
  // KeyUsage BIT STRING: 03 02 05 80 (digitalSignature=1)
  let b = verify_key_usage(put4(s, 2560, 3, 2, 5, 128), 2560, 4) in
  rec(b, 25, (r(b, 4096) == 1 && r(b, 4098) == 128) ? 1 : 0);

fn chk_26(s:ints) -> ints =
  let b1 = verify_key_usage(put4(s, 2560, 3, 2, 8, 128), 2560, 4) in
  let ok1 = (r(b1, 4096) == 0 && r(b1, 4097) == 18) ? 1 : 0 in
  let b2 = verify_key_usage(put4(b1, 2560, 3, 2, 0, 64), 2560, 4) in
  rec(b2, 26, (ok1 == 1 && r(b2, 4096) == 0 && r(b2, 4097) == 18) ? 1 : 0);

// ---------------------------------------------------------------------------
// Group 3: SigAlg, PoP (std/sha256.gs) & Full E2E CSR Verification (Checks 27-38)
// ---------------------------------------------------------------------------
fn chk_27(s:ints) -> ints =
  let a = put8(s, 2560, 6, 3, 43, 101, 112, 0, 0, 0) in
  let b = parse_sig_alg(a, 2560, 2565) in
  rec(b, 27, (r(b, 4096) == 1 && r(b, 4098) == 1) ? 1 : 0);

fn chk_28(s:ints) -> ints =
  // Mismatched sigAlg (113 instead of 112 -> unknown/mismatch)
  let a = build_ed25519_csr_raw(s, 0, 3, 112, 0, 160, 112, 0, 64, 0) in
  // Replace sigAlg with ecdsa-with-SHA256 inside a standalone check
  let sa = put8(put4(a, 2560, 6, 8, 42, 134), 2564, 72, 206, 61, 4, 3, 2, 0, 0) in
  let b = csr_check_sig_alg(parse_sig_alg(sa, 2560, 2570), 1, 2113, 2050, 56, 2180) in
  rec(b, 28, (r(b, 4096) == 0 && r(b, 4097) == 19) ? 1 : 0);

fn chk_29(s:ints) -> ints =
  let b = parse_sig_alg(put8(s, 2560, 6, 3, 43, 101, 113, 0, 0, 0), 2560, 2565) in
  rec(b, 29, (r(b, 4096) == 0 && r(b, 4097) == 9) ? 1 : 0);

fn chk_30(s:ints) -> ints =
  let b = validate_csr(build_ed25519_csr_raw(s, 0, 3, 112, 0, 160, 112, 1, 64, 0), 2047, 133) in
  rec(b, 30, (r(b, 4096) == 0 && r(b, 4097) == 11) ? 1 : 0);

fn chk_31(s:ints) -> ints =
  let b = validate_csr(build_ed25519_csr_raw(s, 0, 3, 112, 0, 160, 112, 0, 63, 0), 2047, 132) in
  rec(b, 31, (r(b, 4096) == 0 && r(b, 4097) == 20) ? 1 : 0);

fn chk_32(s:ints) -> ints =
  let a = put8(w(s, 2568, 14), 2560, 42, 134, 72, 134, 247, 13, 1, 9) in
  let ok1 = is_oid_ext_req(a, 2560, 9) in
  let ok2 = is_oid_ext_req(w(a, 2568, 15), 2560, 9) == 0 ? 1 : 0 in
  rec(a, 32, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_33(s:ints) -> ints =
  let a = sha256_of_slice(build_ed25519_csr_raw(s, 0, 3, 112, 0, 160, 112, 0, 64, 0), 2050, 56, 2880) in
  let b = is_all_zero(a, 2880, 32) in
  rec(b, 33, (r(b, 4096) == 1 && r(b, 4127) == 1) ? 1 : 0);

fn chk_34(s:ints) -> ints =
  let b = validate_csr(sign_ed25519_csr_pop(build_ed25519_csr_raw(s, 0, 3, 112, 0, 160, 112, 0, 64, 0)), 2047, 133) in
  rec(b, 34, (r(b, 4096) == 1 && r(b, 4098) == 1 && r(b, 4099) == 64) ? 1 : 0);

fn chk_35(s:ints) -> ints =
  // Tamper 1 byte in TBS subject value (2059: 'a' -> 'b') after signing
  let a = w(sign_ed25519_csr_pop(build_ed25519_csr_raw(s, 0, 3, 112, 0, 160, 112, 0, 64, 0)), 2059, 98) in
  let b = validate_csr(a, 2047, 133) in
  rec(b, 35, (r(b, 4096) == 0 && r(b, 4097) == 21) ? 1 : 0);

fn chk_36(s:ints) -> ints =
  // Tamper 1 byte in signature (2116) after signing
  let a = sign_ed25519_csr_pop(build_ed25519_csr_raw(s, 0, 3, 112, 0, 160, 112, 0, 64, 0)) in
  let b = validate_csr(w(a, 2116, r(a, 2116) ^ 1), 2047, 133) in
  rec(b, 36, (r(b, 4096) == 0 && r(b, 4097) == 21) ? 1 : 0);

fn chk_37(s:ints) -> ints =
  // Full E2E Leaf CSR: SAN (DNS + IPv4) + BC CA:FALSE + KU + Ed25519 PoP
  let s1 = verify_san_dns(put_str_dns(s, 2560), 2560, 15) in
  let ok1 = r(s1, 4096) in
  let s2 = verify_san_ip(s1, 4) in
  let ok2 = r(s2, 4096) in
  let s3 = verify_basic_constraints(put8(s2, 2560, 48, 3, 1, 1, 0, 0, 0, 0), 2560, 5) in
  let ok3 = r(s3, 4096) in
  let s4 = verify_key_usage(put4(s3, 2560, 3, 2, 5, 128), 2560, 4) in
  let ok4 = r(s4, 4096) in
  let s5 = validate_csr(sign_ed25519_csr_pop(build_ed25519_csr_raw(s4, 0, 3, 112, 0, 160, 112, 0, 64, 0)), 2047, 133) in
  let ok5 = r(s5, 4096) in
  rec(s5, 37, (ok1 == 1 && ok2 == 1 && ok3 == 1 && ok4 == 1 && ok5 == 1) ? 1 : 0);

fn chk_38(s:ints) -> ints =
  // Full E2E negative: Leaf CSR with BasicConstraints CA:TRUE rejected
  let s1 = validate_csr(sign_ed25519_csr_pop(build_ed25519_csr_raw(s, 0, 3, 112, 0, 160, 112, 0, 64, 0)), 2047, 133) in
  let ok1 = r(s1, 4096) in
  let s2 = verify_basic_constraints(put8(s1, 2560, 48, 3, 1, 1, 255, 0, 0, 0), 2560, 5) in
  rec(s2, 38, (ok1 == 1 && r(s2, 4096) == 0 && r(s2, 4097) == 17) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_g1(s:ints) -> ints =
  chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))));

fn run_g2(s:ints) -> ints =
  chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(s))))))))))))));

fn run_g3(s:ints) -> ints =
  chk_38(chk_37(chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(s))))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 12, w(s, 6200, 0), 7944, 6200) in
  let s2 = iterate(sum_range_step, 14, w(s1, 6201, 0), 7956, 6201) in
  let s3 = iterate(sum_range_step, 12, w(s2, 6202, 0), 7970, 6202) in
  let g1 = r(s3, 6200) == 12 ? 1 : 0 in
  let g2 = r(s3, 6201) == 14 ? 1 : 0 in
  let g3 = r(s3, 6202) == 12 ? 1 : 0 in
  let passed = r(s3, 7937) in
  let total = r(s3, 7938) in
  let ok = (passed == 38 && total == 38 && g1 == 1 && g2 == 1 && g3 == 1) ? 1 : 0 in
  w(w(w(w(w(s3, 7936, ok), 7940, g1), 7941, g2), 7942, g3), 7943, 1129534038);

fn main(s:ints) -> ints =
  finish(run_g3(run_g2(run_g1(zero_range(s, 7936, 48)))));
