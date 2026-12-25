// Standalone Pure-GS Zero-Libc RFC 9052/9053 COSE_Sign1 (EdDSA -8 / Ed25519)
// & Canonical CBOR (RFC 8949 §4.2.1) Verifier Gate
//
// Region ABI: --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
// Reuses ../ed25519-pure-gs/ed25519_sha512.gs and ed25519_core.gs read-only.
//
// Summary at s[16000..16007]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (34)
//   s[16002] = checks_total (34)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = cbor_canon_ok (1)
//   s[16005] = cose_pos_ok (1)
//   s[16006] = cose_neg_ok (1)
//   s[16007] = magic (1129272133 = 0x434F5345)
//   s[9088..9121] = per-check PASS(1)/FAIL(0) flags (1..34)
//
// Error codes in s[5122]:
//   0  = OK
//   1  = TRUNCATED / OOB
//   2  = BAD_TAG (expected CBOR Tag 18)
//   3  = BAD_ARRAY_LEN (expected 4)
//   4  = INDEF_LEN (rejected)
//   5  = NON_MINIMAL_INT (rejected)
//   6  = BAD_KEY_ORDER_OR_DUP
//   7  = BAD_ALG (expected -8 EdDSA)
//   8  = UNKNOWN_CRIT
//   9  = MISSING_KID
//   10 = BAD_SIG_LEN (expected 64)
//   11 = TRAILING_BYTES
//   12 = BAD_TYPE
//   13 = SIG_VERIFY_FAIL
//   14 = DUP_CROSS_HDR
//   15 = EMPTY_CRIT
//   16 = BAD_PROTECTED
//   17 = EMPTY_KID
//   18 = SIG_STRUCT_TOO_LARGE

import std/binary
import "../ed25519-pure-gs/ed25519_sha512.gs"
import "../ed25519-pure-gs/ed25519_core.gs"

// --- Generic byte helpers (strict linear s:ints, no recursion) ---

fn c_b(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;

fn c_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, c_b(s, src + i));

fn c_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(c_copy_step, n, s, src, dst);

// --- Canonical CBOR Encoder (writes at s[5152], advances cursor) ---

fn cbor_enc_head(s:ints, major:int, val:int) -> ints =
  let p = ints_get(s, 5152, 0) in
  let m = (major & 7) << 5 in
  val < 24 ?
    ints_set(ints_set(s, p, m | val), 5152, p + 1) :
  val < 256 ?
    let s1 = ints_set(s, p, m | 24) in
    ints_set(ints_set(s1, p + 1, val & 255), 5152, p + 2) :
  val < 65536 ?
    let s1 = ints_set(s, p, m | 25) in
    let s2 = ints_set(s1, p + 1, (val >> 8) & 255) in
    ints_set(ints_set(s2, p + 2, val & 255), 5152, p + 3) :
    let s1 = ints_set(s, p, m | 26) in
    let s2 = ints_set(s1, p + 1, (val >> 24) & 255) in
    let s3 = ints_set(s2, p + 2, (val >> 16) & 255) in
    let s4 = ints_set(s3, p + 3, (val >> 8) & 255) in
    ints_set(ints_set(s4, p + 4, val & 255), 5152, p + 5);

fn cbor_enc_uint(s:ints, v:int) -> ints = cbor_enc_head(s, 0, v);

fn cbor_enc_nint(s:ints, v:int) -> ints = cbor_enc_head(s, 1, (-1) - v);

fn cbor_enc_raw(s:ints, src:int, len:int) -> ints =
  let p = ints_get(s, 5152, 0) in
  ints_set(c_copy(s, src, p, len), 5152, p + len);

fn cbor_enc_bstr(s:ints, src:int, len:int) -> ints =
  cbor_enc_raw(cbor_enc_head(s, 2, len), src, len);

fn cbor_enc_tag(s:ints, tag:int) -> ints = cbor_enc_head(s, 6, tag);

fn cbor_enc_array(s:ints, len:int) -> ints = cbor_enc_head(s, 4, len);

fn cbor_enc_map(s:ints, len:int) -> ints = cbor_enc_head(s, 5, len);

fn cbor_enc_tstr_sig1(s:ints) -> ints =
  // "Signature1" (10 bytes): 0x6a 53 69 67 6e 61 74 75 72 65 31
  let p = ints_get(s, 5152, 0) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s, p, 106), p + 1, 83), p + 2, 105), p + 3, 103) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, p + 4, 110), p + 5, 97), p + 6, 116), p + 7, 117) in
  let s3 = ints_set(ints_set(ints_set(s2, p + 8, 114), p + 9, 101), p + 10, 49) in
  ints_set(s3, 5152, p + 11);

// --- Strict Canonical CBOR Decoder (cursor s[5120], end s[5121], err s[5122]) ---
// Strictly linear single-use s:ints helpers (no multi-use let bindings).
// Outputs: s[5123]=major, s[5124]=ai, s[5125]=arg (uint value)

fn cbor_set_err(s:ints, e:int) -> ints =
  ints_get(s, 5122, 0) == 0 ? ints_set(s, 5122, e) : s;

fn cbor_dec_ai24(s:ints, pos:int, end:int) -> ints =
  pos + 2 > end ? cbor_set_err(s, 1) :
  let v = c_b(s, pos + 1) in
  v < 24 ? cbor_set_err(s, 5) :
  ints_set(ints_set(s, 5125, v), 5120, pos + 2);

fn cbor_dec_ai25(s:ints, pos:int, end:int) -> ints =
  pos + 3 > end ? cbor_set_err(s, 1) :
  let v = (c_b(s, pos + 1) << 8) | c_b(s, pos + 2) in
  v < 256 ? cbor_set_err(s, 5) :
  ints_set(ints_set(s, 5125, v), 5120, pos + 3);

fn cbor_dec_ai26(s:ints, pos:int, end:int) -> ints =
  pos + 5 > end ? cbor_set_err(s, 1) :
  let v = (c_b(s, pos + 1) << 24) | (c_b(s, pos + 2) << 16) | (c_b(s, pos + 3) << 8) | c_b(s, pos + 4) in
  (v >= 0 && v < 65536) ? cbor_set_err(s, 5) :
  ints_set(ints_set(s, 5125, v), 5120, pos + 5);

fn cbor_dec_head_body(s:ints, pos:int, end:int, maj:int, ai:int) -> ints =
  let s1 = ints_set(ints_set(s, 5123, maj), 5124, ai) in
  ai < 24 ? ints_set(ints_set(s1, 5125, ai), 5120, pos + 1) :
  ai == 24 ? cbor_dec_ai24(s1, pos, end) :
  ai == 25 ? cbor_dec_ai25(s1, pos, end) :
  ai == 26 ? cbor_dec_ai26(s1, pos, end) :
  ai == 31 ? cbor_set_err(s1, 4) :
  cbor_set_err(s1, 12);

fn cbor_dec_head(s:ints) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  let pos = ints_get(s, 5120, 0) in
  let end = ints_get(s, 5121, 0) in
  pos >= end ? cbor_set_err(s, 1) :
  let ib = c_b(s, pos) in
  cbor_dec_head_body(s, pos, end, (ib >> 5) & 7, ib & 31);

fn cbor_dec_bstr_after(s:ints) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  ints_get(s, 5123, 0) != 2 ? cbor_set_err(s, 12) :
  let pos = ints_get(s, 5120, 0) in
  let end = ints_get(s, 5121, 0) in
  let n = ints_get(s, 5125, 0) in
  (n < 0 || pos + n > end) ? cbor_set_err(s, 1) :
  ints_set(ints_set(ints_set(s, 5126, pos), 5127, n), 5120, pos + n);

fn cbor_dec_bstr(s:ints) -> ints =
  cbor_dec_bstr_after(cbor_dec_head(s));

fn cbor_dec_int_after(s:ints) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  let maj = ints_get(s, 5123, 0) in
  let arg = ints_get(s, 5125, 0) in
  maj == 0 ? s :
  maj == 1 ? ints_set(s, 5125, (-1) - arg) :
  cbor_set_err(s, 12);

fn cbor_dec_int_val(s:ints) -> ints =
  cbor_dec_int_after(cbor_dec_head(s));

// Lexicographic byte comparison of cur_key (s[8864..], len s[5149]) vs prev_key (s[8800..], len s[5147])
// Sets s[5150]: 1 if cur > prev, 0 if cur == prev, -1 if cur < prev
fn cbor_key_cmp_step(s:ints, i:int) -> ints =
  ints_get(s, 5150, 0) != 2 ? s :
  let a = c_b(s, 8864 + i) in
  let b = c_b(s, 8800 + i) in
  a > b ? ints_set(s, 5150, 1) :
  a < b ? ints_set(s, 5150, -1) : s;

fn cbor_cmp_keys_after(s:ints, cl:int, pl:int) -> ints =
  ints_get(s, 5150, 0) != 2 ? s :
  cl > pl ? ints_set(s, 5150, 1) :
  cl < pl ? ints_set(s, 5150, -1) :
  ints_set(s, 5150, 0);

fn cbor_cmp_keys(s:ints) -> ints =
  let cl = ints_get(s, 5149, 0) in
  let pl = ints_get(s, 5147, 0) in
  let mn = cl < pl ? cl : pl in
  cbor_cmp_keys_after(iterate(cbor_key_cmp_step, mn, ints_set(s, 5150, 2)), cl, pl);

// Skip a simple scalar value (uint, nint, bstr, tstr)
fn cbor_skip_after(s:ints) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  let maj = ints_get(s, 5123, 0) in
  let arg = ints_get(s, 5125, 0) in
  let pos = ints_get(s, 5120, 0) in
  let end = ints_get(s, 5121, 0) in
  (maj == 0 || maj == 1) ? s :
  (maj == 2 || maj == 3) ?
    ((arg < 0 || pos + arg > end) ? cbor_set_err(s, 1) : ints_set(s, 5120, pos + arg)) :
  cbor_set_err(s, 12);

fn cbor_skip_simple(s:ints) -> ints =
  cbor_skip_after(cbor_dec_head(s));

// Validate crit array (label 2): must be non-empty array of known int labels (1, 3, 4)
fn cose_crit_elem_after(s:ints) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  let lbl = ints_get(s, 5125, 0) in
  lbl == 1 ? ints_set(s, 5157, ints_get(s, 5157, 0) | 2) :
  lbl == 3 ? ints_set(s, 5157, ints_get(s, 5157, 0) | 8) :
  lbl == 4 ? ints_set(s, 5157, ints_get(s, 5157, 0) | 16) :
  cbor_set_err(s, 8);

fn cose_crit_elem_step(s:ints, i:int) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  cose_crit_elem_after(cbor_dec_int_val(s));

fn cose_parse_crit_after(s:ints) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  ints_get(s, 5123, 0) != 4 ? cbor_set_err(s, 12) :
  let cnt = ints_get(s, 5125, 0) in
  cnt <= 0 ? cbor_set_err(s, 15) :
  iterate(cose_crit_elem_step, cnt, ints_set(ints_set(s, 5140, 1), 5141, cnt));

fn cose_parse_crit(s:ints) -> ints =
  cose_parse_crit_after(cbor_dec_head(s));

// Parse single COSE header map entry (integer label -> value)
// Enforces canonical key ordering, no duplicates inside map or across protected/unprotected
fn cose_hdr_order_after(s:ints) -> ints =
  ints_get(s, 5150, 0) <= 0 ? cbor_set_err(s, 6) : s;

fn cose_hdr_check_order(s:ints, i:int) -> ints =
  i == 0 ? s : cose_hdr_order_after(cbor_cmp_keys(s));

fn cose_hdr_val_alg_after(s:ints) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  ints_set(ints_set(s, 5136, 1), 5137, ints_get(s, 5125, 0));

fn cose_hdr_val_alg(s:ints) -> ints =
  cose_hdr_val_alg_after(cbor_dec_int_val(s));

fn cose_hdr_val_ct_tstr(s:ints, a:int) -> ints =
  let p = ints_get(s, 5120, 0) in
  (p + a > ints_get(s, 5121, 0)) ? cbor_set_err(s, 1) :
  ints_set(ints_set(ints_set(s, 5120, p + a), 5142, 1), 5143, a);

fn cose_hdr_val_ct_after(s:ints) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  let m = ints_get(s, 5123, 0) in
  let a = ints_get(s, 5125, 0) in
  m == 0 ? ints_set(ints_set(s, 5142, 1), 5143, a) :
  m == 3 ? cose_hdr_val_ct_tstr(s, a) :
  cbor_set_err(s, 12);

fn cose_hdr_val_ct(s:ints) -> ints =
  cose_hdr_val_ct_after(cbor_dec_head(s));

fn cose_hdr_val_kid_after(s:ints) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  ints_get(s, 5127, 0) == 0 ? cbor_set_err(s, 17) :
  ints_set(ints_set(s, 5138, 1), 5139, ints_get(s, 5127, 0));

fn cose_hdr_val_kid(s:ints) -> ints =
  cose_hdr_val_kid_after(cbor_dec_bstr(s));

fn cose_hdr_val_dispatch(s:ints, lbl:int, scope:int) -> ints =
  lbl == 1 ? cose_hdr_val_alg(s) :
  lbl == 2 ? (scope == 1 ? cbor_set_err(s, 8) : cose_parse_crit(s)) :
  lbl == 3 ? cose_hdr_val_ct(s) :
  lbl == 4 ? cose_hdr_val_kid(s) :
  cbor_skip_simple(s);

fn cose_hdr_entry_s3(s:ints, lbl:int, klen:int) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  let s1 = ints_set(c_copy(s, 8864, 8800, klen), 5147, klen) in
  let scope = ints_get(s1, 5154, 0) in
  let bit = (lbl >= 0 && lbl < 30) ? (1 << lbl) : 0 in
  let pmask = ints_get(s1, 5155, 0) in
  let umask = ints_get(s1, 5156, 0) in
  (bit != 0 && scope == 0 && (pmask & bit) != 0) ? cbor_set_err(s1, 6) :
  (bit != 0 && scope == 1 && (umask & bit) != 0) ? cbor_set_err(s1, 6) :
  (bit != 0 && scope == 1 && (pmask & bit) != 0) ? cbor_set_err(s1, 14) :
  let s2 = scope == 0 ?
    ints_set(s1, 5155, pmask | bit) :
    ints_set(s1, 5156, umask | bit) in
  cose_hdr_val_dispatch(s2, lbl, scope);

fn cose_hdr_entry_s2(s:ints, i:int, kstart:int) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  let klen = ints_get(s, 5120, 0) - kstart in
  let lbl = ints_get(s, 5125, 0) in
  (klen <= 0 || klen > 16) ? cbor_set_err(s, 12) :
  cose_hdr_entry_s3(cose_hdr_check_order(ints_set(c_copy(s, kstart, 8864, klen), 5149, klen), i), lbl, klen);

fn cose_hdr_entry_step(s:ints, i:int) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  let kstart = ints_get(s, 5120, 0) in
  cose_hdr_entry_s2(cbor_dec_int_val(s), i, kstart);

fn cose_parse_hdr_map_after(s:ints, scope:int) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  ints_get(s, 5123, 0) != 5 ? cbor_set_err(s, 12) :
  let cnt = ints_get(s, 5125, 0) in
  let s1 = ints_set(ints_set(s, 5154, scope), 5147, 0) in
  cnt == 0 ? s1 : iterate(cose_hdr_entry_step, cnt, s1);

fn cose_parse_hdr_map(s:ints, scope:int) -> ints =
  cose_parse_hdr_map_after(cbor_dec_head(s), scope);

// --- Sig_structure = ["Signature1", body_protected, external_aad, payload] ---
fn cose_build_sig_struct(s:ints, prot_off:int, prot_len:int, aad_off:int, aad_len:int, pay_off:int, pay_len:int) -> ints =
  let s1 = ints_set(s, 5152, 5920) in
  let s2 = cbor_enc_array(s1, 4) in
  let s3 = cbor_enc_tstr_sig1(s2) in
  let s4 = cbor_enc_bstr(s3, prot_off, prot_len) in
  let s5 = cbor_enc_bstr(s4, aad_off, aad_len) in
  let s6 = cbor_enc_bstr(s5, pay_off, pay_len) in
  let total = ints_get(s6, 5152, 0) - 5920 in
  ints_set(s6, 5151, total);

// --- Encode COSE_Sign1 = Tag(18, [protected, unprotected, payload, signature]) ---
fn cose_encode_sign1(s:ints, out_off:int, prot_off:int, prot_len:int, unprot_off:int, unprot_len:int, pay_off:int, pay_len:int, sig_off:int) -> ints =
  let s1 = ints_set(s, 5152, out_off) in
  let s2 = cbor_enc_tag(s1, 18) in
  let s3 = cbor_enc_array(s2, 4) in
  let s4 = cbor_enc_bstr(s3, prot_off, prot_len) in
  let s5 = cbor_enc_raw(s4, unprot_off, unprot_len) in
  let s6 = cbor_enc_bstr(s5, pay_off, pay_len) in
  let s7 = cbor_enc_bstr(s6, sig_off, 64) in
  ints_set(s7, 5152, ints_get(s7, 5152, 0) - out_off);

// --- Full COSE_Sign1 Sign helper ---
fn cose_sign1_sign(s:ints, sk_off:int, pk_off:int, out_off:int, prot_off:int, prot_len:int, unprot_off:int, unprot_len:int, pay_off:int, pay_len:int, aad_off:int, aad_len:int) -> ints =
  let s1 = cose_build_sig_struct(s, prot_off, prot_len, aad_off, aad_len, pay_off, pay_len) in
  let slen = ints_get(s1, 5151, 0) in
  let s2 = ed25519_sign(s1, sk_off, pk_off, 5920, slen, 6432) in
  cose_encode_sign1(s2, out_off, prot_off, prot_len, unprot_off, unprot_len, pay_off, pay_len, 6432);

// --- Strict Fail-Closed COSE_Sign1 Verify (strict single-use linear s:ints) ---
fn cose_init_verify_state(s:ints, msg_off:int, msg_len:int) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 5120, msg_off), 5121, msg_off + msg_len), 5122, 0) in
  let s2 = ints_set(ints_set(ints_set(s1, 5136, 0), 5137, 0), 5138, 0) in
  let s3 = ints_set(ints_set(ints_set(s2, 5139, 0), 5140, 0), 5141, 0) in
  let s4 = ints_set(ints_set(ints_set(s3, 5142, 0), 5143, 0), 5153, 0) in
  ints_set(ints_set(ints_set(s4, 5155, 0), 5156, 0), 5157, 0);

fn cv_ed25519_after(s:ints) -> ints =
  ints_get(s, 5153, 0) == 1 ? s : cbor_set_err(s, 13);

fn cv_after_sig_struct(s:ints, pk_off:int, sigo:int) -> ints =
  let slen = ints_get(s, 5151, 0) in
  slen > 448 ? cbor_set_err(s, 18) :
  cv_ed25519_after(ed25519_verify(s, pk_off, 5920, slen, sigo, 5153));

fn cv_check_prot_hdr(s:ints, pk_off:int, aad_off:int, aad_len:int) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  let po = ints_get(s, 5128, 0) in
  let pl = ints_get(s, 5129, 0) in
  ints_get(s, 5120, 0) != po + pl ? cbor_set_err(s, 16) :
  ((ints_get(s, 5155, 0) & ints_get(s, 5156, 0)) != 0) ? cbor_set_err(s, 14) :
  (ints_get(s, 5136, 0) == 0 || ints_get(s, 5137, 0) != -8) ? cbor_set_err(s, 7) :
  (ints_get(s, 5138, 0) == 0 || ints_get(s, 5139, 0) == 0) ? cbor_set_err(s, 9) :
  (ints_get(s, 5140, 0) == 1 && ((ints_get(s, 5157, 0) & ints_get(s, 5155, 0)) != ints_get(s, 5157, 0))) ? cbor_set_err(s, 8) :
  let payo = ints_get(s, 5132, 0) in
  let payl = ints_get(s, 5133, 0) in
  let sigo = ints_get(s, 5134, 0) in
  cv_after_sig_struct(cose_build_sig_struct(s, po, pl, aad_off, aad_len, payo, payl), pk_off, sigo);

fn cv_step_sig(s:ints, pk_off:int, aad_off:int, aad_len:int) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  let sigo = ints_get(s, 5126, 0) in
  let sigl = ints_get(s, 5127, 0) in
  sigl != 64 ? cbor_set_err(s, 10) :
  ints_get(s, 5120, 0) != ints_get(s, 5121, 0) ? cbor_set_err(s, 11) :
  let po = ints_get(s, 5128, 0) in
  let pl = ints_get(s, 5129, 0) in
  let s1 = ints_set(ints_set(s, 5134, sigo), 5135, sigl) in
  let s2 = ints_set(ints_set(s1, 5120, po), 5121, po + pl) in
  pl == 0 ? cbor_set_err(s2, 16) :
  cv_check_prot_hdr(cose_parse_hdr_map(s2, 0), pk_off, aad_off, aad_len);

fn cv_step_pay(s:ints, pk_off:int, aad_off:int, aad_len:int) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  let payo = ints_get(s, 5126, 0) in
  let payl = ints_get(s, 5127, 0) in
  cv_step_sig(cbor_dec_bstr(ints_set(ints_set(s, 5132, payo), 5133, payl)), pk_off, aad_off, aad_len);

fn cv_step_unprot(s:ints, pk_off:int, aad_off:int, aad_len:int) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  cv_step_pay(cbor_dec_bstr(s), pk_off, aad_off, aad_len);

fn cv_step_prot(s:ints, pk_off:int, aad_off:int, aad_len:int) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  let po = ints_get(s, 5126, 0) in
  let pl = ints_get(s, 5127, 0) in
  cv_step_unprot(cose_parse_hdr_map(ints_set(ints_set(s, 5128, po), 5129, pl), 1), pk_off, aad_off, aad_len);

fn cv_step_arr(s:ints, pk_off:int, aad_off:int, aad_len:int) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  (ints_get(s, 5123, 0) != 4 || ints_get(s, 5125, 0) != 4) ? cbor_set_err(s, 3) :
  cv_step_prot(cbor_dec_bstr(s), pk_off, aad_off, aad_len);

fn cv_step_tag(s:ints, pk_off:int, aad_off:int, aad_len:int) -> ints =
  ints_get(s, 5122, 0) != 0 ? s :
  (ints_get(s, 5123, 0) != 6 || ints_get(s, 5125, 0) != 18) ? cbor_set_err(s, 2) :
  cv_step_arr(cbor_dec_head(s), pk_off, aad_off, aad_len);

fn cose_sign1_verify(s:ints, msg_off:int, msg_len:int, pk_off:int, aad_off:int, aad_len:int) -> ints =
  cv_step_tag(cbor_dec_head(cose_init_verify_state(s, msg_off, msg_len)), pk_off, aad_off, aad_len);

// --- Gate recording helpers ---

fn cg_rec_fail(s:ints, id:int, cat_off:int) -> ints =
  let s1 = ints_set(s, cat_off, 0) in
  let ff = ints_get(s1, 16003, 0) in
  let s2 = ints_set(s1, 16003, ff == 0 ? id : ff) in
  ints_set(s2, 9087 + id, 0);

fn cg_rec_pass(s:ints, id:int) -> ints =
  let s1 = ints_set(s, 16001, ints_get(s, 16001, 0) + 1) in
  ints_set(s1, 9087 + id, 1);

fn cg_rec(s:ints, id:int, cat_off:int, pass:int) -> ints =
  let s1 = ints_set(s, 16002, ints_get(s, 16002, 0) + 1) in
  pass == 1 ? cg_rec_pass(s1, id) : cg_rec_fail(s1, id, cat_off);

fn cg_flip1(s:ints, off:int) -> ints =
  ints_set(s, off, c_b(s, off) ^ 1);

// --- Deterministic test fixtures ---

fn init_sk_step(s:ints, i:int, off:int, salt:int) -> ints =
  ints_set(s, off + i, (i * 37 + salt) & 255);

fn init_fixtures(s:ints) -> ints =
  let s1 = iterate(init_sk_step, 32, s, 5248, 17) in
  let s2 = iterate(init_sk_step, 32, s1, 5312, 91) in
  let s3 = ed25519_pubkey(s2, 5248, 5280) in
  let s4 = ed25519_pubkey(s3, 5312, 5344) in
  // kid = "key-01" (6 bytes at 5376)
  let s5 = ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s4, 5376, 107), 5377, 101), 5378, 121), 5379, 45), 5380, 48), 5381, 49) in
  // payload = "hello cose" (10 bytes at 5408)
  let s6 = ints_set(ints_set(ints_set(ints_set(ints_set(s5, 5408, 104), 5409, 101), 5410, 108), 5411, 108), 5412, 111) in
  let s7 = ints_set(ints_set(ints_set(ints_set(ints_set(s6, 5413, 32), 5414, 99), 5415, 111), 5416, 115), 5417, 101) in
  // aad = "ctx-aad-v1" (10 bytes at 5536)
  let s8 = ints_set(ints_set(ints_set(ints_set(ints_set(s7, 5536, 99), 5537, 116), 5538, 120), 5539, 45), 5540, 97) in
  let s9 = ints_set(ints_set(ints_set(ints_set(ints_set(s8, 5541, 97), 5542, 100), 5543, 45), 5544, 118), 5545, 49) in
  // standard protected header: {1: -8, 4: kid} at 5664 (11 bytes)
  let s10 = ints_set(s9, 5152, 5664) in
  let s11 = cbor_enc_map(s10, 2) in
  let s12 = cbor_enc_nint(cbor_enc_uint(s11, 1), -8) in
  let s13 = cbor_enc_bstr(cbor_enc_uint(s12, 4), 5376, 6) in
  // empty unprotected header: {} at 5792 (1 byte)
  ints_set(s13, 5792, 160);

// --- Checks 1..9: Canonical CBOR & Sig_structure ---

fn check_01_cbor_uint(s:ints) -> ints =
  let s1 = ints_set(s, 5152, 8960) in
  let s2 = cbor_enc_uint(s1, 0) in
  let s3 = cbor_enc_uint(s2, 23) in
  let s4 = cbor_enc_uint(s3, 24) in
  let s5 = cbor_enc_uint(s4, 255) in
  let s6 = cbor_enc_uint(s5, 256) in
  let s7 = cbor_enc_uint(s6, 65535) in
  let s8 = cbor_enc_uint(s7, 65536) in
  let len = ints_get(s8, 5152, 0) - 8960 in
  let ok = len == 17 && c_b(s8, 8960) == 0 && c_b(s8, 8961) == 23 && c_b(s8, 8962) == 24 && c_b(s8, 8963) == 24 && c_b(s8, 8966) == 25 && c_b(s8, 8972) == 26 ? 1 : 0 in
  cg_rec(s8, 1, 16004, ok);

fn check_02_cbor_nint(s:ints) -> ints =
  let s1 = ints_set(s, 5152, 8960) in
  let s2 = cbor_enc_nint(s1, -1) in
  let s3 = cbor_enc_nint(s2, -8) in
  let s4 = cbor_enc_nint(s3, -24) in
  let s5 = cbor_enc_nint(s4, -25) in
  let len = ints_get(s5, 5152, 0) - 8960 in
  let ok = len == 5 && c_b(s5, 8960) == 32 && c_b(s5, 8961) == 39 && c_b(s5, 8962) == 55 && c_b(s5, 8963) == 56 && c_b(s5, 8964) == 24 ? 1 : 0 in
  cg_rec(s5, 2, 16004, ok);

fn check_03_rej_nonmin_u8(s:ints) -> ints =
  let s1 = ints_set(ints_set(s, 8960, 24), 8961, 23) in
  let s2 = cbor_dec_head(ints_set(ints_set(ints_set(s1, 5120, 8960), 5121, 8962), 5122, 0)) in
  cg_rec(s2, 3, 16004, ints_get(s2, 5122, 0) == 5 ? 1 : 0);

fn check_04_rej_nonmin_u16(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 8960, 25), 8961, 0), 8962, 255) in
  let s2 = cbor_dec_head(ints_set(ints_set(ints_set(s1, 5120, 8960), 5121, 8963), 5122, 0)) in
  cg_rec(s2, 4, 16004, ints_get(s2, 5122, 0) == 5 ? 1 : 0);

fn check_05_rej_nonmin_nint(s:ints) -> ints =
  let s1 = ints_set(ints_set(s, 8960, 56), 8961, 7) in
  let s2 = cbor_dec_head(ints_set(ints_set(ints_set(s1, 5120, 8960), 5121, 8962), 5122, 0)) in
  cg_rec(s2, 5, 16004, ints_get(s2, 5122, 0) == 5 ? 1 : 0);

fn check_06_rej_indef_arr(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 8960, 159), 8961, 1), 8962, 255) in
  let s2 = cbor_dec_head(ints_set(ints_set(ints_set(s1, 5120, 8960), 5121, 8963), 5122, 0)) in
  cg_rec(s2, 6, 16004, ints_get(s2, 5122, 0) == 4 ? 1 : 0);

fn check_07_rej_indef_bstr(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 8960, 95), 8961, 65), 8962, 0) in
  let s2 = cbor_dec_head(ints_set(ints_set(ints_set(s1, 5120, 8960), 5121, 8963), 5122, 0)) in
  cg_rec(s2, 7, 16004, ints_get(s2, 5122, 0) == 4 ? 1 : 0);

fn check_08_rej_indef_map(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 8960, 191), 8961, 1), 8962, 39) in
  let s2 = cbor_dec_head(ints_set(ints_set(ints_set(s1, 5120, 8960), 5121, 8963), 5122, 0)) in
  cg_rec(s2, 8, 16004, ints_get(s2, 5122, 0) == 4 ? 1 : 0);

fn check_09_sig_struct(s:ints) -> ints =
  let s1 = cose_build_sig_struct(s, 5664, 11, 5536, 0, 5408, 10) in
  let sl = ints_get(s1, 5151, 0) in
  let ok = sl == 36 && c_b(s1, 5920) == 132 && c_b(s1, 5921) == 106 && c_b(s1, 5922) == 83 && c_b(s1, 5931) == 49 && c_b(s1, 5932) == 75 && c_b(s1, 5944) == 64 && c_b(s1, 5945) == 74 ? 1 : 0 in
  cg_rec(s1, 9, 16004, ok);

// --- Checks 10..15: Positive COSE_Sign1 Sign & Verify ---

fn check_10_basic_ok(s:ints) -> ints =
  let s1 = cose_sign1_sign(s, 5248, 5280, 6496, 5664, 11, 5792, 1, 5408, 10, 5536, 0) in
  let mlen = ints_get(s1, 5152, 0) in
  let s2 = ints_set(s1, 5170, mlen) in
  let s3 = cose_sign1_verify(s2, 6496, mlen, 5280, 5536, 0) in
  let ok = ints_get(s3, 5122, 0) == 0 && ints_get(s3, 5153, 0) == 1 ? 1 : 0 in
  cg_rec(s3, 10, 16005, ok);

fn check_11_with_aad(s:ints) -> ints =
  let s1 = cose_sign1_sign(s, 5248, 5280, 7520, 5664, 11, 5792, 1, 5408, 10, 5536, 10) in
  let mlen = ints_get(s1, 5152, 0) in
  let s2 = cose_sign1_verify(s1, 7520, mlen, 5280, 5536, 10) in
  cg_rec(s2, 11, 16005, ints_get(s2, 5122, 0) == 0 && ints_get(s2, 5153, 0) == 1 ? 1 : 0);

fn check_12_empty_payload(s:ints) -> ints =
  let s1 = cose_sign1_sign(s, 5248, 5280, 7520, 5664, 11, 5792, 1, 5408, 0, 5536, 0) in
  let mlen = ints_get(s1, 5152, 0) in
  let s2 = cose_sign1_verify(s1, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s2, 12, 16005, ints_get(s2, 5122, 0) == 0 && ints_get(s2, 5153, 0) == 1 ? 1 : 0);

fn check_13_content_type(s:ints) -> ints =
  let s1 = ints_set(s, 5152, 8544) in
  let s2 = cbor_enc_map(s1, 3) in
  let s3 = cbor_enc_nint(cbor_enc_uint(s2, 1), -8) in
  let s4 = cbor_enc_uint(cbor_enc_uint(s3, 3), 50) in
  let s5 = cbor_enc_bstr(cbor_enc_uint(s4, 4), 5376, 6) in
  let plen = ints_get(s5, 5152, 0) - 8544 in
  let s6 = cose_sign1_sign(s5, 5248, 5280, 7520, 8544, plen, 5792, 1, 5408, 10, 5536, 0) in
  let mlen = ints_get(s6, 5152, 0) in
  let s7 = cose_sign1_verify(s6, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s7, 13, 16005, ints_get(s7, 5122, 0) == 0 && ints_get(s7, 5153, 0) == 1 ? 1 : 0);

fn check_14_crit_known(s:ints) -> ints =
  let s1 = ints_set(s, 5152, 8544) in
  let s2 = cbor_enc_map(s1, 3) in
  let s3 = cbor_enc_nint(cbor_enc_uint(s2, 1), -8) in
  let s4 = cbor_enc_uint(cbor_enc_uint(cbor_enc_array(cbor_enc_uint(s3, 2), 2), 1), 4) in
  let s5 = cbor_enc_bstr(cbor_enc_uint(s4, 4), 5376, 6) in
  let plen = ints_get(s5, 5152, 0) - 8544 in
  let s6 = cose_sign1_sign(s5, 5248, 5280, 7520, 8544, plen, 5792, 1, 5408, 10, 5536, 0) in
  let mlen = ints_get(s6, 5152, 0) in
  let s7 = cose_sign1_verify(s6, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s7, 14, 16005, ints_get(s7, 5122, 0) == 0 && ints_get(s7, 5153, 0) == 1 ? 1 : 0);

fn check_15_unprot_ct(s:ints) -> ints =
  let s1 = ints_set(s, 5152, 8672) in
  let s2 = cbor_enc_uint(cbor_enc_uint(cbor_enc_map(s1, 1), 3), 60) in
  let ulen = ints_get(s2, 5152, 0) - 8672 in
  let s3 = cose_sign1_sign(s2, 5248, 5280, 7520, 5664, 11, 8672, ulen, 5408, 10, 5536, 0) in
  let mlen = ints_get(s3, 5152, 0) in
  let s4 = cose_sign1_verify(s3, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s4, 15, 16005, ints_get(s4, 5122, 0) == 0 && ints_get(s4, 5153, 0) == 1 ? 1 : 0);

// --- Checks 16..28: Negative Fail-Closed Header / Structure ---

fn check_16_rej_wrong_tag(s:ints) -> ints =
  let mlen = ints_get(s, 5170, 0) in
  let s1 = ints_set(c_copy(s, 6496, 7520, mlen), 7520, 209) in
  let s2 = cose_sign1_verify(s1, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s2, 16, 16006, ints_get(s2, 5122, 0) == 2 ? 1 : 0);

fn check_17_rej_missing_tag(s:ints) -> ints =
  let mlen = ints_get(s, 5170, 0) in
  let s1 = cose_sign1_verify(s, 6497, mlen - 1, 5280, 5536, 0) in
  cg_rec(s1, 17, 16006, ints_get(s1, 5122, 0) == 2 ? 1 : 0);

fn check_18_rej_bad_arr_len(s:ints) -> ints =
  let mlen = ints_get(s, 5170, 0) in
  let s1 = ints_set(c_copy(s, 6496, 7520, mlen), 7521, 131) in
  let s2 = cose_sign1_verify(s1, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s2, 18, 16006, ints_get(s2, 5122, 0) == 3 ? 1 : 0);

fn check_19_rej_trailing(s:ints) -> ints =
  let mlen = ints_get(s, 5170, 0) in
  let s1 = ints_set(c_copy(s, 6496, 7520, mlen), 7520 + mlen, 0) in
  let s2 = cose_sign1_verify(s1, 7520, mlen + 1, 5280, 5536, 0) in
  cg_rec(s2, 19, 16006, ints_get(s2, 5122, 0) == 11 ? 1 : 0);

fn check_20_rej_truncated(s:ints) -> ints =
  let mlen = ints_get(s, 5170, 0) in
  let s1 = cose_sign1_verify(s, 6496, mlen - 1, 5280, 5536, 0) in
  cg_rec(s1, 20, 16006, ints_get(s1, 5122, 0) == 1 ? 1 : 0);

fn check_21_rej_alg_not_eddsa(s:ints) -> ints =
  let s1 = ints_set(s, 5152, 8544) in
  let s2 = cbor_enc_bstr(cbor_enc_uint(cbor_enc_nint(cbor_enc_uint(cbor_enc_map(s1, 2), 1), -7), 4), 5376, 6) in
  let plen = ints_get(s2, 5152, 0) - 8544 in
  let s3 = cose_encode_sign1(s2, 7520, 8544, plen, 5792, 1, 5408, 10, 6432) in
  let mlen = ints_get(s3, 5152, 0) in
  let s4 = cose_sign1_verify(s3, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s4, 21, 16006, ints_get(s4, 5122, 0) == 7 ? 1 : 0);

fn check_22_rej_missing_alg(s:ints) -> ints =
  let s1 = ints_set(s, 5152, 8544) in
  let s2 = cbor_enc_bstr(cbor_enc_uint(cbor_enc_map(s1, 1), 4), 5376, 6) in
  let plen = ints_get(s2, 5152, 0) - 8544 in
  let s3 = cose_encode_sign1(s2, 7520, 8544, plen, 5792, 1, 5408, 10, 6432) in
  let mlen = ints_get(s3, 5152, 0) in
  let s4 = cose_sign1_verify(s3, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s4, 22, 16006, ints_get(s4, 5122, 0) == 7 ? 1 : 0);

fn check_23_rej_missing_kid(s:ints) -> ints =
  let s1 = ints_set(s, 5152, 8544) in
  let s2 = cbor_enc_nint(cbor_enc_uint(cbor_enc_map(s1, 1), 1), -8) in
  let plen = ints_get(s2, 5152, 0) - 8544 in
  let s3 = cose_encode_sign1(s2, 7520, 8544, plen, 5792, 1, 5408, 10, 6432) in
  let mlen = ints_get(s3, 5152, 0) in
  let s4 = cose_sign1_verify(s3, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s4, 23, 16006, ints_get(s4, 5122, 0) == 9 ? 1 : 0);

fn check_24_rej_empty_kid(s:ints) -> ints =
  let s1 = ints_set(s, 5152, 8544) in
  let s2 = cbor_enc_bstr(cbor_enc_uint(cbor_enc_nint(cbor_enc_uint(cbor_enc_map(s1, 2), 1), -8), 4), 5376, 0) in
  let plen = ints_get(s2, 5152, 0) - 8544 in
  let s3 = cose_encode_sign1(s2, 7520, 8544, plen, 5792, 1, 5408, 10, 6432) in
  let mlen = ints_get(s3, 5152, 0) in
  let s4 = cose_sign1_verify(s3, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s4, 24, 16006, ints_get(s4, 5122, 0) == 17 ? 1 : 0);

fn check_25_rej_unknown_crit(s:ints) -> ints =
  let s1 = ints_set(s, 5152, 8544) in
  let s2 = cbor_enc_map(s1, 3) in
  let s3 = cbor_enc_nint(cbor_enc_uint(s2, 1), -8) in
  let s4 = cbor_enc_uint(cbor_enc_array(cbor_enc_uint(s3, 2), 1), 99) in
  let s5 = cbor_enc_bstr(cbor_enc_uint(s4, 4), 5376, 6) in
  let plen = ints_get(s5, 5152, 0) - 8544 in
  let s6 = cose_encode_sign1(s5, 7520, 8544, plen, 5792, 1, 5408, 10, 6432) in
  let mlen = ints_get(s6, 5152, 0) in
  let s7 = cose_sign1_verify(s6, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s7, 25, 16006, ints_get(s7, 5122, 0) == 8 ? 1 : 0);

fn check_26_rej_dup_prot(s:ints) -> ints =
  let s1 = ints_set(s, 5152, 8544) in
  let s2 = cbor_enc_map(s1, 3) in
  let s3 = cbor_enc_nint(cbor_enc_uint(s2, 1), -8) in
  let s4 = cbor_enc_nint(cbor_enc_uint(s3, 1), -8) in
  let s5 = cbor_enc_bstr(cbor_enc_uint(s4, 4), 5376, 6) in
  let plen = ints_get(s5, 5152, 0) - 8544 in
  let s6 = cose_encode_sign1(s5, 7520, 8544, plen, 5792, 1, 5408, 10, 6432) in
  let mlen = ints_get(s6, 5152, 0) in
  let s7 = cose_sign1_verify(s6, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s7, 26, 16006, ints_get(s7, 5122, 0) == 6 ? 1 : 0);

fn check_27_rej_unordered_keys(s:ints) -> ints =
  let s1 = ints_set(s, 5152, 8544) in
  let s2 = cbor_enc_map(s1, 2) in
  let s3 = cbor_enc_bstr(cbor_enc_uint(s2, 4), 5376, 6) in
  let s4 = cbor_enc_nint(cbor_enc_uint(s3, 1), -8) in
  let plen = ints_get(s4, 5152, 0) - 8544 in
  let s5 = cose_encode_sign1(s4, 7520, 8544, plen, 5792, 1, 5408, 10, 6432) in
  let mlen = ints_get(s5, 5152, 0) in
  let s6 = cose_sign1_verify(s5, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s6, 27, 16006, ints_get(s6, 5122, 0) == 6 ? 1 : 0);

fn check_28_rej_cross_dup(s:ints) -> ints =
  let s1 = ints_set(s, 5152, 8672) in
  let s2 = cbor_enc_nint(cbor_enc_uint(cbor_enc_map(s1, 1), 1), -8) in
  let ulen = ints_get(s2, 5152, 0) - 8672 in
  let s3 = cose_encode_sign1(s2, 7520, 5664, 11, 8672, ulen, 5408, 10, 6432) in
  let mlen = ints_get(s3, 5152, 0) in
  let s4 = cose_sign1_verify(s3, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s4, 28, 16006, ints_get(s4, 5122, 0) == 14 ? 1 : 0);

// --- Checks 29..34: Negative Fail-Closed Cryptographic Integrity ---
// Base valid msg at 6496 (mlen = s[5170]):
//   0: 0xd2 (tag 18), 1: 0x84 (array 4), 2: 0x4b (bstr 11), 3..13: protected {1:-8, 4:"key-01"}
//   14: 0xa0 (unprot {}), 15: 0x4a (bstr 10), 16..25: payload "hello cose"
//   26..27: 0x58 0x40 (bstr 64), 28..59: sig R, 60..91: sig S

fn check_29_rej_tampered_payload(s:ints) -> ints =
  let mlen = ints_get(s, 5170, 0) in
  let s1 = cg_flip1(c_copy(s, 6496, 7520, mlen), 7520 + 16) in
  let s2 = cose_sign1_verify(s1, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s2, 29, 16006, ints_get(s2, 5122, 0) == 13 ? 1 : 0);

fn check_30_rej_tampered_aad(s:ints) -> ints =
  let mlen = ints_get(s, 5170, 0) in
  let s1 = cose_sign1_verify(s, 6496, mlen, 5280, 5536, 10) in
  cg_rec(s1, 30, 16006, ints_get(s1, 5122, 0) == 13 ? 1 : 0);

fn check_31_rej_tampered_prot(s:ints) -> ints =
  let mlen = ints_get(s, 5170, 0) in
  let s1 = cg_flip1(c_copy(s, 6496, 7520, mlen), 7520 + 13) in
  let s2 = cose_sign1_verify(s1, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s2, 31, 16006, ints_get(s2, 5122, 0) == 13 ? 1 : 0);

fn check_32_rej_tampered_sig_r(s:ints) -> ints =
  let mlen = ints_get(s, 5170, 0) in
  let s1 = cg_flip1(c_copy(s, 6496, 7520, mlen), 7520 + 28) in
  let s2 = cose_sign1_verify(s1, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s2, 32, 16006, ints_get(s2, 5122, 0) == 13 ? 1 : 0);

fn check_33_rej_tampered_sig_s(s:ints) -> ints =
  let mlen = ints_get(s, 5170, 0) in
  let s1 = cg_flip1(c_copy(s, 6496, 7520, mlen), 7520 + 60) in
  let s2 = cose_sign1_verify(s1, 7520, mlen, 5280, 5536, 0) in
  cg_rec(s2, 33, 16006, ints_get(s2, 5122, 0) == 13 ? 1 : 0);

fn check_34_rej_wrong_pk(s:ints) -> ints =
  let mlen = ints_get(s, 5170, 0) in
  let s1 = cose_sign1_verify(s, 6496, mlen, 5344, 5536, 0) in
  cg_rec(s1, 34, 16006, ints_get(s1, 5122, 0) == 13 ? 1 : 0);

fn run_cat_a(s:ints) -> ints =
  let s1 = check_01_cbor_uint(s) in
  let s2 = check_02_cbor_nint(s1) in
  let s3 = check_03_rej_nonmin_u8(s2) in
  let s4 = check_04_rej_nonmin_u16(s3) in
  let s5 = check_05_rej_nonmin_nint(s4) in
  let s6 = check_06_rej_indef_arr(s5) in
  let s7 = check_07_rej_indef_bstr(s6) in
  let s8 = check_08_rej_indef_map(s7) in
  check_09_sig_struct(s8);

fn run_cat_b(s:ints) -> ints =
  let s1 = check_10_basic_ok(s) in
  let s2 = check_11_with_aad(s1) in
  let s3 = check_12_empty_payload(s2) in
  let s4 = check_13_content_type(s3) in
  let s5 = check_14_crit_known(s4) in
  check_15_unprot_ct(s5);

fn run_cat_c(s:ints) -> ints =
  let s1 = check_16_rej_wrong_tag(s) in
  let s2 = check_17_rej_missing_tag(s1) in
  let s3 = check_18_rej_bad_arr_len(s2) in
  let s4 = check_19_rej_trailing(s3) in
  let s5 = check_20_rej_truncated(s4) in
  let s6 = check_21_rej_alg_not_eddsa(s5) in
  let s7 = check_22_rej_missing_alg(s6) in
  let s8 = check_23_rej_missing_kid(s7) in
  let s9 = check_24_rej_empty_kid(s8) in
  let s10 = check_25_rej_unknown_crit(s9) in
  let s11 = check_26_rej_dup_prot(s10) in
  let s12 = check_27_rej_unordered_keys(s11) in
  check_28_rej_cross_dup(s12);

fn run_cat_d(s:ints) -> ints =
  let s1 = check_29_rej_tampered_payload(s) in
  let s2 = check_30_rej_tampered_aad(s1) in
  let s3 = check_31_rej_tampered_prot(s2) in
  let s4 = check_32_rej_tampered_sig_r(s3) in
  let s5 = check_33_rej_tampered_sig_s(s4) in
  check_34_rej_wrong_pk(s5);

fn main(s:ints) -> ints =
  let s0 = ints_set(ints_set(ints_set(ints_set(s, 16000, 0), 16001, 0), 16002, 0), 16003, 0) in
  let s1 = ints_set(ints_set(ints_set(ints_set(s0, 16004, 1), 16005, 1), 16006, 1), 16007, 1129272133) in
  let s2 = init_fixtures(s1) in
  let s3 = run_cat_a(s2) in
  let s4 = run_cat_b(s3) in
  let s5 = run_cat_c(s4) in
  let s6 = run_cat_d(s5) in
  let ok = ints_get(s6, 16001, 0) == 34 && ints_get(s6, 16002, 0) == 34 && ints_get(s6, 16003, 0) == 0 ? 1 : 0 in
  ints_set(s6, 16000, ok);
