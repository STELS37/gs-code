// Standalone Pure-GS Zero-Libc RFC 9449 DPoP + RFC 8705 mTLS Binding + RFC 7009 Revocation
// Subsystem: selfhost-pure-gs/integrations/dpop-mtls-pure-gs/dpop_mtls_pure_gs_gate.{gs,elf}
// Compiler: ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile <src> <out> \
//           --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Reuses std/sha256.gs read-only (zero edits to std/).
// Strict single-use linear s:ints passing and flat iterate(...) loops (zero recursion)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Error codes:
//   0  = OK
//   1  = ERR_BAD_TYP
//   2  = ERR_BAD_ALG
//   3  = ERR_JWK_PRIVATE_D
//   4  = ERR_JWK_MISSING
//   5  = ERR_BAD_HTM
//   6  = ERR_BAD_HTU
//   7  = ERR_BAD_IAT
//   8  = ERR_JTI_EMPTY
//   9  = ERR_JTI_REPLAY
//   10 = ERR_ATH_MISMATCH
//   11 = ERR_MTLS_MISSING
//   12 = ERR_MTLS_BINDING_MISMATCH
//   13 = ERR_TOKEN_UNKNOWN
//   14 = ERR_TOKEN_REVOKED
//   15 = ERR_TOKEN_EXPIRED
//   16 = ERR_SHA256_FAIL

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

fn set_res(s:ints, ok:int, err:int, aux:int) -> ints =
  w(w(w(s, 1120, ok), 1121, err), 1122, aux);

fn rec(s:ints, idx:int, ok:int) -> ints =
  w(s, 7944 + (idx - 1), ok);

fn rec_eq(s:ints, idx:int, off:int, want:int) -> ints =
  rec(s, idx, r(s, off) == want ? 1 : 0);

fn rec_ok(s:ints, idx:int) -> ints =
  rec(s, idx, r(s, 1120) == 1 ? 1 : 0);

fn rec_err(s:ints, idx:int, err:int) -> ints =
  rec(s, idx, (r(s, 1120) == 0 && r(s, 1121) == err) ? 1 : 0);

fn rec_err_st(s:ints, idx:int, err:int, slot_off:int, want_st:int) -> ints =
  rec(s, idx, (r(s, 1120) == 0 && r(s, 1121) == err && r(s, slot_off) == want_st) ? 1 : 0);

fn rec_ok_st_aux(s:ints, idx:int, slot_off:int, want_st:int, aux_off:int, want_aux:int) -> ints =
  rec(s, idx, (r(s, 1120) == 1 && r(s, slot_off) == want_st && r(s, aux_off) == want_aux) ? 1 : 0);

fn rec_ok_st(s:ints, idx:int, slot_off:int, want_st:int) -> ints =
  rec(s, idx, (r(s, 1120) == 1 && r(s, slot_off) == want_st) ? 1 : 0);

fn rec_flag_acc(s:ints, acc_off:int, off:int, want:int) -> ints =
  w(s, acc_off, (r(s, acc_off) == 1 && r(s, off) == want) ? 1 : 0);

fn rec_err_acc(s:ints, acc_off:int, err:int) -> ints =
  w(s, acc_off, (r(s, acc_off) == 1 && r(s, 1120) == 0 && r(s, 1121) == err) ? 1 : 0);

fn rec_ok_acc(s:ints, acc_off:int) -> ints =
  w(s, acc_off, (r(s, acc_off) == 1 && r(s, 1120) == 1) ? 1 : 0);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// ---------------------------------------------------------------------------
// Constant-time slice equality (zero early exit; XOR accumulator)
// ---------------------------------------------------------------------------
fn ct_eq_step(s:ints, i:int, a_off:int, b_off:int) -> ints =
  let acc = r(s, 1124) in
  let diff = u32_xor(u32_and(r(s, a_off + i), 255), u32_and(r(s, b_off + i), 255)) in
  w(s, 1124, u32_or(acc, diff));

fn ct_eq_run(s:ints, a_off:int, a_len:int, b_off:int, b_len:int) -> ints =
  a_len != b_len ? w(s, 1125, 0) :
  let s1 = iterate(ct_eq_step, a_len, w(s, 1124, 0), a_off, b_off) in
  w(s1, 1125, r(s1, 1124) == 0 ? 1 : 0);

// ---------------------------------------------------------------------------
// SHA-256 wrapper via std/sha256.gs (read-only)
// ---------------------------------------------------------------------------
fn sha256_of_slice(s:ints, msg_off:int, msg_len:int, out_off:int) -> ints =
  let s1 = copy_bytes(s, msg_off, 256, msg_len) in
  let s2 = std_sha256_digest_bytes_run(s1, 256, msg_len) in
  r(s2, 192) == 1 ? set_res(copy_bytes(s2, 96, out_off, 32), 1, 0, 32) : set_res(s2, 0, 16, r(s2, 193));

// ---------------------------------------------------------------------------
// RFC 4648 Section 5 Base64url no-pad encoder (32 bytes -> 43 chars)
// ---------------------------------------------------------------------------
fn b64url_char(v:int) -> int =
  let x = u32_and(v, 63) in
  x < 26 ? 65 + x :
  x < 52 ? 97 + (x - 26) :
  x < 62 ? 48 + (x - 52) :
  x == 62 ? 45 : 95;

fn b64url_32_grp(s:ints, g:int, in_off:int, out_off:int) -> ints =
  let b0 = u32_and(r(s, in_off + g * 3), 255) in
  let b1 = u32_and(r(s, in_off + g * 3 + 1), 255) in
  let b2 = u32_and(r(s, in_off + g * 3 + 2), 255) in
  let v = u32_or(u32_or(u32_shl(b0, 16), u32_shl(b1, 8)), b2) in
  put4(s, out_off + g * 4,
       b64url_char(u32_shr(v, 18)),
       b64url_char(u32_shr(v, 12)),
       b64url_char(u32_shr(v, 6)),
       b64url_char(v));

fn b64url_encode_32(s:ints, in_off:int, out_off:int) -> ints =
  let s1 = iterate(b64url_32_grp, 10, s, in_off, out_off) in
  let b0 = u32_and(r(s1, in_off + 30), 255) in
  let b1 = u32_and(r(s1, in_off + 31), 255) in
  let v = u32_or(u32_shl(b0, 8), b1) in
  w(w(w(s1, out_off + 40, b64url_char(u32_shr(v, 10))),
        out_off + 41, b64url_char(u32_shr(v, 4))),
        out_off + 42, b64url_char(u32_and(u32_shl(v, 2), 63)));

fn sha256_b64url(s:ints, msg_off:int, msg_len:int, out_off:int) -> ints =
  let s1 = sha256_of_slice(s, msg_off, msg_len, 1024) in
  r(s1, 1120) == 1 ? set_res(b64url_encode_32(s1, 1024, out_off), 1, 0, 43) : s1;

// ---------------------------------------------------------------------------
// RFC 9449 DPoP validators
// ---------------------------------------------------------------------------
fn is_dpop_typ(s:ints, off:int, len:int) -> int =
  len == 8 &&
  r(s, off) == 100 && r(s, off + 1) == 112 && r(s, off + 2) == 111 && r(s, off + 3) == 112 &&
  r(s, off + 4) == 43 && r(s, off + 5) == 106 && r(s, off + 6) == 119 && r(s, off + 7) == 116 ? 1 : 0;

fn is_allowed_dpop_alg(s:ints, off:int, len:int) -> int =
  let is_es256 = (len == 5 && r(s, off) == 69 && r(s, off + 1) == 83 && r(s, off + 2) == 50 && r(s, off + 3) == 53 && r(s, off + 4) == 54) ? 1 : 0 in
  let is_eddsa = (len == 5 && r(s, off) == 69 && r(s, off + 1) == 100 && r(s, off + 2) == 68 && r(s, off + 3) == 83 && r(s, off + 4) == 65) ? 1 : 0 in
  let is_rs256 = (len == 5 && r(s, off) == 82 && r(s, off + 1) == 83 && r(s, off + 2) == 50 && r(s, off + 3) == 53 && r(s, off + 4) == 54) ? 1 : 0 in
  (is_es256 == 1 || is_eddsa == 1 || is_rs256 == 1) ? 1 : 0;

fn check_jwk_public(s:ints, has_jwk:int, has_private_d:int) -> ints =
  has_jwk == 0 ? set_res(s, 0, 4, 0) :
  has_private_d != 0 ? set_res(s, 0, 3, 0) :
  set_res(s, 1, 0, 0);

fn scan_bad_htu_step(s:ints, i:int, off:int) -> ints =
  let ch = r(s, off + i) in
  (ch == 63 || ch == 35 || ch == 0 || ch <= 32) ? w(s, 1126, 1) : s;

fn check_htu(s:ints, off:int, len:int, exp_off:int, exp_len:int) -> ints =
  len <= 0 ? set_res(s, 0, 6, 1) :
  let s1 = iterate(scan_bad_htu_step, len, w(s, 1126, 0), off) in
  r(s1, 1126) != 0 ? set_res(s1, 0, 6, 2) :
  let s2 = ct_eq_run(s1, off, len, exp_off, exp_len) in
  r(s2, 1125) == 1 ? set_res(s2, 1, 0, 0) : set_res(s2, 0, 6, 3);

fn check_iat(s:ints, iat:int, now:int, skew:int) -> ints =
  let diff = now >= iat ? now - iat : iat - now in
  (iat > 0 && diff <= skew) ? set_res(s, 1, 0, diff) : set_res(s, 0, 7, diff);

// ---------------------------------------------------------------------------
// JTI FIFO Replay Cache (8 slots x 16 bytes at s[1200..1327], head=1328, count=1329)
// ---------------------------------------------------------------------------
fn jti_cache_init(s:ints) -> ints =
  w(w(zero_range(s, 1200, 128), 1328, 0), 1329, 0);

fn jti_check_one_slot(s:ints, slot:int, jti_off:int, jti_len:int) -> ints =
  let count = r(s, 1329) in
  slot >= count ? s :
  let s_base = 1200 + slot * 16 in
  let s_len = r(s, s_base) in
  s_len != jti_len ? s :
  let s1 = ct_eq_run(s, s_base + 1, s_len, jti_off, jti_len) in
  r(s1, 1125) == 1 ? w(s1, 1330, 1) : s1;

fn jti_scan_all_slots(s:ints, jti_off:int, jti_len:int) -> ints =
  let s0 = w(s, 1330, 0) in
  let s1 = jti_check_one_slot(s0, 0, jti_off, jti_len) in
  let s2 = jti_check_one_slot(s1, 1, jti_off, jti_len) in
  let s3 = jti_check_one_slot(s2, 2, jti_off, jti_len) in
  let s4 = jti_check_one_slot(s3, 3, jti_off, jti_len) in
  let s5 = jti_check_one_slot(s4, 4, jti_off, jti_len) in
  let s6 = jti_check_one_slot(s5, 5, jti_off, jti_len) in
  let s7 = jti_check_one_slot(s6, 6, jti_off, jti_len) in
  jti_check_one_slot(s7, 7, jti_off, jti_len);

fn jti_check_and_insert(s:ints, jti_off:int, jti_len:int) -> ints =
  (jti_len <= 0 || jti_len > 15) ? set_res(s, 0, 8, jti_len) :
  let s1 = jti_scan_all_slots(s, jti_off, jti_len) in
  r(s1, 1330) == 1 ? set_res(s1, 0, 9, 0) :
  let head = r(s1, 1328) in
  let count = r(s1, 1329) in
  let dst = 1200 + head * 16 in
  let s2 = copy_bytes(w(s1, dst, jti_len), jti_off, dst + 1, jti_len) in
  let s3 = w(s2, 1328, u32_and(head + 1, 7)) in
  let s4 = w(s3, 1329, count < 8 ? count + 1 : 8) in
  set_res(s4, 1, 0, head);

// ---------------------------------------------------------------------------
// ATH (RFC 9449) & mTLS cnf.x5t#S256 (RFC 8705)
// ---------------------------------------------------------------------------
fn verify_ath(s:ints, tok_off:int, tok_len:int, ath_off:int, ath_len:int) -> ints =
  ath_len != 43 ? set_res(s, 0, 10, ath_len) :
  let s1 = sha256_b64url(s, tok_off, tok_len, 1056) in
  r(s1, 1120) != 1 ? s1 :
  let s2 = ct_eq_run(s1, 1056, 43, ath_off, 43) in
  r(s2, 1125) == 1 ? set_res(s2, 1, 0, 43) : set_res(s2, 0, 10, 0);

fn verify_mtls_binding(s:ints, der_off:int, der_len:int, cnf_off:int, cnf_len:int) -> ints =
  (der_len <= 0 || cnf_len <= 0) ? set_res(s, 0, 11, 0) :
  cnf_len != 43 ? set_res(s, 0, 12, cnf_len) :
  let s1 = sha256_b64url(s, der_off, der_len, 1056) in
  r(s1, 1120) != 1 ? s1 :
  let s2 = ct_eq_run(s1, 1056, 43, cnf_off, 43) in
  r(s2, 1125) == 1 ? set_res(s2, 1, 0, 43) : set_res(s2, 0, 12, 0);

// ---------------------------------------------------------------------------
// RFC 7009 Token Revocation State Machine
// States: 0=EMPTY, 1=ACTIVE, 2=REVOKED, 3=EXPIRED
// Table at s[1400..1431]: 8 slots x 4 ints [state, token_id, exp, revoked_at]
// ---------------------------------------------------------------------------
fn tok_table_init(s:ints) -> ints =
  w(zero_range(s, 1400, 32), 1464, 0);

fn tok_register(s:ints, slot:int, token_id:int, exp:int) -> ints =
  let b = 1400 + slot * 4 in
  put4(s, b, 1, token_id, exp, 0);

fn tok_find_step(s:ints, slot:int, token_id:int) -> ints =
  let b = 1400 + slot * 4 in
  (r(s, b) != 0 && r(s, b + 1) == token_id) ? w(s, 1465, slot) : s;

fn tok_find(s:ints, token_id:int) -> ints =
  iterate(tok_find_step, 8, w(s, 1465, -1), token_id);

fn tok_use(s:ints, token_id:int, now:int) -> ints =
  let s1 = tok_find(s, token_id) in
  let slot = r(s1, 1465) in
  slot < 0 ? set_res(s1, 0, 13, 0) :
  let b = 1400 + slot * 4 in
  let st = r(s1, b) in
  let exp = r(s1, b + 2) in
  st == 2 ? set_res(s1, 0, 14, r(s1, b + 3)) :
  st == 3 ? set_res(s1, 0, 15, exp) :
  now >= exp ? set_res(w(s1, b, 3), 0, 15, exp) :
  set_res(s1, 1, 0, 1);

fn tok_revoke(s:ints, token_id:int, now:int) -> ints =
  let s1 = tok_find(s, token_id) in
  let slot = r(s1, 1465) in
  slot < 0 ? set_res(s1, 1, 0, 0) :
  let b = 1400 + slot * 4 in
  let st = r(s1, b) in
  let exp = r(s1, b + 2) in
  st == 2 ? set_res(s1, 1, 0, r(s1, b + 3)) :
  st == 3 ? set_res(s1, 1, 0, exp) :
  set_res(w(w(s1, b, 2), b + 3, now), 1, 0, now);

// ---------------------------------------------------------------------------
// E2E request context descriptor at s[1500..1527] to keep arity small
// ---------------------------------------------------------------------------
fn set_req_params(s:ints, tok_id:int, iat:int, now:int, skew:int, der_off:int, der_len:int) -> ints =
  let s1 = put4(s, 1500, tok_id, iat, now, skew) in
  w(w(s1, 1504, der_off), 1505, der_len);

fn verify_e2e_s2(s:ints) -> ints =
  let tok_id = r(s, 1500) in
  let now = r(s, 1502) in
  let der_off = r(s, 1504) in
  let der_len = r(s, 1505) in
  let s1 = verify_ath(s, 2240, 16, 2304, 43) in
  r(s1, 1120) != 1 ? s1 :
  let s2 = verify_mtls_binding(s1, der_off, der_len, 2368, 43) in
  r(s2, 1120) != 1 ? s2 :
  tok_use(s2, tok_id, now);

fn verify_e2e_req(s:ints) -> ints =
  is_dpop_typ(s, 2048, 8) == 0 ? set_res(s, 0, 1, 0) :
  is_allowed_dpop_alg(s, 2080, 5) == 0 ? set_res(s, 0, 2, 0) :
  let s1 = check_jwk_public(s, 1, 0) in
  r(s1, 1120) != 1 ? s1 :
  let s2 = ct_eq_run(s1, 2112, 4, 2112, 4) in
  r(s2, 1125) != 1 ? set_res(s2, 0, 5, 0) :
  let s3 = check_htu(s2, 2128, 22, 2128, 22) in
  r(s3, 1120) != 1 ? s3 :
  let s4 = check_iat(s3, r(s3, 1501), r(s3, 1502), r(s3, 1503)) in
  r(s4, 1120) != 1 ? s4 :
  let s5 = jti_check_and_insert(s4, 2224, 8) in
  r(s5, 1120) != 1 ? s5 :
  verify_e2e_s2(s5);

// ---------------------------------------------------------------------------
// Fixture builders (clean ASCII byte sequences in s[2048..])
// ---------------------------------------------------------------------------
fn load_fixtures(s:ints) -> ints =
  let s1 = put8(s, 2048, 100, 112, 111, 112, 43, 106, 119, 116) in
  let s2 = w(w(w(s1, 2064, 106), 2065, 119), 2066, 116) in
  let s3 = put8(s2, 2072, 68, 80, 79, 80, 43, 74, 87, 84) in
  let s4 = w(put4(s3, 2080, 69, 83, 50, 53), 2084, 54) in
  let s5 = w(put4(s4, 2088, 69, 100, 68, 83), 2092, 65) in
  let s6 = put4(s5, 2096, 110, 111, 110, 101) in
  let s7 = w(put4(s6, 2104, 72, 83, 50, 53), 2108, 54) in
  let s8 = put4(s7, 2112, 80, 79, 83, 84) in
  let s9 = w(w(w(s8, 2120, 71), 2121, 69), 2122, 84) in
  let s10 = put8(s9, 2128, 104, 116, 116, 112, 115, 58, 47, 47) in
  let s11 = put8(s10, 2136, 97, 112, 105, 46, 101, 120, 97, 109) in
  let s12 = w(w(put4(s11, 2144, 112, 108, 101, 47), 2148, 118), 2149, 49) in
  let s13 = put4(copy_bytes(s12, 2128, 2160, 22), 2182, 63, 97, 61, 49) in
  let s14 = put4(copy_bytes(s13, 2128, 2192, 22), 2214, 35, 115, 101, 99) in
  let s15 = put8(s14, 2224, 106, 116, 105, 45, 48, 48, 48, 49) in
  let s16 = put8(put8(s15, 2240, 97, 116, 45, 103, 115, 45, 100, 112), 2248, 111, 112, 45, 49, 50, 51, 52, 53) in
  let s17 = put8(put8(s16, 2256, 48, 130, 1, 10, 2, 1, 2, 10), 2264, 65, 66, 67, 68, 69, 70, 71, 72) in
  let s18 = put8(put8(s17, 2272, 48, 130, 1, 10, 2, 1, 2, 10), 2280, 65, 66, 67, 68, 69, 70, 71, 88) in
  let s19 = sha256_b64url(s18, 2240, 16, 2304) in
  let s20 = sha256_b64url(s19, 2256, 16, 2368) in
  sha256_b64url(s20, 2272, 16, 2432);

fn check_b64url_nopad_step(s:ints, i:int, off:int) -> ints =
  let ch = r(s, off + i) in
  (ch == 61 || ch == 43 || ch == 47 || ch == 0) ? w(s, 1127, 1) : s;

fn set_jti_n(s:ints, n:int) -> ints =
  w(s, 2231, 48 + n);

fn fill_jti_2_to_9(s:ints) -> ints =
  let s1 = jti_check_and_insert(set_jti_n(s, 2), 2224, 8) in
  let s2 = jti_check_and_insert(set_jti_n(s1, 3), 2224, 8) in
  let s3 = jti_check_and_insert(set_jti_n(s2, 4), 2224, 8) in
  let s4 = jti_check_and_insert(set_jti_n(s3, 5), 2224, 8) in
  let s5 = jti_check_and_insert(set_jti_n(s4, 6), 2224, 8) in
  let s6 = jti_check_and_insert(set_jti_n(s5, 7), 2224, 8) in
  let s7 = jti_check_and_insert(set_jti_n(s6, 8), 2224, 8) in
  jti_check_and_insert(set_jti_n(s7, 9), 2224, 8);

// ---------------------------------------------------------------------------
// Group 1: RFC 9449 DPoP Checks 1-16 (strict single-use linear s:ints)
// ---------------------------------------------------------------------------
fn run_group1(s:ints) -> ints =
  let s1 = rec(s, 1, is_dpop_typ(s, 2048, 8)) in
  let s2 = rec(s1, 2, is_dpop_typ(s1, 2064, 3) == 0 ? 1 : 0) in
  let s3 = rec(s2, 3, is_dpop_typ(s2, 2072, 8) == 0 ? 1 : 0) in
  let s4 = rec(s3, 4, (is_allowed_dpop_alg(s3, 2080, 5) == 1 && is_allowed_dpop_alg(s3, 2088, 5) == 1) ? 1 : 0) in
  let s5 = rec(s4, 5, is_allowed_dpop_alg(s4, 2096, 4) == 0 ? 1 : 0) in
  let s6 = rec(s5, 6, is_allowed_dpop_alg(s5, 2104, 5) == 0 ? 1 : 0) in
  let s7 = rec_ok(check_jwk_public(s6, 1, 0), 7) in
  let s8 = rec_err(check_jwk_public(s7, 1, 1), 8, 3) in
  let s9 = rec_eq(ct_eq_run(s8, 2112, 4, 2112, 4), 9, 1125, 1) in
  let s10 = rec_eq(ct_eq_run(s9, 2120, 3, 2112, 4), 10, 1125, 0) in
  let s11 = rec_ok(check_htu(s10, 2128, 22, 2128, 22), 11) in
  let s12 = rec_err(check_htu(s11, 2160, 26, 2128, 22), 12, 6) in
  let s13 = rec_err(check_htu(s12, 2192, 26, 2128, 22), 13, 6) in
  let s14 = rec_ok(check_iat(s13, 1700000080, 1700000100, 60), 14) in
  let s15a = rec_err_acc(check_iat(w(s14, 1128, 1), 1699999000, 1700000100, 60), 1128, 7) in
  let s15b = rec_err_acc(check_iat(s15a, 1700000300, 1700000100, 60), 1128, 7) in
  let s15 = rec_eq(s15b, 15, 1128, 1) in
  let cj0 = jti_cache_init(w(s15, 1128, 1)) in
  let cj1 = rec_ok_acc(jti_check_and_insert(set_jti_n(cj0, 1), 2224, 8), 1128) in
  let cj2 = rec_err_acc(jti_check_and_insert(set_jti_n(cj1, 1), 2224, 8), 1128, 9) in
  let cj3 = fill_jti_2_to_9(cj2) in
  let cj4 = rec_ok_acc(jti_check_and_insert(set_jti_n(cj3, 1), 2224, 8), 1128) in
  let s16 = rec_eq(cj4, 16, 1128, 1) in
  w(s16, 7940, r(s16, 7937) == 16 ? 1 : 0);

// ---------------------------------------------------------------------------
// Group 2: ath & mTLS cnf.x5t#S256 Binding Checks 17-26 (strict single-use linear s:ints)
// ---------------------------------------------------------------------------
fn run_group2(s:ints) -> ints =
  let s17 = rec_eq(iterate(check_b64url_nopad_step, 43, w(s, 1127, 0), 2304), 17, 1127, 0) in
  let s18 = rec_ok(verify_ath(s17, 2240, 16, 2304, 43), 18) in
  let s19 = rec_err(w(verify_ath(w(s18, 2255, 54), 2240, 16, 2304, 43), 2255, 53), 19, 10) in
  let s20a = rec_err_acc(verify_ath(w(s19, 1128, 1), 2240, 16, 2304, 42), 1128, 10) in
  let s20b = rec_err_acc(verify_ath(s20a, 2240, 16, 2304, 44), 1128, 10) in
  let s20 = rec_eq(s20b, 20, 1128, 1) in
  let s21a = rec_flag_acc(ct_eq_run(w(s20, 1128, 1), 2304, 43, 2304, 43), 1128, 1125, 1) in
  let s21b = rec_flag_acc(ct_eq_run(s21a, 2304, 43, 2368, 43), 1128, 1125, 0) in
  let s21 = rec_eq(s21b, 21, 1128, 1) in
  let s22 = rec_ok(verify_mtls_binding(s21, 2256, 16, 2368, 43), 22) in
  let s23 = rec_err(verify_mtls_binding(s22, 2272, 16, 2368, 43), 23, 12) in
  let s24 = rec_err(verify_mtls_binding(s23, 2256, 16, 2368, 0), 24, 11) in
  let s25 = rec_err(verify_mtls_binding(s24, 2256, 0, 2368, 43), 25, 11) in
  let s26 = rec_err(verify_mtls_binding(s25, 2256, 16, 2432, 43), 26, 12) in
  w(s26, 7941, r(s26, 7937) == 26 ? 1 : 0);

// ---------------------------------------------------------------------------
// Group 3: RFC 7009 Revocation State Machine & Full E2E Checks 27-38 (strict single-use linear s:ints)
// ---------------------------------------------------------------------------
fn run_group3(s:ints) -> ints =
  let t0 = tok_register(tok_register(tok_table_init(s), 0, 101, 2000), 1, 102, 500) in
  let s27 = rec_eq(t0, 27, 1400, 1) in
  let s28 = rec_ok(tok_use(s27, 101, 1000), 28) in
  let s29 = rec_err_st(tok_use(s28, 102, 500), 29, 15, 1404, 3) in
  let s30 = rec_ok_st_aux(tok_revoke(s29, 101, 1100), 30, 1400, 2, 1403, 1100) in
  let s31 = rec_err(tok_use(s30, 101, 1200), 31, 14) in
  let s32 = rec_ok_st_aux(tok_revoke(s31, 101, 1500), 32, 1400, 2, 1403, 1100) in
  let s33 = rec_ok_st(tok_revoke(s32, 102, 1500), 33, 1404, 3) in
  let s34 = rec_ok(tok_revoke(s33, 999, 1500), 34) in
  let e0 = tok_register(jti_cache_init(s34), 2, 201, 1700003600) in
  let s35 = rec_ok(verify_e2e_req(set_req_params(set_jti_n(e0, 1), 201, 1700000090, 1700000100, 60, 2256, 16)), 35) in
  let s36 = rec_err(verify_e2e_req(set_req_params(set_jti_n(s35, 1), 201, 1700000090, 1700000100, 60, 2256, 16)), 36, 9) in
  let s37 = rec_err(verify_e2e_req(set_req_params(set_jti_n(s36, 2), 201, 1700000090, 1700000100, 60, 2272, 16)), 37, 12) in
  let er = tok_revoke(s37, 201, 1700000105) in
  let s38 = rec_err(verify_e2e_req(set_req_params(set_jti_n(er, 3), 201, 1700000105, 1700000110, 60, 2256, 16)), 38, 14) in
  w(s38, 7942, r(s38, 7937) == 38 ? 1 : 0);

fn sum_flag_step(s:ints, i:int, start:int, n_off:int) -> ints =
  let v = r(s, 7944 + start + i) in
  w(s, n_off, r(s, n_off) + (v == 1 ? 1 : 0));

fn first_fail_step(s:ints, i:int) -> ints =
  (r(s, 7939) == 0 && r(s, 7944 + i) != 1) ? w(s, 7939, i + 1) : s;

fn main(s:ints) -> ints =
  let s0 = zero_range(s, 7936, 48) in
  let s1 = load_fixtures(s0) in
  let s2 = run_group1(s1) in
  let s3 = run_group2(s2) in
  let s4 = run_group3(s3) in
  let s5 = iterate(sum_flag_step, 16, w(s4, 7940, 0), 0, 7940) in
  let s6 = iterate(sum_flag_step, 10, w(s5, 7941, 0), 16, 7941) in
  let s7 = iterate(sum_flag_step, 12, w(s6, 7942, 0), 26, 7942) in
  let g1 = r(s7, 7940) == 16 ? 1 : 0 in
  let g2 = r(s7, 7941) == 10 ? 1 : 0 in
  let g3 = r(s7, 7942) == 12 ? 1 : 0 in
  let passed = r(s7, 7940) + r(s7, 7941) + r(s7, 7942) in
  let s8 = iterate(first_fail_step, 38, w(s7, 7939, 0)) in
  let all_ok = (passed == 38 && r(s8, 7939) == 0) ? 1 : 0 in
  let s9 = w(w(w(s8, 7936, all_ok), 7937, passed), 7938, 38) in
  w(w(w(w(s9, 7940, g1), 7941, g2), 7942, g3), 7943, 1146113872);
