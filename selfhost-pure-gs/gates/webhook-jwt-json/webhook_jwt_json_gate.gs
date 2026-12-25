// selfhost-pure-gs/gates/webhook-jwt-json/webhook_jwt_json_gate.gs
// Standalone end-to-end pure-GS zero-libc gate composing:
//   - std/hkdf.gs        (RFC 5869 HKDF-SHA256 key derivation)
//   - std/jwt_compact.gs (RFC 7519/7515 HS256 compact JWT verify, alg=none rejected)
//   - std/hmac.gs        (RFC 2104 HMAC-SHA256 webhook signature + constant-time eq)
//   - std/json.gs        (strict RFC 8259 streaming validator for JWT & webhook JSON)
//
// Single-region ABI: --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
//
// Input region s[2048..3343] (all values are byte values 0..255 unless noted):
//   s[2048]       : magic 1464486449 ("WJJ1")
//   s[2049]       : ikm_len (0..64)
//   s[2050]       : salt_len (0..64)
//   s[2051]       : info_len (0..64)
//   s[2052]       : jwt_len (1..512)
//   s[2053]       : payload_len (1..512)
//   s[2054]       : wh_sig_len (must be 32)
//   s[2055]       : reserved (must be 0)
//   s[2064..2127] : HKDF IKM
//   s[2128..2191] : HKDF salt
//   s[2192..2255] : HKDF info
//   s[2256..2287] : Expected webhook HMAC-SHA256 tag (32 bytes)
//   s[2320..2831] : Compact HS256 JWT token bytes
//   s[2832..3343] : Webhook JSON payload bytes
//
// Internal / crypto scratch:
//   s[0..2047]    : std/hmac, std/hkdf, std/jwt_compact, std/json tape
//   s[3344..3407] : derived 64-byte OKM (jwt_key=3344..3375, webhook_key=3376..3407)
//   s[3456..3487] : HKDF PRK tmp
//   s[3488..4063] : HKDF Expand scratch (jwt verify uses 3968..3999 & 4064..4066)
//
// Output summary written at s[4000..4008]:
//   s[4000] : ok (1=PASS, 0=FAIL)
//   s[4001] : err_code (0=OK, 1=bad_region, 2=bad_magic, 3=bad_lens,
//                       10=hkdf_fail, 21..27=jwt_fail (20-jwt_err_*),
//                       30=jwt_payload_json_fail, 40=webhook_hmac_fail,
//                       41=webhook_hmac_err, 50=webhook_json_fail)
//   s[4002] : jwt_hdr_b64_len
//   s[4003] : jwt_pay_b64_len
//   s[4004] : json_err_code
//   s[4005] : json_err_pos
//   s[4006] : json_err_line
//   s[4007] : json_err_col
//   s[4008] : step_reached (1=hdr, 2=hkdf, 3=jwt, 4=jwt_json, 5=wh_hmac, 6=wh_json, 7=all_ok)

import std/hkdf
import std/jwt_compact
import std/json

fn wjj_magic() -> int = 1464486449;

fn wjj_out_base() -> int = 4000;

fn wjj_set_out(s:ints, ok:int, code:int, hlen:int, plen:int, jerr:int, jpos:int, jline:int, jcol:int, step:int) -> ints =
  let b = wjj_out_base() in
  let s0 = ints_set(s, b + 0, ok) in
  let s1 = ints_set(s0, b + 1, code) in
  let s2 = ints_set(s1, b + 2, hlen) in
  let s3 = ints_set(s2, b + 3, plen) in
  let s4 = ints_set(s3, b + 4, jerr) in
  let s5 = ints_set(s4, b + 5, jpos) in
  let s6 = ints_set(s5, b + 6, jline) in
  let s7 = ints_set(s6, b + 7, jcol) in
  ints_set(s7, b + 8, step);

fn wjj_fail(s:ints, code:int, step:int) -> ints =
  wjj_set_out(s, 0, code, 0, 0, 0, 0, 0, 0, step);

fn wjj_fail_json(s:ints, code:int, hlen:int, plen:int, step:int) -> ints =
  wjj_set_out(
    s, 0, code, hlen, plen,
    std_json_err_code(s),
    std_json_err_pos(s),
    std_json_err_line(s),
    std_json_err_col(s),
    step
  );

fn wjj_lens_ok(ikm_len:int, salt_len:int, info_len:int, jwt_len:int, pay_len:int, sig_len:int, rsv:int) -> int =
  (ikm_len >= 0 && ikm_len <= 64 &&
   salt_len >= 0 && salt_len <= 64 &&
   info_len >= 0 && info_len <= 64 &&
   jwt_len >= 1 && jwt_len <= 512 &&
   pay_len >= 1 && pay_len <= 512 &&
   sig_len == 32 &&
   rsv == 0) ? 1 : 0;

fn wjj_step_wh(s:ints, jwt_hlen:int, jwt_plen:int, pay_len:int) -> ints =
  // Step 5: verify webhook HMAC-SHA256 using derived webhook_key at s[3376..3407]
  let rm = std_hmac_sha256_run(s, 3376, 32, 2832, pay_len) in
  ints_get(rm, 192, 0) != 1 ? wjj_fail(rm, 41, 5) :
  std_hmac_ct_eq_32(rm, 96, 2256) == 0 ? wjj_fail(rm, 40, 5) :
  // Step 6: strict RFC 8259 validation of webhook JSON payload at s[2832..2832+pay_len-1]
  let rj = std_json_stream_validate_run(rm, 2832, pay_len) in
  std_json_status(rj) != 1 ? wjj_fail_json(rj, 50, jwt_hlen, jwt_plen, 6) :
  wjj_set_out(rj, 1, 0, jwt_hlen, jwt_plen, 0, 0, 0, 0, 7);

fn wjj_step_jwt_payload(s:ints, jwt_hlen:int, jwt_plen:int, pay_len:int) -> ints =
  // Decode JWT payload b64u bytes at s[2320 + jwt_hlen + 1 .. + jwt_plen] into s[1024..]
  let rp = jwt_b64u_dec(s, 2320 + jwt_hlen + 1, jwt_plen) in
  ints_get(rp, 2040, 0) != 1 ? wjj_fail(rp, 27, 4) :
  let p_dec_len = ints_get(rp, 2041, 0) in
  (p_dec_len <= 0 || p_dec_len > 512) ? wjj_fail(rp, 30, 4) :
  let rjp = std_json_stream_validate_run(rp, 1024, p_dec_len) in
  std_json_status(rjp) != 1 ? wjj_fail_json(rjp, 30, jwt_hlen, jwt_plen, 4) :
  wjj_step_wh(rjp, jwt_hlen, jwt_plen, pay_len);

fn webhook_jwt_json_gate_run(s:ints) -> ints =
  ints_len(s) < 4096 ? wjj_fail(s, 1, 0) :
  ints_get(s, 2048, 0) != wjj_magic() ? wjj_fail(s, 2, 1) :
  let ikm_len  = ints_get(s, 2049, -1) in
  let salt_len = ints_get(s, 2050, -1) in
  let info_len = ints_get(s, 2051, -1) in
  let jwt_len  = ints_get(s, 2052, -1) in
  let pay_len  = ints_get(s, 2053, -1) in
  let sig_len  = ints_get(s, 2054, -1) in
  let rsv      = ints_get(s, 2055, -1) in
  wjj_lens_ok(ikm_len, salt_len, info_len, jwt_len, pay_len, sig_len, rsv) == 0 ?
    wjj_fail(s, 3, 1) :
  // Step 2: HKDF-SHA256 -> 64-byte OKM at s[3344..3407]
  //   okm[0..31]  (s[3344..3375]) = JWT HS256 verification key
  //   okm[32..63] (s[3376..3407]) = Webhook HMAC-SHA256 key
  let rh = std_hkdf_sha256_run(s, 2128, salt_len, 2064, ikm_len, 2192, info_len, 3456, 3344, 64) in
  ints_get(rh, 192, 0) != 1 ? wjj_fail(rh, 10, 2) :
  // Step 3: Verify compact HS256 JWT at s[2320..2320+jwt_len-1]
  let rj = jwt_hs256_verify_run(rh, 2320, jwt_len, 3344, 32) in
  ints_get(rj, 192, 0) != 1 ? wjj_fail(rj, 20 - ints_get(rj, 193, -6), 3) :
  let jwt_hlen = ints_get(rj, 194, 0) in
  let jwt_plen = ints_get(rj, 195, 0) in
  // Step 4: Decode & RFC 8259 validate JWT payload JSON, then Steps 5 & 6
  wjj_step_jwt_payload(rj, jwt_hlen, jwt_plen, pay_len);
