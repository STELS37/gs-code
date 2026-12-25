// Standalone Pure-GS Zero-Libc PEM / DER / PKCS#8 / SPKI Key Loader & Validator
// Subsystem: selfhost-pure-gs/integrations/pem-key-loader-pure-gs/pem_key_loader_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Zero edits to std/.
// Strict single-use linear s:ints passing and pure iterate(...) loops (zero recursion)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.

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

fn put5(s:ints, o:int, a:int, b:int, c:int, d:int, e:int) -> ints =
  w(put4(s, o, a, b, c, d), o + 4, e);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// ---------------------------------------------------------------------------
// Strict Canonical Base64 Encoder & Decoder (RFC 4648 §3.5)
// ---------------------------------------------------------------------------
fn b64_enc_char(v:int) -> int =
  v < 26 ? (65 + v) :
  v < 52 ? (97 + (v - 26)) :
  v < 62 ? (48 + (v - 52)) :
  v == 62 ? 43 : 47;

fn b64_dec_val(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  (c >= 97 && c <= 122) ? (26 + (c - 97)) :
  (c >= 48 && c <= 57) ? (52 + (c - 48)) :
  c == 43 ? 62 :
  c == 47 ? 63 : -1;

fn b64_enc_tri_step(s:ints, i:int, src:int, dst:int) -> ints =
  let b0 = r(s, src + i * 3) & 255 in
  let b1 = r(s, src + i * 3 + 1) & 255 in
  let b2 = r(s, src + i * 3 + 2) & 255 in
  let o = dst + i * 4 in
  put4(s, o,
    b64_enc_char((b0 >> 2) & 63),
    b64_enc_char(((b0 & 3) << 4) | ((b1 >> 4) & 15)),
    b64_enc_char(((b1 & 15) << 2) | ((b2 >> 6) & 3)),
    b64_enc_char(b2 & 63));

fn b64_encode_rem(s:ints, src:int, dst:int, full:int, rem:int) -> ints =
  let o = dst + full * 4 in
  let si = src + full * 3 in
  rem == 0 ? w(s, 4120, full * 4) :
  rem == 1 ? (
    let b0 = r(s, si) & 255 in
    w(put4(s, o, b64_enc_char((b0 >> 2) & 63), b64_enc_char((b0 & 3) << 4), 61, 61), 4120, full * 4 + 4)
  ) : (
    let b0 = r(s, si) & 255 in
    let b1 = r(s, si + 1) & 255 in
    w(put4(s, o,
      b64_enc_char((b0 >> 2) & 63),
      b64_enc_char(((b0 & 3) << 4) | ((b1 >> 4) & 15)),
      b64_enc_char((b1 & 15) << 2),
      61), 4120, full * 4 + 4)
  );

fn b64_encode(s:ints, src:int, src_len:int, dst:int) -> ints =
  let full = src_len / 3 in
  b64_encode_rem(iterate(b64_enc_tri_step, full, s, src, dst), src, dst, full, src_len % 3);

fn b64_dec_emit1(s:ints, dst:int, v0:int, v1:int) -> ints =
  (v1 & 15) != 0 ? w(s, 4121, 8) :
  let op = r(s, 4122) in
  w(w(s, dst + op, ((v0 << 2) | (v1 >> 4)) & 255), 4122, op + 1);

fn b64_dec_emit2(s:ints, dst:int, v0:int, v1:int, v2:int) -> ints =
  v2 < 0 ? w(s, 4121, 5) :
  (v2 & 3) != 0 ? w(s, 4121, 8) :
  let op = r(s, 4122) in
  let s1 = w(s, dst + op, ((v0 << 2) | (v1 >> 4)) & 255) in
  let s2 = w(s1, dst + op + 1, (((v1 & 15) << 4) | (v2 >> 2)) & 255) in
  w(s2, 4122, op + 2);

fn b64_dec_emit3(s:ints, dst:int, v0:int, v1:int, v2:int, v3:int) -> ints =
  (v2 < 0 || v3 < 0) ? w(s, 4121, 5) :
  let op = r(s, 4122) in
  let s1 = w(s, dst + op, ((v0 << 2) | (v1 >> 4)) & 255) in
  let s2 = w(s1, dst + op + 1, (((v1 & 15) << 4) | (v2 >> 2)) & 255) in
  let s3 = w(s2, dst + op + 2, (((v2 & 3) << 6) | v3) & 255) in
  w(s3, 4122, op + 3);

fn b64_dec_quad(s:ints, i:int, src:int, dst:int, nquads:int) -> ints =
  r(s, 4121) != 0 ? s :
  let q = src + i * 4 in
  let c0 = r(s, q) in
  let c1 = r(s, q + 1) in
  let c2 = r(s, q + 2) in
  let c3 = r(s, q + 3) in
  let is_last = (i == nquads - 1) ? 1 : 0 in
  let p2 = c2 == 61 ? 1 : 0 in
  let p3 = c3 == 61 ? 1 : 0 in
  (c0 == 61 || c1 == 61 || (p2 == 1 && p3 == 0) || ((p2 == 1 || p3 == 1) && is_last == 0)) ? w(s, 4121, 7) :
  let v0 = b64_dec_val(c0) in
  let v1 = b64_dec_val(c1) in
  (v0 < 0 || v1 < 0) ? w(s, 4121, 5) :
  (p2 == 1 && p3 == 1) ? b64_dec_emit1(s, dst, v0, v1) :
  p3 == 1 ? b64_dec_emit2(s, dst, v0, v1, b64_dec_val(c2)) :
  b64_dec_emit3(s, dst, v0, v1, b64_dec_val(c2), b64_dec_val(c3));

fn b64_finish(s:ints) -> ints =
  let e = r(s, 4121) in
  e == 0 ? set_res(s, 1, 0, 0, r(s, 4122)) : set_res(s, 0, e, 0, 0);

fn b64_decode_strict(s:ints, src:int, len:int, dst:int) -> ints =
  len <= 0 ? set_res(s, 0, 6, 0, 0) :
  (len % 4) != 0 ? set_res(s, 0, 6, 0, len) :
  let nquads = len / 4 in
  b64_finish(iterate(b64_dec_quad, nquads, w(w(s, 4121, 0), 4122, 0), src, dst, nquads));

// ---------------------------------------------------------------------------
// PEM Armor Framing & CRLF/LF Normalization (linear helper chain)
// ---------------------------------------------------------------------------
fn write_dashes5(s:ints, o:int) -> ints = put5(s, o, 45, 45, 45, 45, 45);
fn write_begin_pub(s:ints, o:int) -> ints =
  write_dashes5(put8(put8(write_dashes5(s, o),
    o + 5, 66, 69, 71, 73, 78, 32, 80, 85),
    o + 13, 66, 76, 73, 67, 32, 75, 69, 89), o + 21);

fn write_end_pub(s:ints, o:int) -> ints =
  w(w(w(put8(put8(write_dashes5(s, o),
    o + 5, 69, 78, 68, 32, 80, 85, 66, 76),
    o + 13, 73, 67, 32, 75, 69, 89, 45, 45), o + 21, 45), o + 22, 45), o + 23, 45);

fn write_begin_priv(s:ints, o:int) -> ints =
  w(write_dashes5(put8(put8(write_dashes5(s, o),
    o + 5, 66, 69, 71, 73, 78, 32, 80, 82),
    o + 13, 73, 86, 65, 84, 69, 32, 75, 69), o + 22), o + 21, 89);

fn write_end_priv(s:ints, o:int) -> ints =
  put4(put8(put8(write_dashes5(s, o),
    o + 5, 69, 78, 68, 32, 80, 82, 73, 86),
    o + 13, 65, 84, 69, 32, 75, 69, 89, 45), o + 21, 45, 45, 45, 45);

fn strip_crlf_step(s:ints, i:int, start:int, dst:int) -> ints =
  let c = r(s, start + i) in
  (c == 10 || c == 13) ? s :
  let op = r(s, 4123) in
  w(w(s, dst + op, c), 4123, op + 1);

fn is_begin_pfx(s:ints, off:int) -> int =
  (r(s, off) == 45 && r(s, off + 1) == 45 && r(s, off + 2) == 45 &&
   r(s, off + 3) == 45 && r(s, off + 4) == 45 && r(s, off + 5) == 66 &&
   r(s, off + 6) == 69 && r(s, off + 7) == 71 && r(s, off + 8) == 73 &&
   r(s, off + 9) == 78 && r(s, off + 10) == 32) ? 1 : 0;

fn is_end_pfx(s:ints, off:int) -> int =
  (r(s, off) == 45 && r(s, off + 1) == 45 && r(s, off + 2) == 45 &&
   r(s, off + 3) == 45 && r(s, off + 4) == 45 && r(s, off + 5) == 69 &&
   r(s, off + 6) == 78 && r(s, off + 7) == 68 && r(s, off + 8) == 32) ? 1 : 0;

// Use positive sentinel 999999 instead of -1
fn find_lf_step(s:ints, i:int, off:int) -> ints =
  r(s, 4124) != 999999 ? s :
  r(s, off + i) == 10 ? w(s, 4124, off + i) : s;

fn find_end_step(s:ints, i:int, start:int, total_len:int) -> ints =
  r(s, 4125) != 999999 ? s :
  let p = start + i in
  (p + 9 <= total_len && is_end_pfx(s, p) == 1) ? w(s, 4125, p) : s;

fn match_pub_label(s:ints, off:int, n:int) -> int =
  (n == 15 && r(s, off) == 80 && r(s, off + 1) == 85 && r(s, off + 2) == 66 &&
   r(s, off + 3) == 76 && r(s, off + 4) == 73 && r(s, off + 5) == 67 &&
   r(s, off + 6) == 32 && r(s, off + 7) == 75 && r(s, off + 8) == 69 &&
   r(s, off + 9) == 89 && r(s, off + 10) == 45 && r(s, off + 11) == 45 &&
   r(s, off + 12) == 45 && r(s, off + 13) == 45 && r(s, off + 14) == 45) ? 1 : 0;

fn match_priv_label(s:ints, off:int, n:int) -> int =
  (n == 16 && r(s, off) == 80 && r(s, off + 1) == 82 && r(s, off + 2) == 73 &&
   r(s, off + 3) == 86 && r(s, off + 4) == 65 && r(s, off + 5) == 84 &&
   r(s, off + 6) == 69 && r(s, off + 7) == 32 && r(s, off + 8) == 75 &&
   r(s, off + 9) == 69 && r(s, off + 10) == 89 && r(s, off + 11) == 45 &&
   r(s, off + 12) == 45 && r(s, off + 13) == 45 && r(s, off + 14) == 45 &&
   r(s, off + 15) == 45) ? 2 : 0;

fn classify_pem_hdr(s:ints, off:int, n:int) -> int =
  match_pub_label(s, off, n) == 1 ? 1 : match_priv_label(s, off, n);

fn check_trailing_step(s:ints, i:int, off:int) -> ints =
  let c = r(s, off + i) in
  (c == 10 || c == 13) ? s : w(s, 4126, 1);

fn pem_stage4(s:ints, body_start:int, e_pos:int, dst:int, lbl1:int) -> ints =
  r(s, 4126) != 0 ? set_res(s, 0, 1, 0, 0) :
  let s1 = iterate(strip_crlf_step, e_pos - body_start, w(s, 4123, 0), body_start, 512) in
  let s2 = b64_decode_strict(s1, 512, r(s1, 4123), dst) in
  r(s2, 4096) == 1 ? w(s2, 4098, lbl1) : s2;

fn pem_stage3(s:ints, src:int, len:int, body_start:int, e_pos:int, dst:int, lbl1:int) -> ints =
  let e_lf = r(s, 4124) in
  let f_raw_end = e_lf != 999999 ? e_lf : (src + len) in
  let f_end = (f_raw_end > e_pos && r(s, f_raw_end - 1) == 13) ? (f_raw_end - 1) : f_raw_end in
  let lbl2 = classify_pem_hdr(s, e_pos + 9, f_end - (e_pos + 9)) in
  lbl2 == 0 ? set_res(s, 0, 4, 0, 0) :
  lbl1 != lbl2 ? set_res(s, 0, 3, lbl1, 0) :
  let trail_start = e_lf != 999999 ? (e_lf + 1) : (src + len) in
  let trail_len = (src + len) - trail_start in
  pem_stage4(iterate(check_trailing_step, trail_len, w(s, 4126, 0), trail_start), body_start, e_pos, dst, lbl1);

fn pem_stage2(s:ints, src:int, len:int, body_start:int, dst:int, lbl1:int) -> ints =
  let e_pos = r(s, 4125) in
  e_pos == 999999 ? set_res(s, 0, 2, 0, 0) :
  pem_stage3(iterate(find_lf_step, (src + len) - e_pos, w(s, 4124, 999999), e_pos), src, len, body_start, e_pos, dst, lbl1);

fn pem_stage1(s:ints, src:int, len:int, dst:int) -> ints =
  let h_lf = r(s, 4124) in
  h_lf == 999999 ? set_res(s, 0, 2, 0, 0) :
  let h_end = (h_lf > src && r(s, h_lf - 1) == 13) ? (h_lf - 1) : h_lf in
  let lbl1 = classify_pem_hdr(s, src + 11, h_end - (src + 11)) in
  lbl1 == 0 ? set_res(s, 0, 4, 0, 0) :
  let body_start = h_lf + 1 in
  let rem = (src + len) - body_start in
  rem < 20 ? set_res(s, 0, 2, 0, 0) :
  pem_stage2(iterate(find_end_step, rem, w(s, 4125, 999999), body_start, src + len), src, len, body_start, dst, lbl1);

fn pem_decode(s:ints, src:int, len:int, dst:int) -> ints =
  len < 40 ? set_res(s, 0, 2, 0, 0) :
  is_begin_pfx(s, src) == 0 ? set_res(s, 0, 1, 0, 0) :
  pem_stage1(iterate(find_lf_step, len, w(s, 4124, 999999), src), src, len, dst);

// ---------------------------------------------------------------------------
// Strict Minimal-Length DER ASN.1 TLV Parser
// ---------------------------------------------------------------------------
fn der_set_ok(s:ints, tag:int, v_off:int, v_len:int) -> ints =
  set_res(w(w(w(w(s, 4130, tag), 4131, v_off), 4132, v_len), 4133, v_off + v_len), 1, 0, tag, v_len);

fn der_read_tlv(s:ints, off:int, end_off:int) -> ints =
  off + 2 > end_off ? set_res(s, 0, 9, 0, 0) :
  let tag = r(s, off) & 255 in
  let l0 = r(s, off + 1) & 255 in
  l0 < 128 ? (
    (off + 2 + l0 > end_off) ? set_res(s, 0, 9, tag, 0) : der_set_ok(s, tag, off + 2, l0)
  ) :
  l0 == 128 ? set_res(s, 0, 10, tag, 0) :
  l0 == 129 ? (
    off + 3 > end_off ? set_res(s, 0, 9, tag, 0) :
    let l1 = r(s, off + 2) & 255 in
    l1 < 128 ? set_res(s, 0, 11, tag, 0) :
    (off + 3 + l1 > end_off) ? set_res(s, 0, 9, tag, 0) : der_set_ok(s, tag, off + 3, l1)
  ) :
  l0 == 130 ? (
    off + 4 > end_off ? set_res(s, 0, 9, tag, 0) :
    let hi = r(s, off + 2) & 255 in
    let lo = r(s, off + 3) & 255 in
    hi == 0 ? set_res(s, 0, 11, tag, 0) :
    let lv = (hi << 8) | lo in
    (off + 4 + lv > end_off) ? set_res(s, 0, 9, tag, 0) : der_set_ok(s, tag, off + 4, lv)
  ) : set_res(s, 0, 12, tag, 0);

// ---------------------------------------------------------------------------
// OID Matching & Weak Zero-Key Guard
// ---------------------------------------------------------------------------
fn is_oid_ed25519(s:ints, off:int, n:int) -> int =
  (n == 3 && r(s, off) == 43 && r(s, off + 1) == 101 && r(s, off + 2) == 112) ? 1 : 0;

fn is_oid_x25519(s:ints, off:int, n:int) -> int =
  (n == 3 && r(s, off) == 43 && r(s, off + 1) == 101 && r(s, off + 2) == 110) ? 1 : 0;

fn is_oid_ec_pubkey(s:ints, off:int, n:int) -> int =
  (n == 7 && r(s, off) == 42 && r(s, off + 1) == 134 && r(s, off + 2) == 72 &&
   r(s, off + 3) == 206 && r(s, off + 4) == 61 && r(s, off + 5) == 2 && r(s, off + 6) == 1) ? 1 : 0;

fn is_oid_p256(s:ints, off:int, n:int) -> int =
  (n == 8 && r(s, off) == 42 && r(s, off + 1) == 134 && r(s, off + 2) == 72 &&
   r(s, off + 3) == 206 && r(s, off + 4) == 61 && r(s, off + 5) == 3 &&
   r(s, off + 6) == 1 && r(s, off + 7) == 7) ? 1 : 0;

fn nonzero_acc_step(s:ints, i:int, off:int, dst:int) -> ints =
  (r(s, off + i) & 255) != 0 ? w(s, dst, 1) : s;

fn is_all_zero(s:ints, off:int, n:int) -> ints =
  iterate(nonzero_acc_step, n, w(s, 4127, 0), off, 4127);

fn parse_p256_curve(s:ints, alg_end:int) -> ints =
  r(s, 4096) == 0 ? set_res(s, 0, 15, 0, 0) :
  r(s, 4130) != 6 ? set_res(s, 0, 15, 0, 0) :
  is_oid_p256(s, r(s, 4131), r(s, 4132)) == 0 ? set_res(s, 0, 15, 0, 0) :
  r(s, 4133) != alg_end ? set_res(s, 0, 16, 3, 0) :
  set_res(s, 1, 0, 3, 0);

fn parse_alg_step2(s:ints, alg_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 6 ? set_res(s, 0, 13, 0, 0) :
  let oid_off = r(s, 4131) in
  let oid_len = r(s, 4132) in
  let oid_next = r(s, 4133) in
  is_oid_ed25519(s, oid_off, oid_len) == 1 ? (
    oid_next != alg_end ? set_res(s, 0, 16, 1, 0) : set_res(s, 1, 0, 1, 0)
  ) :
  is_oid_x25519(s, oid_off, oid_len) == 1 ? (
    oid_next != alg_end ? set_res(s, 0, 16, 2, 0) : set_res(s, 1, 0, 2, 0)
  ) :
  is_oid_ec_pubkey(s, oid_off, oid_len) == 1 ? parse_p256_curve(der_read_tlv(s, oid_next, alg_end), alg_end) :
  set_res(s, 0, 15, 0, 0);

fn parse_alg_id(s:ints, alg_off:int, alg_end:int) -> ints =
  parse_alg_step2(der_read_tlv(s, alg_off, alg_end), alg_end);

// ---------------------------------------------------------------------------
// SPKI Validator (linear stage chain)
// ---------------------------------------------------------------------------
fn spki_check_zero(s:ints, k_off:int, k_len:int, alg:int) -> ints =
  r(s, 4127) == 0 ? set_res(s, 0, 20, alg, k_len) :
  set_res(copy_bytes(s, k_off, 1536, k_len), 1, 0, alg, k_len);

fn spki_s4(s:ints, seq_end:int, alg:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 3 ? set_res(s, 0, 13, alg, 0) :
  r(s, 4133) != seq_end ? set_res(s, 0, 14, alg, 0) :
  let bs_off = r(s, 4131) in
  let bs_len = r(s, 4132) in
  bs_len < 2 ? set_res(s, 0, 18, alg, 0) :
  (r(s, bs_off) & 255) != 0 ? set_res(s, 0, 17, alg, 0) :
  let k_off = bs_off + 1 in
  let k_len = bs_len - 1 in
  (alg == 1 || alg == 2) ? (
    k_len != 32 ? set_res(s, 0, 18, alg, k_len) : spki_check_zero(is_all_zero(s, k_off, 32), k_off, 32, alg)
  ) : (
    k_len != 65 ? set_res(s, 0, 18, alg, k_len) :
    (r(s, k_off) & 255) != 4 ? set_res(s, 0, 21, alg, k_len) :
    spki_check_zero(is_all_zero(s, k_off + 1, 64), k_off, 65, alg)
  );

fn spki_s3(s:ints, after_alg:int, seq_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  let alg = r(s, 4098) in
  spki_s4(der_read_tlv(s, after_alg, seq_end), seq_end, alg);

fn spki_s2(s:ints, seq_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 48 ? set_res(s, 0, 13, 0, 0) :
  let alg_voff = r(s, 4131) in
  let alg_vend = alg_voff + r(s, 4132) in
  let after_alg = r(s, 4133) in
  spki_s3(parse_alg_id(s, alg_voff, alg_vend), after_alg, seq_end);

fn spki_s1(s:ints, end_off:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 48 ? set_res(s, 0, 13, 0, 0) :
  r(s, 4133) != end_off ? set_res(s, 0, 14, 0, 0) :
  let seq_off = r(s, 4131) in
  let seq_end = seq_off + r(s, 4132) in
  spki_s2(der_read_tlv(s, seq_off, seq_end), seq_end);

fn validate_spki(s:ints, off:int, len:int) -> ints =
  spki_s1(der_read_tlv(s, off, off + len), off + len);

// ---------------------------------------------------------------------------
// PKCS#8 Validator (linear stage chain)
// ---------------------------------------------------------------------------
fn pkcs8_s6(s:ints, inner_end:int, alg:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 4 ? set_res(s, 0, 13, alg, 0) :
  r(s, 4133) != inner_end ? set_res(s, 0, 14, alg, 0) :
  let k_off = r(s, 4131) in
  let k_len = r(s, 4132) in
  k_len != 32 ? set_res(s, 0, 18, alg, k_len) :
  spki_check_zero(is_all_zero(s, k_off, 32), k_off, 32, alg);

fn pkcs8_s5(s:ints, seq_end:int, alg:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 4 ? set_res(s, 0, 13, alg, 0) :
  r(s, 4133) != seq_end ? set_res(s, 0, 14, alg, 0) :
  let inner_off = r(s, 4131) in
  let inner_end = inner_off + r(s, 4132) in
  pkcs8_s6(der_read_tlv(s, inner_off, inner_end), inner_end, alg);

fn pkcs8_s4(s:ints, after_alg:int, seq_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  let alg = r(s, 4098) in
  (alg != 1 && alg != 2) ? set_res(s, 0, 15, alg, 0) :
  pkcs8_s5(der_read_tlv(s, after_alg, seq_end), seq_end, alg);

fn pkcs8_s3(s:ints, seq_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 48 ? set_res(s, 0, 13, 0, 0) :
  let alg_voff = r(s, 4131) in
  let alg_vend = alg_voff + r(s, 4132) in
  let after_alg = r(s, 4133) in
  pkcs8_s4(parse_alg_id(s, alg_voff, alg_vend), after_alg, seq_end);

fn pkcs8_s2(s:ints, seq_end:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 2 ? set_res(s, 0, 13, 0, 0) :
  (r(s, 4132) != 1 || r(s, r(s, 4131)) != 0) ? set_res(s, 0, 19, 0, 0) :
  pkcs8_s3(der_read_tlv(s, r(s, 4133), seq_end), seq_end);

fn pkcs8_s1(s:ints, end_off:int) -> ints =
  r(s, 4096) == 0 ? s :
  r(s, 4130) != 48 ? set_res(s, 0, 13, 0, 0) :
  r(s, 4133) != end_off ? set_res(s, 0, 14, 0, 0) :
  let seq_off = r(s, 4131) in
  let seq_end = seq_off + r(s, 4132) in
  pkcs8_s2(der_read_tlv(s, seq_off, seq_end), seq_end);

fn validate_pkcs8(s:ints, off:int, len:int) -> ints =
  pkcs8_s1(der_read_tlv(s, off, off + len), off + len);

// ---------------------------------------------------------------------------
// Fixture Builders
// ---------------------------------------------------------------------------
fn fill_pattern_step(s:ints, i:int, off:int, seed:int) -> ints =
  w(s, off + i, (seed + i * 7 + 1) & 255);

fn build_spki_25519(s:ints, off:int, oid_last:int, seed:int) -> ints =
  iterate(fill_pattern_step, 32, put4(put8(s, off, 48, 42, 48, 5, 6, 3, 43, 101), off + 8, oid_last, 3, 33, 0), off + 12, seed);

fn build_spki_p256(s:ints, off:int, curve_last:int) -> ints =
  let s1 = put8(s, off, 48, 89, 48, 19, 6, 7, 42, 134) in
  let s2 = put8(s1, off + 8, 72, 206, 61, 2, 1, 6, 8, 42) in
  let s3 = put8(s2, off + 16, 134, 72, 206, 61, 3, 1, curve_last, 3) in
  iterate(fill_pattern_step, 64, w(w(w(s3, off + 24, 66), off + 25, 0), off + 26, 4), off + 27, 17);

fn build_pkcs8_25519(s:ints, off:int, ver:int, oid_last:int, seed:int) -> ints =
  iterate(fill_pattern_step, 32, put8(put8(s, off, 48, 46, 2, 1, ver, 48, 5, 6), off + 8, 3, 43, 101, oid_last, 4, 34, 4, 32), off + 16, seed);

fn wrap_pem_tail(s:ints, dst:int, b_off:int, label:int, crlf:int) -> ints =
  let f_nl = b_off + r(s, 4120) in
  let s1 = crlf == 1 ? w(w(s, f_nl, 13), f_nl + 1, 10) : w(s, f_nl, 10) in
  let f_off = f_nl + (crlf == 1 ? 2 : 1) in
  let s2 = label == 1 ? write_end_pub(s1, f_off) : write_end_priv(s1, f_off) in
  let t_off = f_off + (label == 1 ? 24 : 25) in
  let s3 = crlf == 1 ? w(w(s2, t_off, 13), t_off + 1, 10) : w(s2, t_off, 10) in
  w(s3, 4128, (t_off - dst) + (crlf == 1 ? 2 : 1));

fn wrap_pem(s:ints, der_off:int, der_len:int, dst:int, label:int, crlf:int) -> ints =
  let s1 = label == 1 ? write_begin_pub(s, dst) : write_begin_priv(s, dst) in
  let hlen = label == 1 ? 26 : 27 in
  let s2 = crlf == 1 ? w(w(s1, dst + hlen, 13), dst + hlen + 1, 10) : w(s1, dst + hlen, 10) in
  let b_off = dst + hlen + (crlf == 1 ? 2 : 1) in
  wrap_pem_tail(b64_encode(s2, der_off, der_len, b_off), dst, b_off, label, crlf);

// ---------------------------------------------------------------------------
// Group 1: PEM Armor & Strict Canonical Base64 (Checks 1-12)
// ---------------------------------------------------------------------------
fn pem_decode_len(s:ints, src:int, dst:int) -> ints =
  pem_decode(s, src, r(s, 4128), dst);

fn chk_01_f(s:ints) -> ints =
  rec(s, 1, (r(s, 4096) == 1 && r(s, 4098) == 1 && r(s, 4099) == 44 && r(s, 4140) == 1) ? 1 : 0);
fn chk_01(s:ints) -> ints =
  chk_01_f(bytes_eq_to(pem_decode_len(wrap_pem(build_spki_25519(s, 2048, 112, 11), 2048, 44, 0, 1, 0), 0, 1024), 2048, 1024, 44, 4140));

fn chk_02_f(s:ints) -> ints =
  rec(s, 2, (r(s, 4096) == 1 && r(s, 4098) == 2 && r(s, 4099) == 48 && r(s, 4140) == 1) ? 1 : 0);
fn chk_02(s:ints) -> ints =
  chk_02_f(bytes_eq_to(pem_decode_len(wrap_pem(build_pkcs8_25519(s, 2048, 0, 112, 23), 2048, 48, 0, 2, 1), 0, 1024), 2048, 1024, 48, 4140));

fn chk_03(s:ints) -> ints =
  let a = w(write_end_priv(w(put5(write_begin_pub(s, 0), 26, 10, 65, 65, 65, 65), 31, 10), 32), 57, 10) in
  let b = pem_decode(a, 0, 58, 1024) in
  rec(b, 3, (r(b, 4096) == 0 && r(b, 4097) == 3) ? 1 : 0);

fn chk_04(s:ints) -> ints =
  let a = w(w(w(put8(put8(write_dashes5(s, 0), 5, 66, 69, 71, 73, 78, 32, 82, 83), 13, 65, 32, 75, 69, 89, 45, 45, 45), 21, 45), 22, 45), 23, 10) in
  let b = pem_decode(w(write_end_pub(a, 24), 48, 10), 0, 49, 1024) in
  rec(b, 4, (r(b, 4096) == 0 && r(b, 4097) == 4) ? 1 : 0);

fn chk_05_go(s:ints) -> ints =
  let b = pem_decode(w(s, 0, 88), 0, r(s, 4128) + 1, 1024) in
  rec(b, 5, (r(b, 4096) == 0 && r(b, 4097) == 1) ? 1 : 0);
fn chk_05(s:ints) -> ints =
  chk_05_go(wrap_pem(build_spki_25519(s, 2048, 112, 11), 2048, 44, 1, 1, 0));

fn chk_06_go(s:ints) -> ints =
  let plen = r(s, 4128) in
  let b = pem_decode(w(s, plen, 88), 0, plen + 1, 1024) in
  rec(b, 6, (r(b, 4096) == 0 && r(b, 4097) == 1) ? 1 : 0);
fn chk_06(s:ints) -> ints =
  chk_06_go(wrap_pem(build_spki_25519(s, 2048, 112, 11), 2048, 44, 0, 1, 0));

fn chk_07(s:ints) -> ints =
  let b = pem_decode(wrap_pem(build_spki_25519(s, 2048, 112, 11), 2048, 44, 0, 1, 0), 0, 50, 1024) in
  rec(b, 7, (r(b, 4096) == 0 && r(b, 4097) == 2) ? 1 : 0);

fn chk_08(s:ints) -> ints =
  let b1 = b64_decode_strict(put4(s, 512, 89, 81, 61, 61), 512, 4, 1024) in
  let ok1 = (r(b1, 4096) == 1 && r(b1, 4099) == 1 && r(b1, 1024) == 97) ? 1 : 0 in
  let b2 = b64_decode_strict(put4(b1, 512, 89, 87, 73, 61), 512, 4, 1024) in
  let ok2 = (r(b2, 4096) == 1 && r(b2, 4099) == 2 && r(b2, 1024) == 97 && r(b2, 1025) == 98) ? 1 : 0 in
  let b3 = b64_decode_strict(put4(b2, 512, 89, 87, 74, 106), 512, 4, 1024) in
  rec(b3, 8, (ok1 == 1 && ok2 == 1 && r(b3, 4096) == 1 && r(b3, 4099) == 3 && r(b3, 1026) == 99) ? 1 : 0);

fn chk_09(s:ints) -> ints =
  let b = b64_decode_strict(put4(s, 512, 89, 82, 61, 61), 512, 4, 1024) in
  rec(b, 9, (r(b, 4096) == 0 && r(b, 4097) == 8) ? 1 : 0);

fn chk_10(s:ints) -> ints =
  let b = b64_decode_strict(put4(s, 512, 89, 87, 33, 106), 512, 4, 1024) in
  rec(b, 10, (r(b, 4096) == 0 && r(b, 4097) == 5) ? 1 : 0);

fn chk_11(s:ints) -> ints =
  let b = b64_decode_strict(put4(s, 512, 89, 87, 74, 106), 512, 3, 1024) in
  rec(b, 11, (r(b, 4096) == 0 && r(b, 4097) == 6) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  let b = b64_decode_strict(put4(s, 512, 65, 61, 65, 65), 512, 4, 1024) in
  rec(b, 12, (r(b, 4096) == 0 && r(b, 4097) == 7) ? 1 : 0);

// ---------------------------------------------------------------------------
// Group 2: DER ASN.1 Structural Parsing (Checks 13-22)
// ---------------------------------------------------------------------------
fn chk_13(s:ints) -> ints =
  let b = der_read_tlv(put5(s, 1024, 4, 3, 1, 2, 3), 1024, 1029) in
  rec(b, 13, (r(b, 4096) == 1 && r(b, 4130) == 4 && r(b, 4132) == 3 && r(b, 4133) == 1029) ? 1 : 0);

fn chk_14(s:ints) -> ints =
  let b = der_read_tlv(w(w(w(s, 1024, 4), 1025, 129), 1026, 128), 1024, 1027 + 128) in
  rec(b, 14, (r(b, 4096) == 1 && r(b, 4132) == 128) ? 1 : 0);

fn chk_15(s:ints) -> ints =
  let b = der_read_tlv(put4(s, 1024, 4, 130, 1, 0), 1024, 1028 + 256) in
  rec(b, 15, (r(b, 4096) == 1 && r(b, 4132) == 256) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  let b = der_read_tlv(put4(s, 1024, 48, 128, 0, 0), 1024, 1028) in
  rec(b, 16, (r(b, 4096) == 0 && r(b, 4097) == 10) ? 1 : 0);

fn chk_17(s:ints) -> ints =
  let b = der_read_tlv(put4(s, 1024, 4, 129, 127, 0), 1024, 1200) in
  rec(b, 17, (r(b, 4096) == 0 && r(b, 4097) == 11) ? 1 : 0);

fn chk_18(s:ints) -> ints =
  let b = der_read_tlv(put4(s, 1024, 4, 130, 0, 255), 1024, 1400) in
  rec(b, 18, (r(b, 4096) == 0 && r(b, 4097) == 11) ? 1 : 0);

fn chk_19(s:ints) -> ints =
  let b = der_read_tlv(put4(s, 1024, 4, 133, 1, 2), 1024, 1400) in
  rec(b, 19, (r(b, 4096) == 0 && r(b, 4097) == 12) ? 1 : 0);

fn chk_20(s:ints) -> ints =
  let b = der_read_tlv(put5(s, 1024, 4, 10, 1, 2, 3), 1024, 1029) in
  rec(b, 20, (r(b, 4096) == 0 && r(b, 4097) == 9) ? 1 : 0);

fn chk_21(s:ints) -> ints =
  let b = validate_spki(w(build_spki_25519(s, 1024, 112, 11), 1068, 0), 1024, 45) in
  rec(b, 21, (r(b, 4096) == 0 && r(b, 4097) == 14) ? 1 : 0);

fn chk_22(s:ints) -> ints =
  let b = validate_spki(w(build_spki_25519(s, 1024, 112, 11), 1024, 4), 1024, 44) in
  rec(b, 22, (r(b, 4096) == 0 && r(b, 4097) == 13) ? 1 : 0);

// ---------------------------------------------------------------------------
// Group 3: SPKI / PKCS#8 OID, Key Lengths, Weak-Key Guards & E2E (Checks 23-36)
// ---------------------------------------------------------------------------
fn chk_23(s:ints) -> ints =
  let b = validate_spki(build_spki_25519(s, 1024, 112, 11), 1024, 44) in
  rec(b, 23, (r(b, 4096) == 1 && r(b, 4098) == 1 && r(b, 4099) == 32) ? 1 : 0);

fn chk_24(s:ints) -> ints =
  let b = validate_spki(build_spki_25519(s, 1024, 110, 13), 1024, 44) in
  rec(b, 24, (r(b, 4096) == 1 && r(b, 4098) == 2 && r(b, 4099) == 32) ? 1 : 0);

fn chk_25(s:ints) -> ints =
  let b = validate_spki(build_spki_p256(s, 1024, 7), 1024, 91) in
  rec(b, 25, (r(b, 4096) == 1 && r(b, 4098) == 3 && r(b, 4099) == 65) ? 1 : 0);

fn chk_26(s:ints) -> ints =
  let b = validate_pkcs8(build_pkcs8_25519(s, 1024, 0, 112, 31), 1024, 48) in
  rec(b, 26, (r(b, 4096) == 1 && r(b, 4098) == 1 && r(b, 4099) == 32) ? 1 : 0);

fn chk_27(s:ints) -> ints =
  let b = validate_pkcs8(build_pkcs8_25519(s, 1024, 0, 110, 37), 1024, 48) in
  rec(b, 27, (r(b, 4096) == 1 && r(b, 4098) == 2 && r(b, 4099) == 32) ? 1 : 0);

fn chk_28(s:ints) -> ints =
  let b = validate_spki(build_spki_25519(s, 1024, 113, 11), 1024, 44) in
  rec(b, 28, (r(b, 4096) == 0 && r(b, 4097) == 15) ? 1 : 0);

fn chk_29(s:ints) -> ints =
  let b = validate_spki(build_spki_p256(s, 1024, 8), 1024, 91) in
  rec(b, 29, (r(b, 4096) == 0 && r(b, 4097) == 15) ? 1 : 0);

fn chk_30(s:ints) -> ints =
  let a = iterate(fill_pattern_step, 30, put8(put8(s, 1024, 48, 44, 48, 7, 6, 3, 43, 101), 1032, 112, 5, 0, 3, 33, 0, 1, 2), 1040, 9) in
  let b = validate_spki(a, 1024, 46) in
  rec(b, 30, (r(b, 4096) == 0 && r(b, 4097) == 16) ? 1 : 0);

fn chk_31(s:ints) -> ints =
  let b = validate_spki(w(build_spki_25519(s, 1024, 112, 11), 1035, 1), 1024, 44) in
  rec(b, 31, (r(b, 4096) == 0 && r(b, 4097) == 17) ? 1 : 0);

fn chk_32(s:ints) -> ints =
  let b = validate_spki(zero_range(build_spki_25519(s, 1024, 112, 11), 1036, 32), 1024, 44) in
  rec(b, 32, (r(b, 4096) == 0 && r(b, 4097) == 20) ? 1 : 0);

fn chk_33(s:ints) -> ints =
  let b = validate_spki(w(build_spki_p256(s, 1024, 7), 1050, 2), 1024, 91) in
  rec(b, 33, (r(b, 4096) == 0 && r(b, 4097) == 21) ? 1 : 0);

fn chk_34(s:ints) -> ints =
  let b = validate_pkcs8(build_pkcs8_25519(s, 1024, 1, 112, 31), 1024, 48) in
  rec(b, 34, (r(b, 4096) == 0 && r(b, 4097) == 19) ? 1 : 0);

fn chk_35_spki(s:ints) -> ints =
  let ok1 = (r(s, 4096) == 1 && r(s, 4098) == 1 && r(s, 4099) == 44) ? 1 : 0 in
  let c = validate_spki(s, 1024, 44) in
  rec(c, 35, (ok1 == 1 && r(c, 4096) == 1 && r(c, 4098) == 1 && r(c, 4099) == 32) ? 1 : 0);
fn chk_35(s:ints) -> ints =
  chk_35_spki(pem_decode_len(wrap_pem(build_spki_25519(s, 2048, 112, 41), 2048, 44, 0, 1, 1), 0, 1024));

fn chk_36_p8(s:ints) -> ints =
  let ok1 = (r(s, 4096) == 1 && r(s, 4098) == 2 && r(s, 4099) == 48) ? 1 : 0 in
  let c = validate_pkcs8(s, 1024, 48) in
  rec(c, 36, (ok1 == 1 && r(c, 4096) == 0 && r(c, 4097) == 20) ? 1 : 0);
fn chk_36(s:ints) -> ints =
  chk_36_p8(pem_decode_len(wrap_pem(zero_range(build_pkcs8_25519(s, 2048, 0, 112, 41), 2064, 32), 2048, 48, 0, 2, 0), 0, 1024));

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_pem_b64(s:ints) -> ints =
  chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))));

fn run_der(s:ints) -> ints =
  chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(s))))))))));

fn run_key_e2e(s:ints) -> ints =
  chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(s))))))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 12, w(s, 6200, 0), 7944, 6200) in
  let s2 = iterate(sum_range_step, 10, w(s1, 6201, 0), 7956, 6201) in
  let s3 = iterate(sum_range_step, 14, w(s2, 6202, 0), 7966, 6202) in
  let g1 = r(s3, 6200) == 12 ? 1 : 0 in
  let g2 = r(s3, 6201) == 10 ? 1 : 0 in
  let g3 = r(s3, 6202) == 14 ? 1 : 0 in
  let passed = r(s3, 7937) in
  let total = r(s3, 7938) in
  let ok = (passed == 36 && total == 36 && g1 == 1 && g2 == 1 && g3 == 1) ? 1 : 0 in
  w(w(w(w(w(s3, 7936, ok), 7940, g1), 7941, g2), 7942, g3), 7943, 1346719051);

fn main(s:ints) -> ints =
  finish(run_key_e2e(run_der(run_pem_b64(zero_range(s, 7936, 48)))));
