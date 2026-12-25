// Standalone Pure-GS Zero-Libc RFC 8392 CBOR Web Token (CWT) &
// RFC 9711 Entity Attestation Token (EAT) Claims/Policy Verifier Gate
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints, no recursion (iterate only).
// Does not modify std/, src/selfhost/, or selfhost-pure-gs/gen/*.elf.
//
// Summary at s[16000..16007]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (40)
//   s[16002] = checks_total (40)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = cbor_canon_ok (1)
//   s[16005] = pos_ok (1)
//   s[16006] = neg_policy_ok (1)
//   s[16007] = magic (1129534533 = 0x43575445 "CWTE")
//   s[4096..4135] = per-check PASS(1)/FAIL(0) flags (1..40)
//
// Reason / Error codes (s[2] parser err, s[14] policy reason):
//   0  = ALLOW / OK
//   1  = TRUNC_OR_OOB
//   2  = BAD_TAG (expected CBOR tag 61 for CWT)
//   3  = BAD_TYPE (wrong CBOR major type)
//   4  = INDEF_LEN (indefinite-length CBOR rejected)
//   5  = NON_MINIMAL_INT (non-canonical integer encoding rejected)
//   6  = DUP_KEY (duplicate claim key)
//   7  = BAD_KEY_ORDER (non-canonical map key ordering)
//   8  = TRAILING_BYTES
//   10 = MISSING_REQUIRED_CLAIM
//   11 = ISS_MISMATCH
//   12 = AUD_MISMATCH
//   13 = TOKEN_EXPIRED
//   14 = TOKEN_NOT_YET_VALID
//   15 = IAT_IN_FUTURE
//   16 = NONCE_BAD_LEN (expected 8..64)
//   17 = NONCE_MISMATCH
//   18 = UEID_BAD_LEN (expected 7..33)
//   19 = OEMID_BAD_LEN (expected 3..16)
//   20 = SECBOOT_FALSE (prod mode)
//   21 = DBGSTAT_ENABLED (dbgstat == 0 in prod mode)
//   22 = DBGSTAT_INVALID (dbgstat > 4)
//   23 = SWNAME_EMPTY
//   24 = SWVER_EMPTY
//   25 = NON_CANON_BOOL (simple value not 0xf4/0xf5)

import std/binary

// --- Low-level byte & memory helpers (strict linear s:ints) ---

fn b_get(s:ints, off:int) -> int = ints_get(s, off, 0) & 255;

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, b_get(s, src + i));

fn mem_copy(s:ints, src:int, dst:int, n:int) -> ints =
  n <= 0 ? s : iterate(copy_step, n, s, src, dst);

fn clear_step(s:ints, i:int, base:int) -> ints =
  ints_set(s, base + i, 0);

fn mem_clear(s:ints, base:int, n:int) -> ints =
  n <= 0 ? s : iterate(clear_step, n, s, base);

fn eq_step(s:ints, i:int, a:int, b:int) -> ints =
  b_get(s, a + i) == b_get(s, b + i) ? s : ints_set(s, 46, 0);

fn mem_eq(s:ints, a:int, alen:int, b:int, blen:int) -> ints =
  alen != blen ? ints_set(s, 46, 0) :
  let s1 = ints_set(s, 46, 1) in
  alen <= 0 ? s1 : iterate(eq_step, alen, s1, a, b);

// --- Canonical CBOR Encoder (cursor at s[8]) ---

fn cbor_enc_head(s:ints, major:int, val:int) -> ints =
  let p = ints_get(s, 8, 0) in
  let m = (major & 7) << 5 in
  val < 24 ?
    ints_set(ints_set(s, p, m | val), 8, p + 1) :
  val < 256 ?
    let s1 = ints_set(s, p, m | 24) in
    ints_set(ints_set(s1, p + 1, val & 255), 8, p + 2) :
  val < 65536 ?
    let s1 = ints_set(s, p, m | 25) in
    let s2 = ints_set(s1, p + 1, (val >> 8) & 255) in
    ints_set(ints_set(s2, p + 2, val & 255), 8, p + 3) :
    let s1 = ints_set(s, p, m | 26) in
    let s2 = ints_set(s1, p + 1, (val >> 24) & 255) in
    let s3 = ints_set(s2, p + 2, (val >> 16) & 255) in
    let s4 = ints_set(s3, p + 3, (val >> 8) & 255) in
    ints_set(ints_set(s4, p + 4, val & 255), 8, p + 5);

fn cbor_enc_uint(s:ints, v:int) -> ints = cbor_enc_head(s, 0, v);
fn cbor_enc_bstr_head(s:ints, n:int) -> ints = cbor_enc_head(s, 2, n);
fn cbor_enc_tstr_head(s:ints, n:int) -> ints = cbor_enc_head(s, 3, n);
fn cbor_enc_map(s:ints, n:int) -> ints = cbor_enc_head(s, 5, n);
fn cbor_enc_tag(s:ints, t:int) -> ints = cbor_enc_head(s, 6, t);

fn cbor_enc_raw(s:ints, src:int, len:int) -> ints =
  let p = ints_get(s, 8, 0) in
  ints_set(mem_copy(s, src, p, len), 8, p + len);

fn cbor_enc_bstr(s:ints, src:int, len:int) -> ints =
  let s1 = cbor_enc_bstr_head(s, len) in
  cbor_enc_raw(s1, src, len);

fn cbor_enc_tstr(s:ints, src:int, len:int) -> ints =
  let s1 = cbor_enc_tstr_head(s, len) in
  cbor_enc_raw(s1, src, len);

fn cbor_enc_bool(s:ints, v:int) -> ints =
  let p = ints_get(s, 8, 0) in
  let b = v != 0 ? 245 : 244 in
  ints_set(ints_set(s, p, b), 8, p + 1);

fn cbor_enc_raw_byte(s:ints, b:int) -> ints =
  let p = ints_get(s, 8, 0) in
  ints_set(ints_set(s, p, b & 255), 8, p + 1);

// --- Strict Canonical CBOR Decoder ---
// Registers: s[0]=pos, s[1]=end, s[2]=err, s[3]=maj, s[4]=ai, s[5]=arg, s[6]=slice_off, s[7]=slice_len

fn dec_err(s:ints, code:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s : ints_set(s, 2, code);

fn dec_ai24(s:ints, p:int, e:int) -> ints =
  p + 2 > e ? dec_err(s, 1) :
  let v = b_get(s, p + 1) in
  v < 24 ? dec_err(s, 5) :
  ints_set(ints_set(s, 5, v), 0, p + 2);

fn dec_ai25(s:ints, p:int, e:int) -> ints =
  p + 3 > e ? dec_err(s, 1) :
  let v = (b_get(s, p + 1) << 8) | b_get(s, p + 2) in
  v < 256 ? dec_err(s, 5) :
  ints_set(ints_set(s, 5, v), 0, p + 3);

fn dec_ai26(s:ints, p:int, e:int) -> ints =
  p + 5 > e ? dec_err(s, 1) :
  let v = (b_get(s, p + 1) << 24) | (b_get(s, p + 2) << 16) | (b_get(s, p + 3) << 8) | b_get(s, p + 4) in
  v < 65536 ? dec_err(s, 5) :
  ints_set(ints_set(s, 5, v), 0, p + 5);

fn dec_head_body(s:ints, p:int, e:int, maj:int, ai:int) -> ints =
  let s1 = ints_set(ints_set(s, 3, maj), 4, ai) in
  ai < 24 ? ints_set(ints_set(s1, 5, ai), 0, p + 1) :
  ai == 24 ? dec_ai24(s1, p, e) :
  ai == 25 ? dec_ai25(s1, p, e) :
  ai == 26 ? dec_ai26(s1, p, e) :
  ai == 31 ? dec_err(s1, 4) :
  dec_err(s1, 3);

fn cbor_dec_head(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let p = ints_get(s, 0, 0) in
  let e = ints_get(s, 1, 0) in
  p >= e ? dec_err(s, 1) :
  let hdr = b_get(s, p) in
  dec_head_body(s, p, e, hdr >> 5, hdr & 31);

fn dec_slice_after(s:ints, want_maj:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let maj = ints_get(s, 3, 0) in
  maj != want_maj ? dec_err(s, 3) :
  let p = ints_get(s, 0, 0) in
  let n = ints_get(s, 5, 0) in
  let e = ints_get(s, 1, 0) in
  p + n > e ? dec_err(s, 1) :
  ints_set(ints_set(ints_set(s, 6, p), 7, n), 0, p + n);

fn cbor_dec_bstr(s:ints) -> ints = dec_slice_after(cbor_dec_head(s), 2);
fn cbor_dec_tstr(s:ints) -> ints = dec_slice_after(cbor_dec_head(s), 3);

fn dec_uint_after(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_get(s, 3, 0) != 0 ? dec_err(s, 3) : s;

fn cbor_dec_uint(s:ints) -> ints = dec_uint_after(cbor_dec_head(s));

// Simple value bool (RFC 8949: 0xf4 = false, 0xf5 = true)
fn cbor_dec_bool(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let p = ints_get(s, 0, 0) in
  let e = ints_get(s, 1, 0) in
  p >= e ? dec_err(s, 1) :
  let b = b_get(s, p) in
  b == 245 ? ints_set(ints_set(s, 49, 1), 0, p + 1) :
  b == 244 ? ints_set(ints_set(s, 49, 0), 0, p + 1) :
  (b >> 5) == 7 ? dec_err(s, 25) :
  dec_err(s, 3);

// --- Claim value decoders keyed by CWT/EAT integer label ---

fn claim_set_slice_after(s:ints, off_reg:int, len_reg:int, bit:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let off = ints_get(s, 6, 0) in
  let n = ints_get(s, 7, 0) in
  let m = ints_get(s, 12, 0) in
  ints_set(ints_set(ints_set(s, off_reg, off), len_reg, n), 12, m | bit);

fn claim_set_tstr(s:ints, off_reg:int, len_reg:int, bit:int) -> ints =
  claim_set_slice_after(cbor_dec_tstr(s), off_reg, len_reg, bit);

fn claim_set_bstr(s:ints, off_reg:int, len_reg:int, bit:int) -> ints =
  claim_set_slice_after(cbor_dec_bstr(s), off_reg, len_reg, bit);

fn claim_set_reg_after(s:ints, src_reg:int, val_reg:int, bit:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let v = ints_get(s, src_reg, 0) in
  let m = ints_get(s, 12, 0) in
  ints_set(ints_set(s, val_reg, v), 12, m | bit);

fn claim_set_uint(s:ints, val_reg:int, bit:int) -> ints =
  claim_set_reg_after(cbor_dec_uint(s), 5, val_reg, bit);

fn claim_set_bool(s:ints, val_reg:int, bit:int) -> ints =
  claim_set_reg_after(cbor_dec_bool(s), 49, val_reg, bit);

fn decode_claim_val(s:ints, k:int) -> ints =
  k == 1   ? claim_set_tstr(s, 23, 24, 1) :
  k == 2   ? claim_set_tstr(s, 25, 26, 2) :
  k == 3   ? claim_set_tstr(s, 27, 28, 4) :
  k == 4   ? claim_set_uint(s, 18, 8) :
  k == 5   ? claim_set_uint(s, 19, 16) :
  k == 6   ? claim_set_uint(s, 20, 32) :
  k == 7   ? claim_set_bstr(s, 29, 30, 64) :
  k == 10  ? claim_set_bstr(s, 31, 32, 128) :
  k == 256 ? claim_set_bstr(s, 33, 34, 256) :
  k == 258 ? claim_set_bstr(s, 35, 36, 512) :
  k == 262 ? claim_set_bool(s, 21, 1024) :
  k == 263 ? claim_set_uint(s, 22, 2048) :
  k == 266 ? claim_set_tstr(s, 37, 38, 4096) :
  k == 267 ? claim_set_tstr(s, 39, 40, 8192) :
  dec_err(s, 3);

// Strict canonical key ordering for non-negative integer keys:
// strictly increasing k guarantees shorter-first then lex order in RFC 8949 §4.2.1.
fn claim_check_key_order(s:ints, k:int) -> ints =
  let has_prev = ints_get(s, 11, 0) in
  let prev = ints_get(s, 10, 0) in
  has_prev == 0 ?
    ints_set(ints_set(s, 10, k), 11, 1) :
  k == prev ? dec_err(s, 6) :
  k < prev ? dec_err(s, 7) :
    ints_set(s, 10, k);

fn claim_entry_decode(s:ints, k:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s : decode_claim_val(s, k);

fn claim_entry_after_key(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let k = ints_get(s, 5, 0) in
  claim_entry_decode(claim_check_key_order(s, k), k);

fn claim_entry_step(s:ints, i:int) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let s1 = cbor_dec_uint(s) in
  claim_entry_after_key(s1);

fn parse_claims_map_after(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  ints_get(s, 3, 0) != 5 ? dec_err(s, 3) :
  let n = ints_get(s, 5, 0) in
  n <= 0 ? s : iterate(claim_entry_step, n, s);

fn parse_after_tag(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? s :
  let maj = ints_get(s, 3, 0) in
  let arg = ints_get(s, 5, 0) in
  maj != 6 ? dec_err(s, 2) :
  arg != 61 ? dec_err(s, 2) :
  parse_claims_map_after(cbor_dec_head(s));

// --- Policy evaluation (fail-closed) ---

fn pol_deny(s:ints, reason:int) -> ints =
  ints_set(ints_set(s, 13, 0), 14, reason);

fn pol_check_required(s:ints) -> ints =
  ints_get(s, 13, 0) == 0 ? s :
  let mask = ints_get(s, 12, 0) in
  // All 14 claims required: (1<<14)-1 = 16383
  mask != 16383 ? pol_deny(s, 10) : s;

fn pol_eq_after(s:ints, reason:int) -> ints =
  ints_get(s, 46, 0) != 1 ? pol_deny(s, reason) : s;

fn pol_check_iss(s:ints) -> ints =
  ints_get(s, 13, 0) == 0 ? s :
  pol_eq_after(mem_eq(s, ints_get(s, 23, 0), ints_get(s, 24, 0), 256, 25), 11);

fn pol_check_aud(s:ints) -> ints =
  ints_get(s, 13, 0) == 0 ? s :
  pol_eq_after(mem_eq(s, ints_get(s, 27, 0), ints_get(s, 28, 0), 288, 16), 12);

fn pol_check_time(s:ints) -> ints =
  ints_get(s, 13, 0) == 0 ? s :
  let now = ints_get(s, 16, 0) in
  let skew = ints_get(s, 17, 0) in
  let exp_v = ints_get(s, 18, 0) in
  let nbf_v = ints_get(s, 19, 0) in
  let iat_v = ints_get(s, 20, 0) in
  now > exp_v + skew ? pol_deny(s, 13) :
  now + skew < nbf_v ? pol_deny(s, 14) :
  iat_v > now + skew ? pol_deny(s, 15) : s;

fn pol_check_nonce(s:ints) -> ints =
  ints_get(s, 13, 0) == 0 ? s :
  let nlen = ints_get(s, 32, 0) in
  nlen < 8 || nlen > 64 ? pol_deny(s, 16) :
  pol_eq_after(mem_eq(s, ints_get(s, 31, 0), nlen, 320, 16), 17);

fn pol_check_eat_ids(s:ints) -> ints =
  ints_get(s, 13, 0) == 0 ? s :
  let ulen = ints_get(s, 34, 0) in
  let olen = ints_get(s, 36, 0) in
  ulen < 7 || ulen > 33 ? pol_deny(s, 18) :
  olen < 3 || olen > 16 ? pol_deny(s, 19) : s;

fn pol_check_boot_dbg(s:ints) -> ints =
  ints_get(s, 13, 0) == 0 ? s :
  let prod = ints_get(s, 15, 0) in
  let sb = ints_get(s, 21, 0) in
  let dbg = ints_get(s, 22, 0) in
  dbg < 0 || dbg > 4 ? pol_deny(s, 22) :
  prod != 0 && sb != 1 ? pol_deny(s, 20) :
  prod != 0 && dbg == 0 ? pol_deny(s, 21) : s;

fn pol_check_sw(s:ints) -> ints =
  ints_get(s, 13, 0) == 0 ? s :
  ints_get(s, 38, 0) <= 0 ? pol_deny(s, 23) :
  ints_get(s, 40, 0) <= 0 ? pol_deny(s, 24) : s;

fn pol_check_trailing(s:ints) -> ints =
  ints_get(s, 2, 0) != 0 ? pol_deny(s, ints_get(s, 2, 0)) :
  ints_get(s, 0, 0) != ints_get(s, 1, 0) ? pol_deny(ints_set(s, 2, 8), 8) : s;

fn cwt_eat_verify(s:ints, buf:int, len:int, require_tag:int, prod_mode:int, now_ts:int, skew:int) -> ints =
  let s0 = mem_clear(s, 0, 15) in
  let s1 = ints_set(ints_set(s0, 0, buf), 1, buf + len) in
  let s2 = ints_set(ints_set(s1, 13, 1), 14, 0) in
  let s3 = ints_set(ints_set(s2, 15, prod_mode), 16, now_ts) in
  let s4 = ints_set(ints_set(s3, 17, skew), 50, require_tag) in
  let s5 = require_tag != 0 ? parse_after_tag(cbor_dec_head(s4)) : parse_claims_map_after(cbor_dec_head(s4)) in
  let s6 = pol_check_trailing(s5) in
  let s7 = pol_check_required(s6) in
  let s8 = pol_check_iss(s7) in
  let s9 = pol_check_aud(s8) in
  let s10 = pol_check_time(s9) in
  let s11 = pol_check_nonce(s10) in
  let s12 = pol_check_eat_ids(s11) in
  let s13 = pol_check_boot_dbg(s12) in
  pol_check_sw(s13);

// --- Reference fixture initialization ---

fn seq_step(s:ints, i:int, dst:int, base:int) -> ints =
  ints_set(s, dst + i, (base + i) & 255);

fn init_iss(s:ints) -> ints =
  // "https://attester.gs.local" (25 B) at 256
  let s1 = ints_set(ints_set(ints_set(ints_set(s, 256, 104), 257, 116), 258, 116), 259, 112) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, 260, 115), 261, 58), 262, 47), 263, 47) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, 264, 97), 265, 116), 266, 116), 267, 101) in
  let s4 = ints_set(ints_set(ints_set(ints_set(s3, 268, 115), 269, 116), 270, 101), 271, 114) in
  let s5 = ints_set(ints_set(ints_set(ints_set(s4, 272, 46), 273, 103), 274, 115), 275, 46) in
  let s6 = ints_set(ints_set(ints_set(ints_set(s5, 276, 108), 277, 111), 278, 99), 279, 97) in
  ints_set(s6, 280, 108);

fn init_aud(s:ints) -> ints =
  // "gs-verifier-prod" (16 B) at 288
  let s1 = ints_set(ints_set(ints_set(ints_set(s, 288, 103), 289, 115), 290, 45), 291, 118) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, 292, 101), 293, 114), 294, 105), 295, 102) in
  let s3 = ints_set(ints_set(ints_set(ints_set(s2, 296, 105), 297, 101), 298, 114), 299, 45) in
  ints_set(ints_set(ints_set(ints_set(s3, 300, 112), 301, 114), 302, 111), 303, 100);

fn init_sw(s:ints) -> ints =
  // "gs-runtime" (10 B) at 352
  let s1 = ints_set(ints_set(ints_set(ints_set(s, 352, 103), 353, 115), 354, 45), 355, 114) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, 356, 117), 357, 110), 358, 116), 359, 105) in
  let s3 = ints_set(ints_set(s2, 360, 109), 361, 101) in
  // "1.4.0" (5 B) at 384
  let s4 = ints_set(ints_set(ints_set(s3, 384, 49), 385, 46), 386, 52) in
  ints_set(ints_set(s4, 387, 46), 388, 48);

fn init_sub_ids(s:ints) -> ints =
  // "node-de2-01" (11 B) at 416
  let s1 = ints_set(ints_set(ints_set(ints_set(s, 416, 110), 417, 111), 418, 100), 419, 101) in
  let s2 = ints_set(ints_set(ints_set(ints_set(s1, 420, 45), 421, 100), 422, 101), 423, 50) in
  let s3 = ints_set(ints_set(ints_set(s2, 424, 45), 425, 48), 426, 49) in
  // cti (8 B) at 448, nonce (16 B) at 320, ueid (17 B) at 480, oemid (3 B) at 512
  let s4 = iterate(seq_step, 16, s3, 320, 16) in
  let s5 = iterate(seq_step, 8, s4, 448, 193) in
  let s6 = iterate(seq_step, 17, s5, 480, 1) in
  let s7 = ints_set(ints_set(ints_set(s6, 512, 0), 513, 26), 514, 43) in
  // wrong_iss "https://evil.example" (20 B) at 544
  let s8 = ints_set(ints_set(ints_set(ints_set(s7, 544, 104), 545, 116), 546, 116), 547, 112) in
  let s9 = ints_set(ints_set(ints_set(ints_set(s8, 548, 115), 549, 58), 550, 47), 551, 47) in
  let s10 = ints_set(ints_set(ints_set(ints_set(s9, 552, 101), 553, 118), 554, 105), 555, 108) in
  let s11 = ints_set(ints_set(ints_set(ints_set(s10, 556, 46), 557, 101), 558, 120), 559, 97) in
  let s12 = ints_set(ints_set(ints_set(ints_set(s11, 560, 109), 561, 112), 562, 108), 563, 101) in
  // wrong_aud "gs-verifier-dev" (15 B) at 576
  let s13 = mem_copy(s12, 288, 576, 12) in
  let s14 = ints_set(ints_set(ints_set(s13, 588, 100), 589, 101), 590, 118) in
  // wrong_nonce (16 B) at 608, short_nonce (4 B) at 640
  let s15 = iterate(seq_step, 16, s14, 608, 32) in
  iterate(seq_step, 4, s15, 640, 16);

fn init_fixtures(s:ints) -> ints =
  init_sub_ids(init_sw(init_aud(init_iss(s))));

// --- Reusable token builder ---
// Encodes full 14-claim CWT+EAT token at `out_buf`, final length in s[47].

fn enc_pair_tstr(s:ints, k:int, src:int, len:int) -> ints =
  cbor_enc_tstr(cbor_enc_uint(s, k), src, len);

fn enc_pair_bstr(s:ints, k:int, src:int, len:int) -> ints =
  cbor_enc_bstr(cbor_enc_uint(s, k), src, len);

fn enc_pair_uint(s:ints, k:int, v:int) -> ints =
  cbor_enc_uint(cbor_enc_uint(s, k), v);

fn enc_pair_bool(s:ints, k:int, v:int) -> ints =
  cbor_enc_bool(cbor_enc_uint(s, k), v);

fn finish_build(s:ints, out_buf:int) -> ints =
  ints_set(s, 47, ints_get(s, 8, 0) - out_buf);

fn verify_built(s:ints, buf:int, req_tag:int, prod:int, now_ts:int, skew:int) -> ints =
  cwt_eat_verify(s, buf, ints_get(s, 47, 0), req_tag, prod, now_ts, skew);

fn verify_enc(s:ints, buf:int, req_tag:int, prod:int, now_ts:int, skew:int) -> ints =
  cwt_eat_verify(s, buf, ints_get(s, 8, 0) - buf, req_tag, prod, now_ts, skew);

fn build_token(
  s:ints, out_buf:int, with_tag:int,
  iss_off:int, iss_len:int, aud_off:int, aud_len:int,
  exp_v:int, nbf_v:int, iat_v:int,
  nonce_off:int, nonce_len:int, ueid_len:int,
  secboot:int, dbgstat:int
) -> ints =
  let s0 = ints_set(s, 8, out_buf) in
  let s1 = with_tag != 0 ? cbor_enc_tag(s0, 61) : s0 in
  let s2 = cbor_enc_map(s1, 14) in
  let s3 = enc_pair_tstr(s2, 1, iss_off, iss_len) in
  let s4 = enc_pair_tstr(s3, 2, 416, 11) in
  let s5 = enc_pair_tstr(s4, 3, aud_off, aud_len) in
  let s6 = enc_pair_uint(s5, 4, exp_v) in
  let s7 = enc_pair_uint(s6, 5, nbf_v) in
  let s8 = enc_pair_uint(s7, 6, iat_v) in
  let s9 = enc_pair_bstr(s8, 7, 448, 8) in
  let s10 = enc_pair_bstr(s9, 10, nonce_off, nonce_len) in
  let s11 = enc_pair_bstr(s10, 256, 480, ueid_len) in
  let s12 = enc_pair_bstr(s11, 258, 512, 3) in
  let s13 = enc_pair_bool(s12, 262, secboot) in
  let s14 = enc_pair_uint(s13, 263, dbgstat) in
  let s15 = enc_pair_tstr(s14, 266, 352, 10) in
  let s16 = enc_pair_tstr(s15, 267, 384, 5) in
  finish_build(s16, out_buf);

fn build_default_token(s:ints, out_buf:int) -> ints =
  build_token(s, out_buf, 1, 256, 25, 288, 16, 2000, 1000, 1200, 320, 16, 17, 1, 4);

fn set_flag(s:ints, id:int, ok:int) -> ints =
  ints_set(s, 4095 + id, ok != 0 ? 1 : 0);

fn check_allow(s:ints, id:int) -> ints =
  set_flag(s, id, ints_get(s, 13, 0) == 1 && ints_get(s, 14, 0) == 0 ? 1 : 0);

fn check_deny(s:ints, id:int, want_reason:int) -> ints =
  set_flag(s, id, ints_get(s, 13, 0) == 0 && ints_get(s, 14, 0) == want_reason ? 1 : 0);

fn check_dec_err(s:ints, id:int, want_err:int) -> ints =
  set_flag(s, id, ints_get(s, 2, 0) == want_err ? 1 : 0);

// --- Group A: Canonical CBOR & Framing (1..8) ---

fn chk_01(s:ints) -> ints =
  let s1 = ints_set(s, 8, 2048) in
  let s2 = cbor_enc_uint(cbor_enc_uint(cbor_enc_uint(cbor_enc_uint(s1, 0), 23), 24), 256) in
  let len = ints_get(s2, 8, 0) - 2048 in
  let ok_enc = len == 7 && b_get(s2, 2048) == 0 && b_get(s2, 2049) == 23 && b_get(s2, 2050) == 24 && b_get(s2, 2051) == 24 && b_get(s2, 2052) == 25 && b_get(s2, 2053) == 1 && b_get(s2, 2054) == 0 in
  let s3 = ints_set(ints_set(ints_set(s2, 0, 2048), 1, 2048 + len), 2, 0) in
  let s4 = cbor_dec_uint(s3) in
  let a = ints_get(s4, 5, 0) in
  let s5 = cbor_dec_uint(s4) in
  let b = ints_get(s5, 5, 0) in
  let s6 = cbor_dec_uint(s5) in
  let c = ints_get(s6, 5, 0) in
  let s7 = cbor_dec_uint(s6) in
  let d = ints_get(s7, 5, 0) in
  let ok = ok_enc && ints_get(s7, 2, 0) == 0 && a == 0 && b == 23 && c == 24 && d == 256 ? 1 : 0 in
  set_flag(s7, 1, ok);

fn chk_02(s:ints) -> ints =
  let s1 = ints_set(ints_set(s, 2048, 24), 2049, 5) in
  let s2 = ints_set(ints_set(ints_set(s1, 0, 2048), 1, 2050), 2, 0) in
  check_dec_err(cbor_dec_uint(s2), 2, 5);

fn chk_03(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(s, 2048, 25), 2049, 0), 2050, 16) in
  let s2 = ints_set(ints_set(ints_set(s1, 0, 2048), 1, 2051), 2, 0) in
  check_dec_err(cbor_dec_uint(s2), 3, 5);

fn chk_04(s:ints) -> ints =
  let s1 = ints_set(ints_set(ints_set(ints_set(ints_set(s, 2048, 26), 2049, 0), 2050, 0), 2051, 1), 2052, 0) in
  let s2 = ints_set(ints_set(ints_set(s1, 0, 2048), 1, 2053), 2, 0) in
  check_dec_err(cbor_dec_uint(s2), 4, 5);

fn chk_05(s:ints) -> ints =
  let s1 = ints_set(ints_set(s, 2048, 191), 2049, 255) in
  check_deny(cwt_eat_verify(s1, 2048, 2, 0, 1, 1500, 30), 5, 4);

fn chk_06(s:ints) -> ints =
  let s1 = ints_set(ints_set(s, 2048, 127), 2049, 255) in
  let s2 = ints_set(ints_set(ints_set(s1, 0, 2048), 1, 2050), 2, 0) in
  check_dec_err(cbor_dec_tstr(s2), 6, 4);

fn chk_07(s:ints) -> ints =
  let s1 = ints_set(ints_set(s, 2048, 95), 2049, 255) in
  let s2 = ints_set(ints_set(ints_set(s1, 0, 2048), 1, 2050), 2, 0) in
  check_dec_err(cbor_dec_bstr(s2), 7, 4);

fn chk_08(s:ints) -> ints =
  let s1 = build_default_token(s, 2048) in
  let n = ints_get(s1, 47, 0) in
  let s2 = ints_set(s1, 2048 + n, 0) in
  check_deny(cwt_eat_verify(s2, 2048, n + 1, 1, 1, 1500, 30), 8, 8);

// --- Group B: Positive Policy ALLOW (9..14) ---

fn chk_09(s:ints) -> ints =
  let s1 = build_default_token(s, 1024) in
  let n = ints_get(s1, 47, 0) in
  check_allow(cwt_eat_verify(s1, 1024, n, 1, 1, 1500, 30), 9);

fn chk_10(s:ints) -> ints =
  let s1 = build_token(s, 2048, 1, 256, 25, 288, 16, 2000, 1000, 1200, 320, 16, 17, 1, 1) in
  check_allow(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 1500, 30), 10);

fn chk_11(s:ints) -> ints =
  let s1 = build_token(s, 2048, 1, 256, 25, 288, 16, 2000, 1000, 1200, 320, 16, 17, 1, 2) in
  check_allow(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 1500, 30), 11);

fn chk_12(s:ints) -> ints =
  let s1 = build_token(s, 2048, 1, 256, 25, 288, 16, 2000, 1000, 1200, 320, 16, 17, 1, 0) in
  check_allow(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 0, 1500, 30), 12);

fn chk_13(s:ints) -> ints =
  // Clock skew edge: now=2030 (exp=2000, skew=30), nbf=1000, iat=2060 (now+skew)
  let s1 = build_token(s, 2048, 1, 256, 25, 288, 16, 2000, 1000, 2060, 320, 16, 17, 1, 3) in
  check_allow(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 2030, 30), 13);

fn chk_14(s:ints) -> ints =
  let s1 = build_token(s, 2048, 0, 256, 25, 288, 16, 2000, 1000, 1200, 320, 16, 17, 1, 4) in
  check_allow(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 0, 1, 1500, 30), 14);

// --- Group C: Structural / Map / Type Negative (15..25) ---

fn chk_15(s:ints) -> ints =
  // Wrong tag 18 (0xd2) instead of 61 (0xd8 0x3d)
  let s1 = ints_set(s, 8, 2048) in
  let s2 = cbor_enc_map(cbor_enc_tag(s1, 18), 0) in
  check_deny(cwt_eat_verify(s2, 2048, ints_get(s2, 8, 0) - 2048, 1, 1, 1500, 30), 15, 2);

fn chk_16(s:ints) -> ints =
  // Missing tag when require_tag=1
  let s1 = build_token(s, 2048, 0, 256, 25, 288, 16, 2000, 1000, 1200, 320, 16, 17, 1, 4) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 1500, 30), 16, 2);

fn chk_17(s:ints) -> ints =
  let s1 = build_default_token(s, 2048) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0) - 5, 1, 1, 1500, 30), 17, 1);

fn chk_18(s:ints) -> ints =
  // Top-level array [1] instead of map
  let s1 = ints_set(ints_set(ints_set(ints_set(s, 2048, 216), 2049, 61), 2050, 129), 2051, 1) in
  check_deny(cwt_eat_verify(s1, 2048, 4, 1, 1, 1500, 30), 18, 3);

fn chk_19(s:ints) -> ints =
  // Duplicate key 1
  let s1 = ints_set(s, 8, 2048) in
  let s2 = cbor_enc_map(cbor_enc_tag(s1, 61), 2) in
  let s3 = enc_pair_tstr(s2, 1, 256, 25) in
  let s4 = enc_pair_tstr(s3, 1, 256, 25) in
  check_deny(cwt_eat_verify(s4, 2048, ints_get(s4, 8, 0) - 2048, 1, 1, 1500, 30), 19, 6);

fn chk_20(s:ints) -> ints =
  // Out-of-order keys: 2 before 1
  let s1 = ints_set(s, 8, 2048) in
  let s2 = cbor_enc_map(cbor_enc_tag(s1, 61), 2) in
  let s3 = enc_pair_tstr(s2, 2, 416, 11) in
  let s4 = enc_pair_tstr(s3, 1, 256, 25) in
  check_deny(cwt_eat_verify(s4, 2048, ints_get(s4, 8, 0) - 2048, 1, 1, 1500, 30), 20, 7);

fn chk_21(s:ints) -> ints =
  // Non-canonical key encoding: 0x18 0x01 for key 1
  let s1 = ints_set(s, 8, 2048) in
  let s2 = cbor_enc_map(cbor_enc_tag(s1, 61), 1) in
  let s3 = cbor_enc_raw_byte(cbor_enc_raw_byte(s2, 24), 1) in
  let s4 = cbor_enc_tstr(s3, 256, 25) in
  check_deny(cwt_eat_verify(s4, 2048, ints_get(s4, 8, 0) - 2048, 1, 1, 1500, 30), 21, 5);

fn chk_22(s:ints) -> ints =
  // Wrong value type for iss (uint instead of tstr)
  let s1 = ints_set(s, 8, 2048) in
  let s2 = cbor_enc_map(cbor_enc_tag(s1, 61), 1) in
  let s3 = enc_pair_uint(s2, 1, 42) in
  check_deny(cwt_eat_verify(s3, 2048, ints_get(s3, 8, 0) - 2048, 1, 1, 1500, 30), 22, 3);

fn chk_23(s:ints) -> ints =
  // Wrong value type for exp (tstr instead of uint)
  let s1 = ints_set(s, 8, 2048) in
  let s2 = cbor_enc_map(cbor_enc_tag(s1, 61), 1) in
  let s3 = enc_pair_tstr(s2, 4, 384, 5) in
  check_deny(cwt_eat_verify(s3, 2048, ints_get(s3, 8, 0) - 2048, 1, 1, 1500, 30), 23, 3);

fn chk_24(s:ints) -> ints =
  // Wrong value type for secboot (uint 1 instead of bool)
  let s1 = ints_set(s, 8, 2048) in
  let s2 = cbor_enc_map(cbor_enc_tag(s1, 61), 1) in
  let s3 = enc_pair_uint(s2, 262, 1) in
  check_deny(cwt_eat_verify(s3, 2048, ints_get(s3, 8, 0) - 2048, 1, 1, 1500, 30), 24, 3);

fn chk_25(s:ints) -> ints =
  // Non-boolean simple value for secboot (0xf6 = null)
  let s1 = ints_set(s, 8, 2048) in
  let s2 = cbor_enc_map(cbor_enc_tag(s1, 61), 1) in
  let s3 = cbor_enc_raw_byte(cbor_enc_uint(s2, 262), 246) in
  check_deny(cwt_eat_verify(s3, 2048, ints_get(s3, 8, 0) - 2048, 1, 1, 1500, 30), 25, 25);

// --- Group D: Policy / EAT / Temporal / Tamper Negative (26..40) ---

fn build_missing_one(s:ints, out_buf:int, skip_k:int) -> ints =
  let s0 = ints_set(s, 8, out_buf) in
  let s1 = cbor_enc_map(cbor_enc_tag(s0, 61), 13) in
  let s2 = skip_k == 1 ? s1 : enc_pair_tstr(s1, 1, 256, 25) in
  let s3 = enc_pair_tstr(s2, 2, 416, 11) in
  let s4 = enc_pair_tstr(s3, 3, 288, 16) in
  let s5 = enc_pair_uint(s4, 4, 2000) in
  let s6 = enc_pair_uint(s5, 5, 1000) in
  let s7 = enc_pair_uint(s6, 6, 1200) in
  let s8 = enc_pair_bstr(s7, 7, 448, 8) in
  let s9 = skip_k == 10 ? s8 : enc_pair_bstr(s8, 10, 320, 16) in
  let s10 = enc_pair_bstr(s9, 256, 480, 17) in
  let s11 = enc_pair_bstr(s10, 258, 512, 3) in
  let s12 = skip_k == 262 ? s11 : enc_pair_bool(s11, 262, 1) in
  let s13 = skip_k == 263 ? s12 : enc_pair_uint(s12, 263, 4) in
  let s14 = enc_pair_tstr(s13, 266, 352, 10) in
  let s15 = enc_pair_tstr(s14, 267, 384, 5) in
  ints_set(s15, 47, ints_get(s15, 8, 0) - out_buf);

fn chk_26(s:ints) -> ints =
  let s1 = build_missing_one(s, 2048, 1) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 1500, 30), 26, 10);

fn chk_27(s:ints) -> ints =
  let s1 = build_missing_one(s, 2048, 10) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 1500, 30), 27, 10);

fn chk_28(s:ints) -> ints =
  let s1 = build_missing_one(s, 2048, 262) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 1500, 30), 28, 10);

fn chk_29(s:ints) -> ints =
  let s1 = build_missing_one(s, 2048, 263) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 1500, 30), 29, 10);

fn chk_30(s:ints) -> ints =
  let s1 = build_token(s, 2048, 1, 544, 20, 288, 16, 2000, 1000, 1200, 320, 16, 17, 1, 4) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 1500, 30), 30, 11);

fn chk_31(s:ints) -> ints =
  let s1 = build_token(s, 2048, 1, 256, 25, 576, 15, 2000, 1000, 1200, 320, 16, 17, 1, 4) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 1500, 30), 31, 12);

fn chk_32(s:ints) -> ints =
  // Expired: now=2031 > exp(2000)+skew(30)
  let s1 = build_default_token(s, 2048) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 2031, 30), 32, 13);

fn chk_33(s:ints) -> ints =
  // Not yet valid: now(969)+skew(30) < nbf(1000)
  let s1 = build_default_token(s, 2048) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 969, 30), 33, 14);

fn chk_34(s:ints) -> ints =
  // iat in future: iat(1600) > now(1500)+skew(30)
  let s1 = build_token(s, 2048, 1, 256, 25, 288, 16, 2000, 1000, 1600, 320, 16, 17, 1, 4) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 1500, 30), 34, 15);

fn chk_35(s:ints) -> ints =
  // nonce too short (4 B < 8)
  let s1 = build_token(s, 2048, 1, 256, 25, 288, 16, 2000, 1000, 1200, 640, 4, 17, 1, 4) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 1500, 30), 35, 16);

fn chk_36(s:ints) -> ints =
  // nonce mismatch (16 B wrong bytes)
  let s1 = build_token(s, 2048, 1, 256, 25, 288, 16, 2000, 1000, 1200, 608, 16, 17, 1, 4) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 1500, 30), 36, 17);

fn chk_37(s:ints) -> ints =
  // ueid too short (3 B < 7)
  let s1 = build_token(s, 2048, 1, 256, 25, 288, 16, 2000, 1000, 1200, 320, 16, 3, 1, 4) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 1500, 30), 37, 18);

fn chk_38(s:ints) -> ints =
  // secboot=false in prod mode
  let s1 = build_token(s, 2048, 1, 256, 25, 288, 16, 2000, 1000, 1200, 320, 16, 17, 0, 4) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 1500, 30), 38, 20);

fn chk_39(s:ints) -> ints =
  // dbgstat=0 (debug enabled / bypass attempt) in prod mode
  let s1 = build_token(s, 2048, 1, 256, 25, 288, 16, 2000, 1000, 1200, 320, 16, 17, 1, 0) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 1500, 30), 39, 21);

fn chk_40(s:ints) -> ints =
  // dbgstat=9 (invalid enum)
  let s1 = build_token(s, 2048, 1, 256, 25, 288, 16, 2000, 1000, 1200, 320, 16, 17, 1, 9) in
  check_deny(cwt_eat_verify(s1, 2048, ints_get(s1, 47, 0), 1, 1, 1500, 30), 40, 22);

// --- Aggregation ---

fn sum_step(s:ints, i:int) -> ints =
  let ok = ints_get(s, 4096 + i, 0) == 1 ? 1 : 0 in
  let passed = ints_get(s, 16001, 0) in
  let ff = ints_get(s, 16003, 0) in
  let s1 = ints_set(s, 16001, passed + ok) in
  ok == 0 && ff == 0 ? ints_set(s1, 16003, i + 1) : s1;

fn group_ok_step(s:ints, i:int, start:int, out_reg:int) -> ints =
  ints_get(s, start + i, 0) == 1 ? s : ints_set(s, out_reg, 0);

fn finalize(s:ints) -> ints =
  let s0 = mem_clear(s, 16000, 8) in
  let s1 = iterate(sum_step, 40, s0) in
  let s2 = ints_set(s1, 16002, 40) in
  let s3 = ints_set(ints_set(ints_set(s2, 16004, 1), 16005, 1), 16006, 1) in
  let s4 = iterate(group_ok_step, 8, s3, 4096, 16004) in
  let s5 = iterate(group_ok_step, 6, s4, 4104, 16005) in
  let s6 = iterate(group_ok_step, 26, s5, 4110, 16006) in
  let all_ok = ints_get(s6, 16001, 0) == 40 ? 1 : 0 in
  ints_set(ints_set(s6, 16000, all_ok), 16007, 1129534533);

fn main(s:ints) -> ints =
  let s0 = init_fixtures(s) in
  let s1 = chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s0)))))))) in
  let s2 = chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(s1)))))) in
  let s3 = chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(s2)))))) in
  let s4 = chk_25(chk_24(chk_23(chk_22(chk_21(s3))))) in
  let s5 = chk_30(chk_29(chk_28(chk_27(chk_26(s4))))) in
  let s6 = chk_35(chk_34(chk_33(chk_32(chk_31(s5))))) in
  let s7 = chk_40(chk_39(chk_38(chk_37(chk_36(s6))))) in
  finalize(s7);
