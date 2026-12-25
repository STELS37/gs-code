// Standalone Pure-GS Zero-Libc RFC 4226 HOTP, RFC 6238 TOTP & WebAuthn/FIDO2 Verifier
// Subsystem: selfhost-pure-gs/integrations/webauthn-totp-pure-gs/webauthn_totp_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Reuses std/sha256.gs read-only (zero edits to std/).
// Strict single-use linear s:ints passing and flat iterate(...) loops (zero recursion, zero nested iterate)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Error codes:
//   0  = OK
//   1  = ERR_SHA256_FAIL
//   2  = ERR_OTP_MISMATCH
//   3  = ERR_OTP_REPLAY
//   4  = ERR_OTP_BAD_DIGITS
//   5  = ERR_OTP_OUT_OF_RANGE
//   6  = ERR_WA_TRUNCATED_AUTHDATA
//   7  = ERR_WA_RPID_MISMATCH
//   8  = ERR_WA_UP_NOT_SET
//   9  = ERR_WA_UV_NOT_SET
//   10 = ERR_WA_SIGNCOUNT_CLONE
//   11 = ERR_WA_BAD_TYPE
//   12 = ERR_WA_BAD_CHALLENGE
//   13 = ERR_WA_BAD_ORIGIN
//   14 = ERR_WA_CROSS_ORIGIN
//   15 = ERR_WA_TRAILING_GARBAGE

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
  let d = r(s, 2014) in
  w(s, 2014, d | (a ^ b));

// Constant-time byte slice compare: sets s[2014] = OR of XOR diffs (0 iff equal)
fn ct_bytes_eq(s:ints, a_off:int, b_off:int, n:int) -> ints =
  iterate(eq_step, n, w(s, 2014, 0), a_off, b_off);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// ---------------------------------------------------------------------------
// Real std/sha256.gs wrapper & RFC 2104 HMAC-SHA-256 (32B key, 8B counter)
// ---------------------------------------------------------------------------
fn sha256_slice(s:ints, msg_off:int, msg_len:int, out_off:int) -> ints =
  let s1 = copy_bytes(s, msg_off, 256, msg_len) in
  let s2 = std_sha256_digest_bytes_run(s1, 256, msg_len) in
  r(s2, 192) == 1 ? set_res(copy_bytes(s2, 96, out_off, 32), 1, 0, 32) : set_res(s2, 0, 1, r(s2, 193));

fn hmac_pad_step(s:ints, i:int, key_off:int, key_len:int) -> ints =
  let kb = i < key_len ? (r(s, key_off + i) & 255) : 0 in
  w(w(s, 1100 + i, kb ^ 54), 1164 + i, kb ^ 92);

// Compute HMAC-SHA-256(key[0..key_len), be64(counter)) -> 32B digest at s[1400..1431]
fn hmac_sha256_counter(s:ints, key_off:int, key_len:int, ctr_hi:int, ctr_lo:int) -> ints =
  let s1 = iterate(hmac_pad_step, 64, s, key_off, key_len) in
  // Build inner message at s[1228..1299]: K_ipad (64B) || be64(counter) (8B)
  let s2 = copy_bytes(s1, 1100, 1228, 64) in
  let s3 = put4(s2, 1292, (ctr_hi >> 24) & 255, (ctr_hi >> 16) & 255, (ctr_hi >> 8) & 255, ctr_hi & 255) in
  let s4 = put4(s3, 1296, (ctr_lo >> 24) & 255, (ctr_lo >> 16) & 255, (ctr_lo >> 8) & 255, ctr_lo & 255) in
  let s5 = sha256_slice(s4, 1228, 72, 1364) in
  r(s5, 4096) == 0 ? s5 :
  // Build outer message at s[1300..1395]: K_opad (64B) || inner_digest (32B)
  let s6 = copy_bytes(s5, 1164, 1300, 64) in
  sha256_slice(s6, 1300, 96, 1400);

// ---------------------------------------------------------------------------
// RFC 4226 §5.3 Dynamic Truncation + HOTP/TOTP + Constant-Time + Anti-Replay
// ---------------------------------------------------------------------------
fn hotp_compute(s:ints, key_off:int, key_len:int, ctr_hi:int, ctr_lo:int, digits:int) -> ints =
  (digits != 6 && digits != 8) ? set_res(s, 0, 4, digits) :
  let s1 = hmac_sha256_counter(s, key_off, key_len, ctr_hi, ctr_lo) in
  r(s1, 4096) == 0 ? s1 :
  let off = r(s1, 1431) & 15 in
  let b0 = r(s1, 1400 + off) & 127 in
  let b1 = r(s1, 1400 + off + 1) & 255 in
  let b2 = r(s1, 1400 + off + 2) & 255 in
  let b3 = r(s1, 1400 + off + 3) & 255 in
  let bin = (b0 << 24) | (b1 << 16) | (b2 << 8) | b3 in
  let modv = digits == 6 ? 1000000 : 100000000 in
  let code = bin % modv in
  set_res(s1, 1, 0, code);

// Format code as fixed-width zero-padded ASCII decimal digits at dst (6 or 8 B)
fn fmt_digit_step(s:ints, i:int, dst:int, digits:int) -> ints =
  let cur = r(s, 2015) in
  let d = cur % 10 in
  let s1 = w(s, dst + (digits - 1 - i), 48 + d) in
  w(s1, 2015, cur / 10);

fn format_otp(s:ints, code:int, digits:int, dst:int) -> ints =
  iterate(fmt_digit_step, digits, w(s, 2015, code), dst, digits);

// Verify TOTP with constant-time compare, drift window [-1, 0, +1], anti-replay
// Checks s[2011] (last_accepted_step). Rejects any matching step <= last_accepted_step.
fn verify_totp_window(s:ints, key_off:int, key_len:int, now_sec:int, period:int, digits:int, candidate:int) -> ints =
  (digits != 6 && digits != 8) ? set_res(s, 0, 4, digits) :
  let maxv = digits == 6 ? 1000000 : 100000000 in
  (candidate < 0 || candidate >= maxv) ? set_res(s, 0, 5, candidate) :
  let cur_step = now_sec / period in
  let last_step = r(s, 2011) in
  // Check step = cur_step - 1, cur_step, cur_step + 1
  let s_m1 = (cur_step > 0) ? hotp_compute(s, key_off, key_len, 0, cur_step - 1, digits) : set_res(s, 1, 0, -1) in
  let c_m1 = r(s_m1, 4098) in
  let s_0 = hotp_compute(s_m1, key_off, key_len, 0, cur_step, digits) in
  let c_0 = r(s_0, 4098) in
  let s_p1 = hotp_compute(s_0, key_off, key_len, 0, cur_step + 1, digits) in
  let c_p1 = r(s_p1, 4098) in
  // Constant-time equality checks (no early branch out before evaluating all 3)
  let hit_m1 = (cur_step > 0 && ((c_m1 ^ candidate) == 0)) ? 1 : 0 in
  let hit_0 = ((c_0 ^ candidate) == 0) ? 1 : 0 in
  let hit_p1 = ((c_p1 ^ candidate) == 0) ? 1 : 0 in
  let any_hit = hit_m1 | hit_0 | hit_p1 in
  let mstep = (hit_p1 == 1) ? (cur_step + 1) : ((hit_0 == 1) ? cur_step : (cur_step - 1)) in
  any_hit == 0 ? set_res(s_p1, 0, 2, cur_step) :
  (mstep <= last_step) ? set_res(s_p1, 0, 3, mstep) :
  set_res(w(w(s_p1, 2011, mstep), 2013, mstep), 1, 0, mstep);

// ---------------------------------------------------------------------------
// WebAuthn / FIDO2 AuthenticatorData & clientDataJSON Verifier
// ---------------------------------------------------------------------------
fn ru8(s:ints, o:int) -> int = r(s, o) & 255;

fn ru32_be(s:ints, o:int) -> int =
  (ru8(s, o) << 24) | (ru8(s, o + 1) << 16) | (ru8(s, o + 2) << 8) | ru8(s, o + 3);

fn wu32_be(s:ints, o:int, v:int) -> ints =
  put4(s, o, (v >> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255);

// Verify authenticatorData at s[1540..1540+auth_len) against rpId at s[1800..1800+rp_len)
fn verify_authdata(s:ints, auth_len:int, rp_len:int, require_uv:int) -> ints =
  auth_len < 37 ? set_res(s, 0, 6, auth_len) :
  let s1 = sha256_slice(s, 1800, rp_len, 1500) in
  r(s1, 4096) == 0 ? s1 :
  let s2 = ct_bytes_eq(s1, 1500, 1540, 32) in
  let diff = r(s2, 2014) in
  let flags = ru8(s2, 1572) in
  let sc = ru32_be(s2, 1573) in
  let last_sc = r(s2, 2012) in
  let s3 = w(w(s2, 2017, flags), 2018, sc) in
  diff != 0 ? set_res(s3, 0, 7, diff) :
  (flags & 1) == 0 ? set_res(s3, 0, 8, flags) :
  (require_uv != 0 && (flags & 4) == 0) ? set_res(s3, 0, 9, flags) :
  ((sc != 0 || last_sc != 0) && sc <= last_sc) ? set_res(s3, 0, 10, sc) :
  set_res(w(s3, 2012, sc), 1, 0, sc);

// Base64url no-pad validator
fn is_b64url_ch(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) ||
   (c >= 48 && c <= 57) || c == 45 || c == 95) ? 1 : 0;

fn b64url_val_step(s:ints, i:int, off:int) -> ints =
  let c = r(s, off + i) in
  is_b64url_ch(c) == 1 ? s : w(s, 2016, 0);

// Validate structured clientDataJSON fields:
//   type_ok: 1 if exact match ("webauthn.get"/"webauthn.create")
//   ch_off/ch_len vs exp_ch_off/exp_ch_len (must be valid base64url no-pad + ct equal)
//   orig_off/orig_len vs exp_orig_off/exp_orig_len (must start with "https://" + ct equal)
//   cross_origin: must be 0
//   trailing_garbage: must be 0
fn is_https_pfx(s:ints, o:int, n:int) -> int =
  (n >= 8 &&
   r(s, o) == 104 && r(s, o + 1) == 116 && r(s, o + 2) == 116 && r(s, o + 3) == 112 &&
   r(s, o + 4) == 115 && r(s, o + 5) == 58 && r(s, o + 6) == 47 && r(s, o + 7) == 47) ? 1 : 0;

fn verify_client_data(s:ints, type_ok:int, ch_off:int, ch_len:int, exp_ch_len:int, orig_off:int, orig_len:int, exp_orig_len:int, cross_origin:int, trailing:int) -> ints =
  trailing != 0 ? set_res(s, 0, 15, trailing) :
  cross_origin != 0 ? set_res(s, 0, 14, cross_origin) :
  type_ok == 0 ? set_res(s, 0, 11, 0) :
  (ch_len <= 0 || ch_len != exp_ch_len) ? set_res(s, 0, 12, ch_len) :
  let s1 = iterate(b64url_val_step, ch_len, w(s, 2016, 1), ch_off) in
  r(s1, 2016) == 0 ? set_res(s1, 0, 12, ch_off) :
  let s2 = ct_bytes_eq(s1, ch_off, 1870, ch_len) in
  r(s2, 2014) != 0 ? set_res(s2, 0, 12, r(s2, 2014)) :
  (orig_len != exp_orig_len || is_https_pfx(s2, orig_off, orig_len) == 0) ? set_res(s2, 0, 13, orig_len) :
  let s3 = ct_bytes_eq(s2, orig_off, 1940, orig_len) in
  r(s3, 2014) != 0 ? set_res(s3, 0, 13, r(s3, 2014)) :
  set_res(s3, 1, 0, orig_len);

// ---------------------------------------------------------------------------
// Golden Fixtures
// ---------------------------------------------------------------------------
// RFC 6238 SHA-256 32-byte key: "12345678901234567890123456789012"
fn put_seed32(s:ints, o:int) -> ints =
  let s1 = put8(s, o, 49, 50, 51, 52, 53, 54, 55, 56) in
  let s2 = put8(s1, o + 8, 57, 48, 49, 50, 51, 52, 53, 54) in
  let s3 = put8(s2, o + 16, 55, 56, 57, 48, 49, 50, 51, 52) in
  put8(s3, o + 24, 53, 54, 55, 56, 57, 48, 49, 50);

// "example.com" (11 B)
fn put_example_com(s:ints, o:int) -> ints =
  let s1 = put8(s, o, 101, 120, 97, 109, 112, 108, 101, 46) in
  w(w(w(s1, o + 8, 99), o + 9, 111), o + 10, 109);

// "https://example.com" (19 B)
fn put_https_example(s:ints, o:int) -> ints =
  let s1 = put8(s, o, 104, 116, 116, 112, 115, 58, 47, 47) in
  put_example_com(s1, o + 8);

// "dGVzdC1jaGFsbGVuZ2UtMDE" (23 B base64url no-pad)
fn put_challenge(s:ints, o:int) -> ints =
  let s1 = put8(s, o, 100, 71, 86, 122, 100, 67, 49, 106) in
  let s2 = put8(s1, o + 8, 97, 71, 70, 115, 98, 71, 86, 117) in
  let s3 = put4(s2, o + 16, 90, 50, 85, 116) in
  w(w(w(s3, o + 20, 77), o + 21, 68), o + 22, 69);

fn build_authdata(s:ints, flags:int, sc:int) -> ints =
  let s1 = sha256_slice(put_example_com(s, 1800), 1800, 11, 1540) in
  let s2 = w(s1, 1572, flags) in
  wu32_be(s2, 1573, sc);

// ---------------------------------------------------------------------------
// Checks 1-18: HMAC-SHA-256, HOTP, TOTP, Constant-Time, Anti-Replay
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  let s1 = hotp_compute(put_seed32(s, 1440), 1440, 32, 0, 0, 6) in
  rec(s1, 1, (r(s1, 4096) == 1 && r(s1, 4098) == 920136) ? 1 : 0);

fn chk_02(s:ints) -> ints =
  let s1 = hotp_compute(put_seed32(s, 1440), 1440, 32, 0, 1, 6) in
  rec(s1, 2, (r(s1, 4096) == 1 && r(s1, 4098) == 119246) ? 1 : 0);

fn chk_03(s:ints) -> ints =
  let s1 = hotp_compute(put_seed32(s, 1440), 1440, 32, 0, 2, 6) in
  rec(s1, 3, (r(s1, 4096) == 1 && r(s1, 4098) == 882438) ? 1 : 0);

fn chk_04(s:ints) -> ints =
  let s1 = hotp_compute(put_seed32(s, 1440), 1440, 32, 0, 1000, 6) in
  rec(s1, 4, (r(s1, 4096) == 1 && r(s1, 4098) == 926047) ? 1 : 0);

fn chk_05(s:ints) -> ints =
  let s1 = hotp_compute(put_seed32(s, 1440), 1440, 32, 0, 0, 8) in
  rec(s1, 5, (r(s1, 4096) == 1 && r(s1, 4098) == 18920136) ? 1 : 0);

fn chk_06(s:ints) -> ints =
  let s1 = hotp_compute(put_seed32(s, 1440), 1440, 32, 0, 1, 8) in
  rec(s1, 6, (r(s1, 4096) == 1 && r(s1, 4098) == 46119246) ? 1 : 0);

fn chk_07(s:ints) -> ints =
  let s1 = format_otp(s, 84774, 6, 1480) in
  let ok = (r(s1, 1480) == 48 && r(s1, 1481) == 56 && r(s1, 1482) == 52 &&
            r(s1, 1483) == 55 && r(s1, 1484) == 55 && r(s1, 1485) == 52) ? 1 : 0 in
  rec(s1, 7, ok);

fn chk_08(s:ints) -> ints =
  let s1 = format_otp(s, 18920136, 8, 1480) in
  let ok = (r(s1, 1480) == 49 && r(s1, 1481) == 56 && r(s1, 1486) == 51 && r(s1, 1487) == 54) ? 1 : 0 in
  rec(s1, 8, ok);

fn chk_09(s:ints) -> ints =
  let s1 = format_otp(format_otp(s, 920136, 6, 1480), 920136, 6, 1488) in
  let s2 = ct_bytes_eq(s1, 1480, 1488, 6) in
  let ok1 = r(s2, 2014) == 0 ? 1 : 0 in
  let s3 = ct_bytes_eq(w(s2, 1493, 55), 1480, 1488, 6) in
  let ok2 = r(s3, 2014) != 0 ? 1 : 0 in
  rec(s3, 9, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_10(s:ints) -> ints =
  let s1 = hotp_compute(put_seed32(s, 1440), 1440, 32, 0, 59 / 30, 6) in
  rec(s1, 10, (r(s1, 4096) == 1 && r(s1, 4098) == 119246) ? 1 : 0);

fn chk_11(s:ints) -> ints =
  let s1 = hotp_compute(put_seed32(s, 1440), 1440, 32, 0, 1111111109 / 30, 6) in
  rec(s1, 11, (r(s1, 4096) == 1 && r(s1, 4098) == 84774) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  let s1 = hotp_compute(put_seed32(s, 1440), 1440, 32, 0, 1234567890 / 30, 6) in
  let ok1 = (r(s1, 4096) == 1 && r(s1, 4098) == 819424) ? 1 : 0 in
  let s2 = hotp_compute(s1, 1440, 32, 0, 1234567890 / 30, 8) in
  let ok2 = (r(s2, 4096) == 1 && r(s2, 4098) == 91819424) ? 1 : 0 in
  rec(s2, 12, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_13(s:ints) -> ints =
  // Drift -1: code for step 1 (119246) accepted at t=60 (step 2)
  let s0 = w(put_seed32(s, 1440), 2011, -1) in
  let s1 = verify_totp_window(s0, 1440, 32, 60, 30, 6, 119246) in
  rec(s1, 13, (r(s1, 4096) == 1 && r(s1, 4098) == 1) ? 1 : 0);

fn chk_14(s:ints) -> ints =
  // Drift +1: code for step 2 (882438) accepted at t=30 (step 1)
  let s0 = w(put_seed32(s, 1440), 2011, -1) in
  let s1 = verify_totp_window(s0, 1440, 32, 30, 30, 6, 882438) in
  rec(s1, 14, (r(s1, 4096) == 1 && r(s1, 4098) == 2) ? 1 : 0);

fn chk_15(s:ints) -> ints =
  // Out-of-window: code for step 0 (920136) rejected at t=60 (step 2)
  let s0 = w(put_seed32(s, 1440), 2011, -1) in
  let s1 = verify_totp_window(s0, 1440, 32, 60, 30, 6, 920136) in
  rec(s1, 15, (r(s1, 4096) == 0 && r(s1, 4097) == 2) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  // Anti-replay: accept step 1, then reject replay of step 1 at both step 1 & step 2
  let s0 = w(put_seed32(s, 1440), 2011, -1) in
  let s1 = verify_totp_window(s0, 1440, 32, 30, 30, 6, 119246) in
  let ok1 = (r(s1, 4096) == 1 && r(s1, 2011) == 1) ? 1 : 0 in
  let s2 = verify_totp_window(s1, 1440, 32, 30, 30, 6, 119246) in
  let ok2 = (r(s2, 4096) == 0 && r(s2, 4097) == 3) ? 1 : 0 in
  let s3 = verify_totp_window(s2, 1440, 32, 60, 30, 6, 119246) in
  let ok3 = (r(s3, 4096) == 0 && r(s3, 4097) == 3) ? 1 : 0 in
  rec(s3, 16, (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

fn chk_17(s:ints) -> ints =
  // Forward progress: after step 1 accepted, step 2 succeeds and advances last_accepted_step=2
  let s0 = w(put_seed32(s, 1440), 2011, 1) in
  let s1 = verify_totp_window(s0, 1440, 32, 60, 30, 6, 882438) in
  rec(s1, 17, (r(s1, 4096) == 1 && r(s1, 2011) == 2) ? 1 : 0);

fn chk_18(s:ints) -> ints =
  let a = verify_totp_window(put_seed32(s, 1440), 1440, 32, 30, 30, 7, 119246) in
  let ok1 = (r(a, 4096) == 0 && r(a, 4097) == 4) ? 1 : 0 in
  let b = verify_totp_window(a, 1440, 32, 30, 30, 6, 1000000) in
  let ok2 = (r(b, 4096) == 0 && r(b, 4097) == 5) ? 1 : 0 in
  rec(b, 18, (ok1 == 1 && ok2 == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 19-28: WebAuthn authenticatorData (rpIdHash, UP/UV, signCount)
// ---------------------------------------------------------------------------
fn chk_19(s:ints) -> ints =
  let s1 = sha256_slice(put_example_com(s, 1800), 1800, 11, 1500) in
  let ok = (r(s1, 1500) == 163 && r(s1, 1501) == 121 && r(s1, 1502) == 166 && r(s1, 1503) == 246 &&
            r(s1, 1528) == 134 && r(s1, 1529) == 206 && r(s1, 1530) == 25 && r(s1, 1531) == 71) ? 1 : 0 in
  rec(s1, 19, ok);

fn chk_20(s:ints) -> ints =
  let s0 = w(build_authdata(s, 5, 1), 2012, 0) in // UP|UV (0x05), sc=1 > 0
  let s1 = verify_authdata(s0, 37, 11, 1) in
  rec(s1, 20, (r(s1, 4096) == 1 && r(s1, 4098) == 1 && r(s1, 2012) == 1) ? 1 : 0);

fn chk_21(s:ints) -> ints =
  let s1 = verify_authdata(w(build_authdata(s, 5, 1), 2012, 0), 36, 11, 1) in
  rec(s1, 21, (r(s1, 4096) == 0 && r(s1, 4097) == 6) ? 1 : 0);

fn chk_22(s:ints) -> ints =
  let s0 = build_authdata(s, 5, 1) in
  let s1 = verify_authdata(w(w(s0, 1540, r(s0, 1540) ^ 1), 2012, 0), 37, 11, 1) in
  rec(s1, 22, (r(s1, 4096) == 0 && r(s1, 4097) == 7) ? 1 : 0);

fn chk_23(s:ints) -> ints =
  // Different rpId "evil.com" (8 B) vs hash of "example.com"
  let s0 = build_authdata(s, 5, 1) in
  let s1 = put8(s0, 1800, 101, 118, 105, 108, 46, 99, 111, 109) in
  let s2 = verify_authdata(w(s1, 2012, 0), 37, 8, 1) in
  rec(s2, 23, (r(s2, 4096) == 0 && r(s2, 4097) == 7) ? 1 : 0);

fn chk_24(s:ints) -> ints =
  let s1 = verify_authdata(w(build_authdata(s, 4, 1), 2012, 0), 37, 11, 1) in // UV=1, UP=0
  rec(s1, 24, (r(s1, 4096) == 0 && r(s1, 4097) == 8) ? 1 : 0);

fn chk_25(s:ints) -> ints =
  let s1 = verify_authdata(w(build_authdata(s, 1, 1), 2012, 0), 37, 11, 1) in // UP=1, UV=0 (require_uv=1)
  rec(s1, 25, (r(s1, 4096) == 0 && r(s1, 4097) == 9) ? 1 : 0);

fn chk_26(s:ints) -> ints =
  let s1 = verify_authdata(w(build_authdata(s, 1, 1), 2012, 0), 37, 11, 0) in // UP=1, UV=0 (require_uv=0)
  rec(s1, 26, r(s1, 4096));

fn chk_27(s:ints) -> ints =
  let s0 = w(build_authdata(s, 5, 6), 2012, 5) in
  let s1 = verify_authdata(s0, 37, 11, 1) in
  let ok1 = (r(s1, 4096) == 1 && r(s1, 2012) == 6) ? 1 : 0 in
  let s2 = verify_authdata(s1, 37, 11, 1) in // equal 6 <= 6 rejected
  let ok2 = (r(s2, 4096) == 0 && r(s2, 4097) == 10) ? 1 : 0 in
  rec(s2, 27, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_28(s:ints) -> ints =
  // Rollback 6 -> 3 rejected (anti-clone)
  let s0 = w(build_authdata(s, 5, 3), 2012, 6) in
  let s1 = verify_authdata(s0, 37, 11, 1) in
  rec(s1, 28, (r(s1, 4096) == 0 && r(s1, 4097) == 10) ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 29-38: WebAuthn clientDataJSON & Full E2E MFA
// ---------------------------------------------------------------------------
fn setup_cdj_ok(s:ints) -> ints =
  let s1 = put_challenge(put_challenge(s, 1600), 1870) in
  put_https_example(put_https_example(s1, 1640), 1940);

fn chk_29(s:ints) -> ints =
  let s1 = verify_client_data(setup_cdj_ok(s), 1, 1600, 23, 23, 1640, 19, 19, 0, 0) in
  rec(s1, 29, r(s1, 4096));

fn chk_30(s:ints) -> ints =
  let s1 = verify_client_data(setup_cdj_ok(s), 0, 1600, 23, 23, 1640, 19, 19, 0, 0) in
  rec(s1, 30, (r(s1, 4096) == 0 && r(s1, 4097) == 11) ? 1 : 0);

fn chk_31(s:ints) -> ints =
  let s0 = w(setup_cdj_ok(s), 1600, 101) in // flip 1 byte of challenge
  let s1 = verify_client_data(s0, 1, 1600, 23, 23, 1640, 19, 19, 0, 0) in
  rec(s1, 31, (r(s1, 4096) == 0 && r(s1, 4097) == 12) ? 1 : 0);

fn chk_32(s:ints) -> ints =
  let s0 = w(setup_cdj_ok(s), 1605, 43) in // '+' invalid in base64url
  let s1 = verify_client_data(s0, 1, 1600, 23, 23, 1640, 19, 19, 0, 0) in
  rec(s1, 32, (r(s1, 4096) == 0 && r(s1, 4097) == 12) ? 1 : 0);

fn chk_33(s:ints) -> ints =
  // HTTP downgrade: "http://example.com" (18 B)
  let s0 = put_example_com(put8(setup_cdj_ok(s), 1640, 104, 116, 116, 112, 58, 47, 47, 0), 1647) in
  let s1 = verify_client_data(s0, 1, 1600, 23, 23, 1640, 18, 19, 0, 0) in
  rec(s1, 33, (r(s1, 4096) == 0 && r(s1, 4097) == 13) ? 1 : 0);

fn chk_34(s:ints) -> ints =
  // Origin spoof: "https://example.com.evil" (24 B)
  let s0 = put4(setup_cdj_ok(s), 1659, 46, 101, 118, 105) in
  let s1 = verify_client_data(s0, 1, 1600, 23, 23, 1640, 24, 19, 0, 0) in
  rec(s1, 34, (r(s1, 4096) == 0 && r(s1, 4097) == 13) ? 1 : 0);

fn chk_35(s:ints) -> ints =
  let s1 = verify_client_data(setup_cdj_ok(s), 1, 1600, 23, 23, 1640, 19, 19, 1, 0) in
  rec(s1, 35, (r(s1, 4096) == 0 && r(s1, 4097) == 14) ? 1 : 0);

fn chk_36(s:ints) -> ints =
  let s1 = verify_client_data(setup_cdj_ok(s), 1, 1600, 23, 23, 1640, 19, 19, 0, 1) in
  rec(s1, 36, (r(s1, 4096) == 0 && r(s1, 4097) == 15) ? 1 : 0);

fn chk_37(s:ints) -> ints =
  // Full E2E WebAuthn assertion
  let s0 = w(build_authdata(setup_cdj_ok(s), 5, 11), 2012, 10) in
  let s1 = verify_authdata(s0, 37, 11, 1) in
  let ok1 = (r(s1, 4096) == 1 && r(s1, 2012) == 11) ? 1 : 0 in
  let s2 = verify_client_data(s1, 1, 1600, 23, 23, 1640, 19, 19, 0, 0) in
  let ok2 = r(s2, 4096) in
  rec(s2, 37, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_38(s:ints) -> ints =
  // Full E2E MFA (WebAuthn + TOTP + replay blocked)
  let s0 = w(put_seed32(s, 1440), 2011, 41152262) in
  let s1 = verify_totp_window(s0, 1440, 32, 1234567890, 30, 6, 819424) in
  let ok1 = (r(s1, 4096) == 1 && r(s1, 2011) == 41152263) ? 1 : 0 in
  let s2 = verify_totp_window(s1, 1440, 32, 1234567890, 30, 6, 819424) in
  let ok2 = (r(s2, 4096) == 0 && r(s2, 4097) == 3) ? 1 : 0 in
  let s3 = verify_authdata(w(build_authdata(s2, 5, 12), 2012, 11), 37, 11, 1) in
  let ok3 = (r(s3, 4096) == 1 && r(s3, 2012) == 12) ? 1 : 0 in
  rec(s3, 38, (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_totp(s:ints) -> ints =
  chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))))))))));

fn run_wa_auth(s:ints) -> ints =
  chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(s))))))))));

fn run_wa_cdj(s:ints) -> ints =
  chk_38(chk_37(chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(s))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 18, w(s, 6200, 0), 7944, 6200) in
  let s2 = iterate(sum_range_step, 10, w(s1, 6201, 0), 7962, 6201) in
  let s3 = iterate(sum_range_step, 10, w(s2, 6202, 0), 7972, 6202) in
  let t_ok = r(s3, 6200) == 18 ? 1 : 0 in
  let a_ok = r(s3, 6201) == 10 ? 1 : 0 in
  let c_ok = r(s3, 6202) == 10 ? 1 : 0 in
  let passed = r(s3, 7937) in
  let total = r(s3, 7938) in
  let ok = (passed == 38 && total == 38 && t_ok == 1 && a_ok == 1 && c_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s3, 7936, ok), 7940, t_ok), 7941, a_ok), 7942, c_ok), 7943, 1463894338);

fn main(s:ints) -> ints =
  finish(run_wa_cdj(run_wa_auth(run_totp(zero_range(s, 7936, 48)))));
