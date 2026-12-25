// std/jwt_compact.gs — RFC 7519/7515 Compact JWS/JWT Engine (Pure-GS, zero-libc)
// Preserves all existing scalar layout/alg/time validators and adds real byte-stream
// HS256 compact encode & verify reusing std/hmac and std/base64.
//
// Region ABI (>= 4096 i32 words):
//   s[0..2047] : scratch window shared by std/base64, std/hmac, std/sha256
//                Outputs written on return:
//                  s[192] = ok (1=success, 0=error)
//                  s[193] = err_code (0=jwt_ok, negative jwt_err_* on failure)
//                  s[194] = out_len (encode) or hdr_b64_len (verify)
//                  s[195] = pay_b64_len (verify)
//   s[2048..]  : caller-owned input/output buffers (never clobbered except target out_off)
//   s[3968..4095] : internal scratch for verify (decoded sig at 3968..3999, dot state at 4064..4066)
import std/hmac
import std/base64

fn jwt_max_token_len() -> int = 8192;
fn jwt_alg_none() -> int = 0;
fn jwt_alg_hs256() -> int = 1;
fn jwt_alg_eddsa() -> int = 2;
fn jwt_alg_es256() -> int = 3;

fn jwt_ok() -> int = 0;
fn jwt_err_dots() -> int = -1;
fn jwt_err_empty() -> int = -2;
fn jwt_err_len() -> int = -3;
fn jwt_err_alg() -> int = -4;
fn jwt_err_exp() -> int = -5;
fn jwt_err_sig() -> int = -6;
fn jwt_err_b64() -> int = -7;
fn jwt_err_json() -> int = -8;

fn jwt_validate_layout(dot_count: int, hdr_len: int, pay_len: int, sig_len: int, alg: int) -> int =
  dot_count != 2 ? jwt_err_dots() :
  (hdr_len <= 0 || pay_len <= 0 || sig_len <= 0 ? jwt_err_empty() :
  (hdr_len + pay_len + sig_len + 2 > jwt_max_token_len() ? jwt_err_len() :
  (alg != jwt_alg_hs256() && alg != jwt_alg_eddsa() && alg != jwt_alg_es256() ? jwt_err_alg() : jwt_ok())));

fn jwt_check_time(now_s: int, nbf_s: int, exp_s: int, skew_s: int) -> int =
  skew_s < 0 || skew_s > 300 ? jwt_err_exp() :
  (now_s + skew_s < nbf_s ? jwt_err_exp() :
  (now_s - skew_s >= exp_s ? jwt_err_exp() : jwt_ok()));

// ---- Byte-stream RFC 7519/7515 HS256 Encode & Verify ----

fn jwt_fail(s:ints, err:int) -> ints =
  ints_set(ints_set(ints_set(s, 192, 0), 193, err), 194, 0);

fn jwt_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0));

// Base64url-encode (no padding) bytes at s[src..src+len-1] into s[dst..].
// On success: s[2040]=1, s[2041]=enc_len.
fn jwt_b64u_enc(s:ints, src:int, len:int, dst:int) -> ints =
  let c = iterate(jwt_copy_step, len, s, src, 0) in
  let r = std_base64_run(c, 1, len, 1) in
  ints_get(r, 2040, 0) != 1 ? r :
  let elen = ints_get(r, 2041, 0) in
  iterate(jwt_copy_step, elen, r, 1024, dst);

// Base64url-decode (unpadded) bytes at s[src..src+len-1] into s[1024..].
// On success: s[2040]=1, s[2041]=dec_len.
fn jwt_b64u_dec(s:ints, src:int, len:int) -> ints =
  let c = iterate(jwt_copy_step, len, s, src, 0) in
  std_base64_run(c, 3, len, 1);

// Encode compact HS256 JWT: b64u(hdr) || "." || b64u(pay) || "." || b64u(HMAC-SHA256(key, signing_input))
// Writes token bytes to s[out_off .. out_off + total_len - 1].
// Sets s[192]=1, s[193]=0, s[194]=total_len.
fn jwt_hs256_encode_run(s:ints, hdr_off:int, hdr_len:int, pay_off:int, pay_len:int, key_off:int, key_len:int, out_off:int) -> ints =
  ints_len(s) < 4096 ? jwt_fail(s, jwt_err_len()) :
  (hdr_len <= 0 || pay_len <= 0 || hdr_len > 300 || pay_len > 500 || key_len < 0 || key_len > 512) ?
    jwt_fail(s, jwt_err_empty()) :
  (hdr_off < 2048 || pay_off < 2048 || key_off < 2048 || out_off < 2048) ? jwt_fail(s, jwt_err_len()) :
  (out_off + 1024 > 3968) ? jwt_fail(s, jwt_err_len()) :
  let r0 = jwt_b64u_enc(s, hdr_off, hdr_len, out_off) in
  ints_get(r0, 2040, 0) != 1 ? jwt_fail(r0, jwt_err_b64()) :
  let h_b64 = ints_get(r0, 2041, 0) in
  let r1 = ints_set(r0, out_off + h_b64, 46) in
  let r2 = jwt_b64u_enc(r1, pay_off, pay_len, out_off + h_b64 + 1) in
  ints_get(r2, 2040, 0) != 1 ? jwt_fail(r2, jwt_err_b64()) :
  let p_b64 = ints_get(r2, 2041, 0) in
  let si_len = h_b64 + 1 + p_b64 in
  let r3 = std_hmac_sha256_run(r2, key_off, key_len, out_off, si_len) in
  ints_get(r3, 192, 0) != 1 ? jwt_fail(r3, jwt_err_sig()) :
  let r4 = ints_set(r3, out_off + si_len, 46) in
  let r5 = jwt_b64u_enc(r4, 96, 32, out_off + si_len + 1) in
  ints_get(r5, 2040, 0) != 1 ? jwt_fail(r5, jwt_err_b64()) :
  let s_b64 = ints_get(r5, 2041, 0) in
  let total = si_len + 1 + s_b64 in
  ints_set(ints_set(ints_set(r5, 192, 1), 193, jwt_ok()), 194, total);

// Dot scanner state in s[4064]=dot_count, s[4065]=dot1, s[4066]=dot2
fn jwt_scan_dot_step(s:ints, i:int, tok_off:int) -> ints =
  ints_get(s, tok_off + i, 0) != 46 ? s :
  let dc = ints_get(s, 4064, 0) in
  dc == 0 ? ints_set(ints_set(s, 4064, 1), 4065, i) :
  dc == 1 ? ints_set(ints_set(s, 4064, 2), 4066, i) :
  ints_set(s, 4064, dc + 1);

// Check whether decoded header bytes at s[1024..1024+len-1] contain `"alg":"HS256"` (skipping whitespace around `:`).
// Simple exact substring scan for `"HS256"` paired with `"alg"`: fails closed if `"none"` or no HS256.
fn jwt_match_at(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> int =
  (ints_get(s, off, -1) == c0 && ints_get(s, off + 1, -1) == c1 &&
   ints_get(s, off + 2, -1) == c2 && ints_get(s, off + 3, -1) == c3 &&
   ints_get(s, off + 4, -1) == c4) ? 1 : 0;

fn jwt_scan_hdr_alg_step(acc:int, i:int, s:ints, base:int, len:int) -> int =
  // acc bit 0 = saw "alg", bit 1 = saw "HS256", bit 2 = saw "none"
  let a1 = (i + 5 <= len && jwt_match_at(s, base + i, 34, 97, 108, 103, 34) == 1) ? u32_or(acc, 1) : acc in
  let a2 = (i + 7 <= len && ints_get(s, base + i, -1) == 34 &&
            jwt_match_at(s, base + i + 1, 72, 83, 50, 53, 54) == 1 &&
            ints_get(s, base + i + 6, -1) == 34) ? u32_or(a1, 2) : a1 in
  (i + 6 <= len && ints_get(s, base + i, -1) == 34 &&
   jwt_match_at(s, base + i + 1, 110, 111, 110, 101, 34) == 1) ? u32_or(a2, 4) : a2;

fn jwt_hdr_hs256_ok(s:ints, base:int, len:int) -> int =
  len < 13 ? 0 :
  let flags = iterate(jwt_scan_hdr_alg_step, len, 0, s, base, len) in
  (u32_and(flags, 4) == 0 && u32_and(flags, 3) == 3) ? 1 : 0;

// Verify compact HS256 JWT at s[tok_off .. tok_off + tok_len - 1] with key at s[key_off .. key_off + key_len - 1].
// On success: s[192]=1, s[193]=0 (jwt_ok), s[194]=hdr_b64_len, s[195]=pay_b64_len.
// On failure: s[192]=0, s[193]=negative jwt_err_*.
fn jwt_hs256_verify_run(s:ints, tok_off:int, tok_len:int, key_off:int, key_len:int) -> ints =
  ints_len(s) < 4096 ? jwt_fail(s, jwt_err_len()) :
  (tok_len <= 0 || tok_len > 1024 || key_len < 0 || key_len > 512) ? jwt_fail(s, jwt_err_len()) :
  (tok_off < 2048 || tok_off + tok_len > 3968) ? jwt_fail(s, jwt_err_len()) :
  (key_off < 2048 || key_off + key_len > 3968) ? jwt_fail(s, jwt_err_len()) :
  let d0 = ints_set(ints_set(ints_set(s, 4064, 0), 4065, -1), 4066, -1) in
  let d1 = iterate(jwt_scan_dot_step, tok_len, d0, tok_off) in
  let dc = ints_get(d1, 4064, 0) in
  let dot1 = ints_get(d1, 4065, -1) in
  let dot2 = ints_get(d1, 4066, -1) in
  dc != 2 ? jwt_fail(d1, jwt_err_dots()) :
  let h_len = dot1 in
  let p_len = dot2 - dot1 - 1 in
  let s_len = tok_len - dot2 - 1 in
  (h_len <= 0 || p_len <= 0 || s_len <= 0) ? jwt_fail(d1, jwt_err_empty()) :
  // Decode signature into s[1024..1055], copy to s[3968..3999]
  let rs = jwt_b64u_dec(d1, tok_off + dot2 + 1, s_len) in
  (ints_get(rs, 2040, 0) != 1 || ints_get(rs, 2041, 0) != 32) ? jwt_fail(rs, jwt_err_b64()) :
  let rs1 = iterate(jwt_copy_step, 32, rs, 1024, 3968) in
  // Decode header into s[1024..] and verify alg == HS256 (reject alg == none)
  let rh = jwt_b64u_dec(rs1, tok_off, h_len) in
  ints_get(rh, 2040, 0) != 1 ? jwt_fail(rh, jwt_err_b64()) :
  let hdr_dec_len = ints_get(rh, 2041, 0) in
  jwt_hdr_hs256_ok(rh, 1024, hdr_dec_len) == 0 ? jwt_fail(rh, jwt_err_alg()) :
  // Compute expected HMAC-SHA256(key, hdr_b64 || "." || pay_b64) into s[96..127]
  let rm = std_hmac_sha256_run(rh, key_off, key_len, tok_off, dot2) in
  ints_get(rm, 192, 0) != 1 ? jwt_fail(rm, jwt_err_sig()) :
  // Constant-time compare computed MAC s[96..127] vs decoded sig s[3968..3999]
  std_hmac_ct_eq_32(rm, 96, 3968) == 0 ? jwt_fail(rm, jwt_err_sig()) :
  ints_set(ints_set(ints_set(ints_set(rm, 192, 1), 193, jwt_ok()), 194, h_len), 195, p_len);
