// Standalone Pure-GS Zero-Libc RFC 7517 JWK/JWKS, RFC 7638 Thumbprint & RFC 9052 COSE_Key Verifier
// Subsystem: selfhost-pure-gs/integrations/jwk-cose-key-pure-gs/jwk_cose_key_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Reuses std/sha256.gs read-only (zero edits to std/).
// Strict single-use linear s:ints passing and flat iterate(...) loops (zero recursion, zero nested iterate)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Error codes:
//   0  = OK
//   1  = ERR_BAD_KTY
//   2  = ERR_BAD_CRV
//   3  = ERR_KTY_CRV_MISMATCH
//   4  = ERR_BAD_ALG
//   5  = ERR_ALG_MISMATCH
//   6  = ERR_BAD_USE
//   7  = ERR_BAD_KEY_OPS
//   8  = ERR_PRIVATE_KEY_LEAK
//   9  = ERR_BAD_COORD_LEN
//   10 = ERR_WEAK_ZERO_KEY
//   11 = ERR_BAD_BASE64URL
//   12 = ERR_DUPLICATE_KID
//   13 = ERR_COSE_DUP_LABEL
//   14 = ERR_COSE_BAD_LABEL
//   15 = ERR_COSE_BAD_TYPE
//   16 = ERR_COSE_MISSING_REQ
//   17 = ERR_SHA256_FAIL
//   18 = ERR_THUMBPRINT_MISMATCH

import std/sha256

// ---------------------------------------------------------------------------
// Basic linear ints helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  let v = r(s, src + i) in w(s, dst + i, v);
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints =
  iterate(copy_step, n, s, src, dst);

fn set_res(s:ints, ok:int, err:int, aux:int) -> ints =
  w(w(w(s, 4096, ok), 4097, err), 4098, aux);

fn set_err(s:ints, err:int) -> ints =
  r(s, 1700) != 0 ? s : w(s, 1700, err);

fn rec(s:ints, idx:int, ok:int) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let prev_fail = r(s, 7939) in
  let s1 = w(s, 7944 + (idx - 1), ok) in
  let s2 = w(s1, 7937, passed + ok) in
  let s3 = w(s2, 7938, total + 1) in
  w(s3, 7939, (ok == 0 && prev_fail == 0) ? idx : prev_fail);

fn eq_step(s:ints, i:int, a_off:int, b_off:int) -> ints =
  let a = r(s, a_off + i) in
  let b = r(s, b_off + i) in
  a == b ? s : w(s, 1723, 0);

fn bytes_eq_flag(s:ints, a_off:int, b_off:int, n:int) -> ints =
  iterate(eq_step, n, w(s, 1723, 1), a_off, b_off);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// ---------------------------------------------------------------------------
// Base64url (RFC 4648 §5, no padding) validation & 32-byte digest encoder
// ---------------------------------------------------------------------------
fn is_b64url_char(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) ||
   (c >= 48 && c <= 57) || c == 45 || c == 95) ? 1 : 0;

fn b64url_val_step(s:ints, i:int, off:int) -> ints =
  let c = r(s, off + i) in
  is_b64url_char(c) == 1 ? s : w(s, 1722, 0);

fn validate_b64url(s:ints, off:int, len:int) -> ints =
  iterate(b64url_val_step, len, w(s, 1722, 1), off);

fn b64url_ch(v:int) -> int =
  let u = v & 63 in
  u < 26 ? (65 + u) :
  u < 52 ? (97 + (u - 26)) :
  u < 62 ? (48 + (u - 52)) :
  u == 62 ? 45 : 95;

// Encode 10 full 3-byte triplets (30 bytes -> 40 chars)
fn b64url_trip_step(s:ints, i:int, src:int, dst:int) -> ints =
  let b0 = r(s, src + i * 3) & 255 in
  let b1 = r(s, src + i * 3 + 1) & 255 in
  let b2 = r(s, src + i * 3 + 2) & 255 in
  let n = (b0 << 16) | (b1 << 8) | b2 in
  let c0 = b64url_ch(n >> 18) in
  let c1 = b64url_ch(n >> 12) in
  let c2 = b64url_ch(n >> 6) in
  let c3 = b64url_ch(n) in
  put4(s, dst + i * 4, c0, c1, c2, c3);

// Encode 32-byte digest at src into 43-char base64url (no padding) at dst
fn b64url_encode_32(s:ints, src:int, dst:int) -> ints =
  let s1 = iterate(b64url_trip_step, 10, s, src, dst) in
  let b0 = r(s1, src + 30) & 255 in
  let b1 = r(s1, src + 31) & 255 in
  let n = (b0 << 8) | b1 in
  let c0 = b64url_ch(n >> 10) in
  let c1 = b64url_ch(n >> 4) in
  let c2 = b64url_ch((n & 15) << 2) in
  w(w(w(s1, dst + 40, c0), dst + 41, c1), dst + 42, c2);

// Real std/sha256.gs wrapper: hashes s[msg_off .. msg_off+msg_len) -> 32-byte digest at out_off
fn sha256_slice(s:ints, msg_off:int, msg_len:int, out_off:int) -> ints =
  let s1 = copy_bytes(s, msg_off, 256, msg_len) in
  let s2 = std_sha256_digest_bytes_run(s1, 256, msg_len) in
  r(s2, 192) == 1 ? set_res(copy_bytes(s2, 96, out_off, 32), 1, 0, 32) : set_res(s2, 0, 17, r(s2, 193));

// ---------------------------------------------------------------------------
// RFC 7517 JWK & JWKS Validator
//   kty: 1=OKP, 2=EC
//   crv: 1=P-256, 4=X25519, 6=Ed25519
//   use: 0=absent, 1=sig, 2=enc
//   alg: 0=absent, 1=EdDSA, 2=ES256, 3=ECDH-ES
//   ops_mask bits: 1=sign, 2=verify, 4=encrypt, 8=decrypt, 16=deriveKey, 32=deriveBits
// ---------------------------------------------------------------------------
fn verify_jwk(s:ints, kty:int, crv:int, use_v:int, alg:int, ops:int, x_off:int, x_len:int, x_nz:int, y_len:int, y_nz:int, has_d:int) -> ints =
  has_d != 0 ? set_res(s, 0, 8, has_d) :
  (kty != 1 && kty != 2) ? set_res(s, 0, 1, kty) :
  (crv != 1 && crv != 4 && crv != 6) ? set_res(s, 0, 2, crv) :
  (kty == 1 && crv != 4 && crv != 6) ? set_res(s, 0, 3, crv) :
  (kty == 2 && crv != 1) ? set_res(s, 0, 3, crv) :
  (alg != 0 && alg != 1 && alg != 2 && alg != 3) ? set_res(s, 0, 4, alg) :
  (alg == 1 && crv != 6) ? set_res(s, 0, 5, alg) :
  (alg == 2 && crv != 1) ? set_res(s, 0, 5, alg) :
  (alg == 3 && crv != 4 && crv != 1) ? set_res(s, 0, 5, alg) :
  (use_v != 0 && use_v != 1 && use_v != 2) ? set_res(s, 0, 6, use_v) :
  (use_v == 1 && crv == 4) ? set_res(s, 0, 6, use_v) :
  (use_v == 2 && crv == 6) ? set_res(s, 0, 6, use_v) :
  (use_v == 1 && (ops & 60) != 0) ? set_res(s, 0, 7, ops) :
  (use_v == 2 && (ops & 3) != 0) ? set_res(s, 0, 7, ops) :
  (ops < 0 || (ops & 63) != ops) ? set_res(s, 0, 7, ops) :
  (x_len != 32) ? set_res(s, 0, 9, x_len) :
  (kty == 1 && y_len != 0) ? set_res(s, 0, 9, y_len) :
  (kty == 2 && y_len != 32) ? set_res(s, 0, 9, y_len) :
  (x_nz == 0) ? set_res(s, 0, 10, 0) :
  (kty == 2 && y_nz == 0) ? set_res(s, 0, 10, 1) :
  let s1 = validate_b64url(s, x_off, 43) in
  r(s1, 1722) == 0 ? set_res(s1, 0, 11, x_off) :
  set_res(s1, 1, 0, crv);

// JWKS kid uniqueness check (up to 4 keys stored at s[1600 + i*24], len at slot+0, bytes at slot+1..)
fn jwks_reset(s:ints) -> ints =
  w(zero_range(s, 1600, 96), 1720, 0);

fn jwks_cmp_kid_step(s:ints, j:int, kid_off:int, kid_len:int) -> ints =
  r(s, 1700) != 0 ? s :
  let slot = 1600 + j * 24 in
  let slen = r(s, slot) in
  slen != kid_len ? s :
  let s1 = bytes_eq_flag(s, slot + 1, kid_off, kid_len) in
  r(s1, 1723) == 1 ? w(s1, 1700, 12) : s1;

fn jwks_add_kid(s:ints, kid_off:int, kid_len:int) -> ints =
  let cnt = r(s, 1720) in
  let s0 = w(s, 1700, 0) in
  // Check against existing kids (max 4, flat unrolled or non-nested iterate)
  let s1 = (cnt > 0 && r(s0, 1600) == kid_len && r(bytes_eq_flag(s0, 1601, kid_off, kid_len), 1723) == 1) ? w(s0, 1700, 12) : s0 in
  let s2 = (cnt > 1 && r(s1, 1700) == 0 && r(s1, 1624) == kid_len && r(bytes_eq_flag(s1, 1625, kid_off, kid_len), 1723) == 1) ? w(s1, 1700, 12) : s1 in
  let s3 = (cnt > 2 && r(s2, 1700) == 0 && r(s2, 1648) == kid_len && r(bytes_eq_flag(s2, 1649, kid_off, kid_len), 1723) == 1) ? w(s2, 1700, 12) : s2 in
  r(s3, 1700) != 0 ? set_res(s3, 0, 12, cnt) :
  let slot = 1600 + cnt * 24 in
  let s4 = copy_bytes(w(s3, slot, kid_len), kid_off, slot + 1, kid_len) in
  set_res(w(s4, 1720, cnt + 1), 1, 0, cnt + 1);

// ---------------------------------------------------------------------------
// Canonical RFC 7638 JWK Thumbprint JSON Builders & SHA-256 + base64url
//   OKP: {"crv":"<crv>","kty":"OKP","x":"<43B>"}
//   EC:  {"crv":"P-256","kty":"EC","x":"<43B>","y":"<43B>"}
// ---------------------------------------------------------------------------
// Write `{"crv":"` (8 B) at o
fn write_pfx_crv(s:ints, o:int) -> ints =
  put8(s, o, 123, 34, 99, 114, 118, 34, 58, 34);

// Write `","kty":"OKP","x":"` (19 B) at o
fn write_mid_okp(s:ints, o:int) -> ints =
  let s1 = put8(s, o, 34, 44, 34, 107, 116, 121, 34, 58) in
  let s2 = put8(s1, o + 8, 34, 79, 75, 80, 34, 44, 34, 120) in
  w(w(w(s2, o + 16, 34), o + 17, 58), o + 18, 34);

// Write `","kty":"EC","x":"` (18 B) at o
fn write_mid_ec(s:ints, o:int) -> ints =
  let s1 = put8(s, o, 34, 44, 34, 107, 116, 121, 34, 58) in
  let s2 = put8(s1, o + 8, 34, 69, 67, 34, 44, 34, 120, 34) in
  w(w(s2, o + 16, 58), o + 17, 34);

// Write `","y":"` (7 B) at o
fn write_mid_y(s:ints, o:int) -> ints =
  w(w(w(put4(s, o, 34, 44, 34, 121), o + 4, 34), o + 5, 58), o + 6, 34);

// Write `"}` (2 B) at o
fn write_sfx(s:ints, o:int) -> ints =
  w(w(s, o, 34), o + 1, 125);

// Write "Ed25519" (7 B) at o
fn put_ed25519(s:ints, o:int) -> ints =
  w(w(w(put4(s, o, 69, 100, 50, 53), o + 4, 53), o + 5, 49), o + 6, 57);

// Write "X25519" (6 B) at o
fn put_x25519(s:ints, o:int) -> ints =
  w(w(put4(s, o, 88, 50, 53, 53), o + 4, 49), o + 5, 57);

// Write "P-256" (5 B) at o
fn put_p256(s:ints, o:int) -> ints =
  w(put4(s, o, 80, 45, 50, 53), o + 4, 54);

// Builds canonical JSON at s[1200..], saves length in s[1721], hashes via std/sha256,
// stores raw 32B digest at s[1100..1131], encodes 43B base64url no-pad at s[1024..1066].
fn compute_thumbprint(s:ints, kty:int, crv:int, x_off:int, y_off:int) -> ints =
  (kty != 1 && kty != 2) ? set_res(s, 0, 1, kty) :
  (kty == 1 && crv == 6) ?
    (let s1 = write_pfx_crv(s, 1200) in
     let s2 = put_ed25519(s1, 1208) in
     let s3 = write_mid_okp(s2, 1215) in
     let s4 = copy_bytes(s3, x_off, 1234, 43) in
     let s5 = write_sfx(s4, 1277) in
     let s6 = w(s5, 1721, 79) in
     let s7 = sha256_slice(s6, 1200, 79, 1100) in
     r(s7, 4096) == 0 ? s7 : set_res(b64url_encode_32(s7, 1100, 1024), 1, 0, 79)) :
  (kty == 1 && crv == 4) ?
    (let s1 = write_pfx_crv(s, 1200) in
     let s2 = put_x25519(s1, 1208) in
     let s3 = write_mid_okp(s2, 1214) in
     let s4 = copy_bytes(s3, x_off, 1233, 43) in
     let s5 = write_sfx(s4, 1276) in
     let s6 = w(s5, 1721, 78) in
     let s7 = sha256_slice(s6, 1200, 78, 1100) in
     r(s7, 4096) == 0 ? s7 : set_res(b64url_encode_32(s7, 1100, 1024), 1, 0, 78)) :
  (kty == 2 && crv == 1) ?
    (let s1 = write_pfx_crv(s, 1200) in
     let s2 = put_p256(s1, 1208) in
     let s3 = write_mid_ec(s2, 1213) in
     let s4 = copy_bytes(s3, x_off, 1231, 43) in
     let s5 = write_mid_y(s4, 1274) in
     let s6 = copy_bytes(s5, y_off, 1281, 43) in
     let s7 = write_sfx(s6, 1324) in
     let s8 = w(s7, 1721, 126) in
     let s9 = sha256_slice(s8, 1200, 126, 1100) in
     r(s9, 4096) == 0 ? s9 : set_res(b64url_encode_32(s9, 1100, 1024), 1, 0, 126)) :
  set_res(s, 0, 3, crv);

fn verify_thumbprint_eq(s:ints, exp_off:int) -> ints =
  let s1 = bytes_eq_flag(s, 1024, exp_off, 43) in
  r(s1, 1723) == 1 ? set_res(s1, 1, 0, 43) : set_res(s1, 0, 18, 43);

// ---------------------------------------------------------------------------
// RFC 9052 COSE_Key Map Validator
//   Entries stored in s[1800 + i*4]: [label, vtype, val_or_len, nonzero]
//   vtype: 1=int, 2=bstr, 3=array
//   Labels: 1(kty int), 2(kid bstr), 3(alg int), 4(key_ops array),
//          -1(crv int), -2(x bstr), -3(y bstr), -4(d bstr)
// ---------------------------------------------------------------------------
fn cose_reset(s:ints) -> ints =
  zero_range(s, 1700, 12);

fn cose_entry_set(s:ints, i:int, lbl:int, vt:int, val:int, nz:int) -> ints =
  let o = 1800 + i * 4 in
  w(w(w(w(s, o, lbl), o + 1, vt), o + 2, val), o + 3, nz);

fn cose_apply_label(s:ints, lbl:int, vt:int, val:int, nz:int) -> ints =
  let mask = r(s, 1701) in
  lbl == 1 ?
    ((mask & 1) != 0 ? set_err(s, 13) :
     vt != 1 ? set_err(s, 15) :
     w(w(s, 1701, mask | 1), 1702, val)) :
  lbl == 2 ?
    ((mask & 2) != 0 ? set_err(s, 13) :
     vt != 2 ? set_err(s, 15) :
     w(s, 1701, mask | 2)) :
  lbl == 3 ?
    ((mask & 4) != 0 ? set_err(s, 13) :
     vt != 1 ? set_err(s, 15) :
     w(w(s, 1701, mask | 4), 1703, val)) :
  lbl == 4 ?
    ((mask & 8) != 0 ? set_err(s, 13) :
     vt != 3 ? set_err(s, 15) :
     w(w(s, 1701, mask | 8), 1704, val)) :
  lbl == -1 ?
    ((mask & 16) != 0 ? set_err(s, 13) :
     vt != 1 ? set_err(s, 15) :
     w(w(s, 1701, mask | 16), 1705, val)) :
  lbl == -2 ?
    ((mask & 32) != 0 ? set_err(s, 13) :
     vt != 2 ? set_err(s, 15) :
     w(w(w(s, 1701, mask | 32), 1706, val), 1708, nz)) :
  lbl == -3 ?
    ((mask & 64) != 0 ? set_err(s, 13) :
     vt != 2 ? set_err(s, 15) :
     w(w(w(s, 1701, mask | 64), 1707, val), 1709, nz)) :
  lbl == -4 ?
    ((mask & 128) != 0 ? set_err(s, 13) :
     vt != 2 ? set_err(s, 15) :
     w(w(s, 1701, mask | 128), 1710, 1)) :
  set_err(s, 14);

fn cose_step(s:ints, i:int) -> ints =
  r(s, 1700) != 0 ? s :
  let o = 1800 + i * 4 in
  let lbl = r(s, o) in
  let vt = r(s, o + 1) in
  let val = r(s, o + 2) in
  let nz = r(s, o + 3) in
  cose_apply_label(s, lbl, vt, val, nz);

fn verify_cose_key(s:ints, count:int) -> ints =
  let s1 = iterate(cose_step, count, cose_reset(s)) in
  r(s1, 1700) != 0 ? set_res(s1, 0, r(s1, 1700), 0) :
  let mask = r(s1, 1701) in
  let kty = r(s1, 1702) in
  let alg = r(s1, 1703) in
  let crv = r(s1, 1705) in
  let x_len = r(s1, 1706) in
  let y_len = r(s1, 1707) in
  let x_nz = r(s1, 1708) in
  let y_nz = r(s1, 1709) in
  let has_d = r(s1, 1710) in
  has_d != 0 ? set_res(s1, 0, 8, 1) :
  ((mask & 1) == 0 || (mask & 16) == 0 || (mask & 32) == 0) ? set_res(s1, 0, 16, mask) :
  (kty != 1 && kty != 2) ? set_res(s1, 0, 1, kty) :
  (crv != 1 && crv != 4 && crv != 6) ? set_res(s1, 0, 2, crv) :
  (kty == 1 && crv != 4 && crv != 6) ? set_res(s1, 0, 3, crv) :
  (kty == 2 && crv != 1) ? set_res(s1, 0, 3, crv) :
  ((mask & 4) != 0 && alg != -8 && alg != -7 && alg != -25) ? set_res(s1, 0, 4, alg) :
  ((mask & 4) != 0 && alg == -8 && crv != 6) ? set_res(s1, 0, 5, alg) :
  ((mask & 4) != 0 && alg == -7 && crv != 1) ? set_res(s1, 0, 5, alg) :
  ((mask & 4) != 0 && alg == -25 && crv != 4 && crv != 1) ? set_res(s1, 0, 5, alg) :
  (kty == 1 && (mask & 64) != 0) ? set_res(s1, 0, 9, y_len) :
  (kty == 2 && (mask & 64) == 0) ? set_res(s1, 0, 16, mask) :
  (x_len != 32) ? set_res(s1, 0, 9, x_len) :
  (kty == 2 && y_len != 32) ? set_res(s1, 0, 9, y_len) :
  (x_nz == 0) ? set_res(s1, 0, 10, 0) :
  (kty == 2 && y_nz == 0) ? set_res(s1, 0, 10, 1) :
  set_res(s1, 1, 0, crv);

// ---------------------------------------------------------------------------
// Static Golden Fixtures (RFC 8037 Ed25519, X25519, EC2 P-256)
// ---------------------------------------------------------------------------
// "11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo" (43 B)
fn put_ed_x(s:ints, o:int) -> ints =
  let a = put8(s, o, 49, 49, 113, 89, 65, 89, 75, 120) in
  let b = put8(a, o + 8, 67, 114, 102, 86, 83, 95, 55, 84) in
  let c = put8(b, o + 16, 121, 87, 81, 72, 79, 103, 55, 104) in
  let d = put8(c, o + 24, 99, 118, 80, 97, 112, 105, 77, 108) in
  let e = put8(d, o + 32, 114, 119, 73, 97, 97, 80, 99, 72) in
  w(w(w(e, o + 40, 85), o + 41, 82), o + 42, 111);

// "hSDwCYkwp1R0i33ctD73Wg2_Og0mOBr066SpjqqbTmo" (43 B)
fn put_x25_x(s:ints, o:int) -> ints =
  let a = put8(s, o, 104, 83, 68, 119, 67, 89, 107, 119) in
  let b = put8(a, o + 8, 112, 49, 82, 48, 105, 51, 51, 99) in
  let c = put8(b, o + 16, 116, 68, 55, 51, 87, 103, 50, 95) in
  let d = put8(c, o + 24, 79, 103, 48, 109, 79, 66, 114, 48) in
  let e = put8(d, o + 32, 54, 54, 83, 112, 106, 113, 113, 98) in
  w(w(w(e, o + 40, 84), o + 41, 109), o + 42, 111);

// "f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU" (43 B)
fn put_p256_x(s:ints, o:int) -> ints =
  let a = put8(s, o, 102, 56, 51, 79, 74, 51, 68, 50) in
  let b = put8(a, o + 8, 120, 70, 49, 66, 103, 56, 118, 117) in
  let c = put8(b, o + 16, 98, 57, 116, 76, 101, 49, 103, 72) in
  let d = put8(c, o + 24, 77, 122, 86, 55, 54, 101, 56, 84) in
  let e = put8(d, o + 32, 117, 115, 57, 117, 80, 72, 118, 82) in
  w(w(w(e, o + 40, 86), o + 41, 69), o + 42, 85);

// "x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0" (43 B)
fn put_p256_y(s:ints, o:int) -> ints =
  let a = put8(s, o, 120, 95, 70, 69, 122, 82, 117, 57) in
  let b = put8(a, o + 8, 109, 51, 54, 72, 76, 78, 95, 116) in
  let c = put8(b, o + 16, 117, 101, 54, 53, 57, 76, 78, 112) in
  let d = put8(c, o + 24, 88, 87, 54, 112, 67, 121, 83, 116) in
  let e = put8(d, o + 32, 105, 107, 89, 106, 75, 73, 87, 73) in
  w(w(w(e, o + 40, 53), o + 41, 97), o + 42, 48);

// Expected thumbprints (43 B each)
// "kPrK_qmxVWaYVA9wwBF6Iuo3vVzz7TxHCTwXBygrS4k"
fn put_tp_ed(s:ints, o:int) -> ints =
  let a = put8(s, o, 107, 80, 114, 75, 95, 113, 109, 120) in
  let b = put8(a, o + 8, 86, 87, 97, 89, 86, 65, 57, 119) in
  let c = put8(b, o + 16, 119, 66, 70, 54, 73, 117, 111, 51) in
  let d = put8(c, o + 24, 118, 86, 122, 122, 55, 84, 120, 72) in
  let e = put8(d, o + 32, 67, 84, 119, 88, 66, 121, 103, 114) in
  w(w(w(e, o + 40, 83), o + 41, 52), o + 42, 107);

// "u809Vppx5ixWMOohxWr2aM3m5bD0LQ67g_GPmubQus4"
fn put_tp_x25(s:ints, o:int) -> ints =
  let a = put8(s, o, 117, 56, 48, 57, 86, 112, 112, 120) in
  let b = put8(a, o + 8, 53, 105, 120, 87, 77, 79, 111, 104) in
  let c = put8(b, o + 16, 120, 87, 114, 50, 97, 77, 51, 109) in
  let d = put8(c, o + 24, 53, 98, 68, 48, 76, 81, 54, 55) in
  let e = put8(d, o + 32, 103, 95, 71, 80, 109, 117, 98, 81) in
  w(w(w(e, o + 40, 117), o + 41, 115), o + 42, 52);

// "oKIywvGUpTVTyxMQ3bwIIeQUudfr_CkLMjCE19ECD-U"
fn put_tp_p256(s:ints, o:int) -> ints =
  let a = put8(s, o, 111, 75, 73, 121, 119, 118, 71, 85) in
  let b = put8(a, o + 8, 112, 84, 86, 84, 121, 120, 77, 81) in
  let c = put8(b, o + 16, 51, 98, 119, 73, 73, 101, 81, 85) in
  let d = put8(c, o + 24, 117, 100, 102, 114, 95, 67, 107, 76) in
  let e = put8(d, o + 32, 77, 106, 67, 69, 49, 57, 69, 67) in
  w(w(w(e, o + 40, 68), o + 41, 45), o + 42, 85);

// ---------------------------------------------------------------------------
// Checks 1-14: RFC 7517 JWK & JWKS
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  let s1 = verify_jwk(put_ed_x(s, 1400), 1, 6, 1, 1, 2, 1400, 32, 1, 0, 0, 0) in
  rec(s1, 1, (r(s1, 4096) == 1 && r(s1, 4098) == 6) ? 1 : 0);

fn chk_02(s:ints) -> ints =
  let s1 = verify_jwk(put_x25_x(s, 1400), 1, 4, 2, 3, 32, 1400, 32, 1, 0, 0, 0) in
  rec(s1, 2, (r(s1, 4096) == 1 && r(s1, 4098) == 4) ? 1 : 0);

fn chk_03(s:ints) -> ints =
  let s1 = verify_jwk(put_p256_x(s, 1400), 2, 1, 1, 2, 2, 1400, 32, 1, 32, 1, 0) in
  rec(s1, 3, (r(s1, 4096) == 1 && r(s1, 4098) == 1) ? 1 : 0);

fn chk_04(s:ints) -> ints =
  let s1 = verify_jwk(put_ed_x(s, 1400), 3, 6, 1, 1, 2, 1400, 32, 1, 0, 0, 0) in
  rec(s1, 4, (r(s1, 4096) == 0 && r(s1, 4097) == 1) ? 1 : 0);

fn chk_05(s:ints) -> ints =
  let s1 = verify_jwk(put_ed_x(s, 1400), 1, 9, 1, 1, 2, 1400, 32, 1, 0, 0, 0) in
  rec(s1, 5, (r(s1, 4096) == 0 && r(s1, 4097) == 2) ? 1 : 0);

fn chk_06(s:ints) -> ints =
  let a = verify_jwk(put_ed_x(s, 1400), 1, 1, 1, 2, 2, 1400, 32, 1, 0, 0, 0) in
  let ok1 = (r(a, 4096) == 0 && r(a, 4097) == 3) ? 1 : 0 in
  let b = verify_jwk(a, 2, 6, 1, 1, 2, 1400, 32, 1, 32, 1, 0) in
  let ok2 = (r(b, 4096) == 0 && r(b, 4097) == 3) ? 1 : 0 in
  rec(b, 6, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_07(s:ints) -> ints =
  let a = verify_jwk(put_ed_x(s, 1400), 1, 6, 1, 2, 2, 1400, 32, 1, 0, 0, 0) in
  let ok1 = (r(a, 4096) == 0 && r(a, 4097) == 5) ? 1 : 0 in
  let b = verify_jwk(a, 1, 4, 2, 1, 32, 1400, 32, 1, 0, 0, 0) in
  let ok2 = (r(b, 4096) == 0 && r(b, 4097) == 5) ? 1 : 0 in
  let c = verify_jwk(b, 2, 1, 1, 1, 2, 1400, 32, 1, 32, 1, 0) in
  let ok3 = (r(c, 4096) == 0 && r(c, 4097) == 5) ? 1 : 0 in
  rec(c, 7, (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

fn chk_08(s:ints) -> ints =
  let a = verify_jwk(put_x25_x(s, 1400), 1, 4, 1, 3, 2, 1400, 32, 1, 0, 0, 0) in
  let ok1 = (r(a, 4096) == 0 && r(a, 4097) == 6) ? 1 : 0 in
  let b = verify_jwk(a, 1, 6, 9, 1, 2, 1400, 32, 1, 0, 0, 0) in
  let ok2 = (r(b, 4096) == 0 && r(b, 4097) == 6) ? 1 : 0 in
  rec(b, 8, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_09(s:ints) -> ints =
  let a = verify_jwk(put_ed_x(s, 1400), 1, 6, 1, 1, 4, 1400, 32, 1, 0, 0, 0) in
  let ok1 = (r(a, 4096) == 0 && r(a, 4097) == 7) ? 1 : 0 in
  let b = verify_jwk(a, 1, 4, 2, 3, 1, 1400, 32, 1, 0, 0, 0) in
  let ok2 = (r(b, 4096) == 0 && r(b, 4097) == 7) ? 1 : 0 in
  rec(b, 9, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_10(s:ints) -> ints =
  let s1 = verify_jwk(put_ed_x(s, 1400), 1, 6, 1, 1, 2, 1400, 32, 1, 0, 0, 1) in
  rec(s1, 10, (r(s1, 4096) == 0 && r(s1, 4097) == 8) ? 1 : 0);

fn chk_11(s:ints) -> ints =
  let a = verify_jwk(put_ed_x(s, 1400), 1, 6, 1, 1, 2, 1400, 31, 1, 0, 0, 0) in
  let ok1 = (r(a, 4096) == 0 && r(a, 4097) == 9) ? 1 : 0 in
  let b = verify_jwk(a, 1, 6, 1, 1, 2, 1400, 32, 1, 32, 1, 0) in
  let ok2 = (r(b, 4096) == 0 && r(b, 4097) == 9) ? 1 : 0 in
  let c = verify_jwk(b, 2, 1, 1, 2, 2, 1400, 32, 1, 0, 0, 0) in
  let ok3 = (r(c, 4096) == 0 && r(c, 4097) == 9) ? 1 : 0 in
  rec(c, 11, (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  let a = verify_jwk(put_ed_x(s, 1400), 1, 6, 1, 1, 2, 1400, 32, 0, 0, 0, 0) in
  let ok1 = (r(a, 4096) == 0 && r(a, 4097) == 10) ? 1 : 0 in
  let b = verify_jwk(a, 2, 1, 1, 2, 2, 1400, 32, 1, 32, 0, 0) in
  let ok2 = (r(b, 4096) == 0 && r(b, 4097) == 10) ? 1 : 0 in
  rec(b, 12, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_13(s:ints) -> ints =
  let a = verify_jwk(w(put_ed_x(s, 1400), 1405, 43), 1, 6, 1, 1, 2, 1400, 32, 1, 0, 0, 0) in // '+'
  let ok1 = (r(a, 4096) == 0 && r(a, 4097) == 11) ? 1 : 0 in
  let b = verify_jwk(w(a, 1405, 47), 1, 6, 1, 1, 2, 1400, 32, 1, 0, 0, 0) in // '/'
  let ok2 = (r(b, 4096) == 0 && r(b, 4097) == 11) ? 1 : 0 in
  let c = verify_jwk(w(b, 1442, 61), 1, 6, 1, 1, 2, 1400, 32, 1, 0, 0, 0) in // '='
  let ok3 = (r(c, 4096) == 0 && r(c, 4097) == 11) ? 1 : 0 in
  rec(c, 13, (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

fn chk_14(s:ints) -> ints =
  let s0 = w(w(jwks_reset(s), 1400, 107), 1401, 49) in // "k1"
  let s1 = jwks_add_kid(s0, 1400, 2) in
  let ok1 = r(s1, 4096) in
  let s2 = w(s1, 1401, 50) in // "k2"
  let s3 = jwks_add_kid(s2, 1400, 2) in
  let ok2 = r(s3, 4096) in
  let s4 = w(s3, 1401, 49) in // duplicate "k1"
  let s5 = jwks_add_kid(s4, 1400, 2) in
  let ok3 = (r(s5, 4096) == 0 && r(s5, 4097) == 12) ? 1 : 0 in
  rec(s5, 14, (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 15-26: Canonical RFC 7638 Thumbprint (real std/sha256.gs + base64url)
// ---------------------------------------------------------------------------
fn chk_15(s:ints) -> ints =
  let s1 = compute_thumbprint(put_ed_x(s, 1400), 1, 6, 1400, 0) in
  rec(s1, 15, (r(s1, 4096) == 1 && r(s1, 1721) == 79 && r(s1, 1200) == 123 && r(s1, 1278) == 125) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  let s1 = compute_thumbprint(put_ed_x(s, 1400), 1, 6, 1400, 0) in
  // Check first 4 bytes (90 fa ca fe) and last 4 bytes (28 2b 4b 89)
  let ok = (r(s1, 1100) == 144 && r(s1, 1101) == 250 && r(s1, 1102) == 202 && r(s1, 1103) == 254 &&
            r(s1, 1128) == 40 && r(s1, 1129) == 43 && r(s1, 1130) == 75 && r(s1, 1131) == 137) ? 1 : 0 in
  rec(s1, 16, ok);

fn chk_17(s:ints) -> ints =
  let s1 = compute_thumbprint(put_tp_ed(put_ed_x(s, 1400), 1500), 1, 6, 1400, 0) in
  let s2 = verify_thumbprint_eq(s1, 1500) in
  rec(s2, 17, (r(s2, 4096) == 1 && r(s2, 1028) == 95) ? 1 : 0);

fn chk_18(s:ints) -> ints =
  let s1 = compute_thumbprint(put_x25_x(s, 1400), 1, 4, 1400, 0) in
  rec(s1, 18, (r(s1, 4096) == 1 && r(s1, 1721) == 78 && r(s1, 1200) == 123 && r(s1, 1277) == 125) ? 1 : 0);

fn chk_19(s:ints) -> ints =
  let s1 = compute_thumbprint(put_tp_x25(put_x25_x(s, 1400), 1500), 1, 4, 1400, 0) in
  let s2 = verify_thumbprint_eq(s1, 1500) in
  rec(s2, 19, r(s2, 4096));

fn chk_20(s:ints) -> ints =
  let s1 = compute_thumbprint(put_p256_y(put_p256_x(s, 1400), 1450), 2, 1, 1400, 1450) in
  rec(s1, 20, (r(s1, 4096) == 1 && r(s1, 1721) == 126 && r(s1, 1200) == 123 && r(s1, 1325) == 125) ? 1 : 0);

fn chk_21(s:ints) -> ints =
  let s1 = compute_thumbprint(put_tp_p256(put_p256_y(put_p256_x(s, 1400), 1450), 1500), 2, 1, 1400, 1450) in
  let s2 = verify_thumbprint_eq(s1, 1500) in
  rec(s2, 21, (r(s2, 4096) == 1 && r(s2, 1065) == 45) ? 1 : 0);

fn chk_22(s:ints) -> ints =
  // Tamper 1 byte of Ed25519 x
  let s0 = w(put_tp_ed(put_ed_x(s, 1400), 1500), 1400, 50) in
  let s1 = compute_thumbprint(s0, 1, 6, 1400, 0) in
  let s2 = verify_thumbprint_eq(s1, 1500) in
  rec(s2, 22, (r(s2, 4096) == 0 && r(s2, 4097) == 18) ? 1 : 0);

fn chk_23(s:ints) -> ints =
  // Tamper 1 byte of EC P-256 y
  let s0 = w(put_tp_p256(put_p256_y(put_p256_x(s, 1400), 1450), 1500), 1450, 121) in
  let s1 = compute_thumbprint(s0, 2, 1, 1400, 1450) in
  let s2 = verify_thumbprint_eq(s1, 1500) in
  rec(s2, 23, (r(s2, 4096) == 0 && r(s2, 4097) == 18) ? 1 : 0);

fn chk_24(s:ints) -> ints =
  // Non-canonical order {"kty":"OKP","crv":"Ed25519","x":"..."} must NOT match Ed25519 thumbprint
  let s0 = put_tp_ed(put_ed_x(s, 1400), 1500) in
  let s1 = put8(s0, 1200, 123, 34, 107, 116, 121, 34, 58, 34) in // {"kty":"
  let s2 = put8(s1, 1208, 79, 75, 80, 34, 44, 34, 99, 114) in   // OKP","cr
  let s3 = put8(s2, 1216, 118, 34, 58, 34, 69, 100, 50, 53) in  // v":"Ed25
  let s4 = put8(s3, 1224, 53, 49, 57, 34, 44, 34, 120, 34) in   // 519","x"
  let s5 = w(w(s4, 1232, 58), 1233, 34) in
  let s6 = write_sfx(copy_bytes(s5, 1400, 1234, 43), 1277) in
  let s7 = sha256_slice(s6, 1200, 79, 1100) in
  let s8 = verify_thumbprint_eq(b64url_encode_32(s7, 1100, 1024), 1500) in
  rec(s8, 24, (r(s8, 4096) == 0 && r(s8, 4097) == 18) ? 1 : 0);

fn chk_25(s:ints) -> ints =
  // Non-thumbprint members (kid, use, alg, key_ops) ignored by thumbprint
  let s0 = put_tp_ed(put_ed_x(s, 1400), 1500) in
  let s1 = verify_jwk(s0, 1, 6, 1, 1, 2, 1400, 32, 1, 0, 0, 0) in
  let s2 = compute_thumbprint(s1, 1, 6, 1400, 0) in
  let s3 = verify_thumbprint_eq(s2, 1500) in
  rec(s3, 25, r(s3, 4096));

fn chk_26(s:ints) -> ints =
  let s1 = compute_thumbprint(s, 3, 6, 1400, 0) in
  rec(s1, 26, (r(s1, 4096) == 0 && r(s1, 4097) == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 27-38: RFC 9052 COSE_Key Map Validator
// ---------------------------------------------------------------------------
fn chk_27(s:ints) -> ints =
  let s0 = cose_entry_set(s, 0, 1, 1, 1, 1) in    // kty=OKP
  let s1 = cose_entry_set(s0, 1, 2, 2, 4, 1) in   // kid
  let s2 = cose_entry_set(s1, 2, 3, 1, -8, 1) in  // alg=EdDSA
  let s3 = cose_entry_set(s2, 3, 4, 3, 2, 1) in   // key_ops=[verify]
  let s4 = cose_entry_set(s3, 4, -1, 1, 6, 1) in  // crv=Ed25519
  let s5 = cose_entry_set(s4, 5, -2, 2, 32, 1) in // x (32B nonzero)
  let s6 = verify_cose_key(s5, 6) in
  rec(s6, 27, (r(s6, 4096) == 1 && r(s6, 4098) == 6) ? 1 : 0);

fn chk_28(s:ints) -> ints =
  let s0 = cose_entry_set(s, 0, 1, 1, 1, 1) in     // kty=OKP
  let s1 = cose_entry_set(s0, 1, 3, 1, -25, 1) in  // alg=ECDH-ES+HKDF-256
  let s2 = cose_entry_set(s1, 2, 4, 3, 9, 1) in    // key_ops=[deriveKey]
  let s3 = cose_entry_set(s2, 3, -1, 1, 4, 1) in   // crv=X25519
  let s4 = cose_entry_set(s3, 4, -2, 2, 32, 1) in  // x (32B nonzero)
  let s5 = verify_cose_key(s4, 5) in
  rec(s5, 28, (r(s5, 4096) == 1 && r(s5, 4098) == 4) ? 1 : 0);

fn chk_29(s:ints) -> ints =
  let s0 = cose_entry_set(s, 0, 1, 1, 2, 1) in     // kty=EC2
  let s1 = cose_entry_set(s0, 1, 3, 1, -7, 1) in   // alg=ES256
  let s2 = cose_entry_set(s1, 2, 4, 3, 2, 1) in    // key_ops=[verify]
  let s3 = cose_entry_set(s2, 3, -1, 1, 1, 1) in   // crv=P-256
  let s4 = cose_entry_set(s3, 4, -2, 2, 32, 1) in  // x
  let s5 = cose_entry_set(s4, 5, -3, 2, 32, 1) in  // y
  let s6 = verify_cose_key(s5, 6) in
  rec(s6, 29, (r(s6, 4096) == 1 && r(s6, 4098) == 1) ? 1 : 0);

fn chk_30(s:ints) -> ints =
  let s0 = cose_entry_set(s, 0, 1, 1, 1, 1) in
  let s1 = cose_entry_set(s0, 1, -1, 1, 6, 1) in
  let s2 = cose_entry_set(s1, 2, -2, 2, 32, 1) in
  let s3 = cose_entry_set(s2, 3, -2, 2, 32, 1) in // duplicate label -2
  let s4 = verify_cose_key(s3, 4) in
  rec(s4, 30, (r(s4, 4096) == 0 && r(s4, 4097) == 13) ? 1 : 0);

fn chk_31(s:ints) -> ints =
  let s0 = cose_entry_set(s, 0, 1, 1, 1, 1) in
  let s1 = cose_entry_set(s0, 1, 99, 1, 0, 1) in // unknown label 99
  let s2 = verify_cose_key(s1, 2) in
  rec(s2, 31, (r(s2, 4096) == 0 && r(s2, 4097) == 14) ? 1 : 0);

fn chk_32(s:ints) -> ints =
  let a0 = cose_entry_set(s, 0, 1, 2, 1, 1) in // kty wrong type (bstr instead of int)
  let a1 = verify_cose_key(a0, 1) in
  let ok1 = (r(a1, 4096) == 0 && r(a1, 4097) == 15) ? 1 : 0 in
  let b0 = cose_entry_set(cose_entry_set(a1, 0, 1, 1, 1, 1), 1, -2, 1, 32, 1) in // x wrong type (int instead of bstr)
  let b1 = verify_cose_key(b0, 2) in
  let ok2 = (r(b1, 4096) == 0 && r(b1, 4097) == 15) ? 1 : 0 in
  rec(b1, 32, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_33(s:ints) -> ints =
  // EC2 missing y (-3)
  let a0 = cose_entry_set(cose_entry_set(cose_entry_set(s, 0, 1, 1, 2, 1), 1, -1, 1, 1, 1), 2, -2, 2, 32, 1) in
  let a1 = verify_cose_key(a0, 3) in
  let ok1 = (r(a1, 4096) == 0 && r(a1, 4097) == 16) ? 1 : 0 in
  // OKP missing x (-2)
  let b0 = cose_entry_set(cose_entry_set(a1, 0, 1, 1, 1, 1), 1, -1, 1, 6, 1) in
  let b1 = verify_cose_key(b0, 2) in
  let ok2 = (r(b1, 4096) == 0 && r(b1, 4097) == 16) ? 1 : 0 in
  rec(b1, 33, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_34(s:ints) -> ints =
  let a0 = cose_entry_set(cose_entry_set(cose_entry_set(s, 0, 1, 1, 1, 1), 1, -1, 1, 1, 1), 2, -2, 2, 32, 1) in // OKP+P-256
  let a1 = verify_cose_key(a0, 3) in
  let ok1 = (r(a1, 4096) == 0 && r(a1, 4097) == 3) ? 1 : 0 in
  let b0 = cose_entry_set(cose_entry_set(cose_entry_set(a1, 0, 1, 1, 2, 1), 1, -1, 1, 6, 1), 2, -2, 2, 32, 1) in // EC2+Ed25519
  let b1 = verify_cose_key(b0, 3) in
  let ok2 = (r(b1, 4096) == 0 && r(b1, 4097) == 3) ? 1 : 0 in
  rec(b1, 34, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_35(s:ints) -> ints =
  let a0 = cose_entry_set(cose_entry_set(cose_entry_set(cose_entry_set(s, 0, 1, 1, 1, 1), 1, 3, 1, -7, 1), 2, -1, 1, 6, 1), 3, -2, 2, 32, 1) in
  let a1 = verify_cose_key(a0, 4) in
  rec(a1, 35, (r(a1, 4096) == 0 && r(a1, 4097) == 5) ? 1 : 0);

fn chk_36(s:ints) -> ints =
  let a0 = cose_entry_set(cose_entry_set(cose_entry_set(cose_entry_set(s, 0, 1, 1, 1, 1), 1, -1, 1, 6, 1), 2, -2, 2, 32, 1), 3, -4, 2, 32, 1) in
  let a1 = verify_cose_key(a0, 4) in
  rec(a1, 36, (r(a1, 4096) == 0 && r(a1, 4097) == 8) ? 1 : 0);

fn chk_37(s:ints) -> ints =
  let a0 = cose_entry_set(cose_entry_set(cose_entry_set(s, 0, 1, 1, 1, 1), 1, -1, 1, 6, 1), 2, -2, 2, 32, 0) in // all-zero x
  let a1 = verify_cose_key(a0, 3) in
  rec(a1, 37, (r(a1, 4096) == 0 && r(a1, 4097) == 10) ? 1 : 0);

fn chk_38(s:ints) -> ints =
  let a0 = cose_entry_set(cose_entry_set(cose_entry_set(s, 0, 1, 1, 1, 1), 1, -1, 1, 6, 1), 2, -2, 2, 31, 1) in // len 31
  let a1 = verify_cose_key(a0, 3) in
  let ok1 = (r(a1, 4096) == 0 && r(a1, 4097) == 9) ? 1 : 0 in
  let b0 = cose_entry_set(cose_entry_set(cose_entry_set(cose_entry_set(a1, 0, 1, 1, 1, 1), 1, -1, 1, 6, 1), 2, -2, 2, 32, 1), 3, -3, 2, 32, 1) in // OKP with y
  let b1 = verify_cose_key(b0, 4) in
  let ok2 = (r(b1, 4096) == 0 && r(b1, 4097) == 9) ? 1 : 0 in
  rec(b1, 38, (ok1 == 1 && ok2 == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_jwk(s:ints) -> ints =
  chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))))));

fn run_thumb(s:ints) -> ints =
  chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(s))))))))))));

fn run_cose(s:ints) -> ints =
  chk_38(chk_37(chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(s))))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 14, w(s, 6200, 0), 7944, 6200) in
  let s2 = iterate(sum_range_step, 12, w(s1, 6201, 0), 7958, 6201) in
  let s3 = iterate(sum_range_step, 12, w(s2, 6202, 0), 7970, 6202) in
  let jwk_ok = r(s3, 6200) == 14 ? 1 : 0 in
  let tp_ok = r(s3, 6201) == 12 ? 1 : 0 in
  let cose_ok = r(s3, 6202) == 12 ? 1 : 0 in
  let passed = r(s3, 7937) in
  let total = r(s3, 7938) in
  let ok = (passed == 38 && total == 38 && jwk_ok == 1 && tp_ok == 1 && cose_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s3, 7936, ok), 7940, jwk_ok), 7941, tp_ok), 7942, cose_ok), 7943, 1247234891);

fn main(s:ints) -> ints =
  finish(run_cose(run_thumb(run_jwk(zero_range(s, 7936, 48)))));
