// Standalone Pure-GS Zero-Libc RFC 7515/7519 JWT/JWS (HS256) & OAuth2 Bearer Gate
// Subsystem: selfhost-pure-gs/integrations/jwt-oauth2-pure-gs/jwt_oauth2_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Reuses std/jwt_compact, std/hmac, std/sha256,
// std/base64, and std/json (read-only). Uses pure `iterate(...)` loops (zero recursion)
// and single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..2047]    : std/{base64,hmac,sha256,json} scratch window
//                   jwt/hmac outputs: s[192]=ok, s[193]=err, s[194]=len, s[195]=pay_b64_len
//                   base64 outputs:   s[2040]=ok, s[2041]=len, s[1024..]=bytes
//                   json outputs:     s[0]=status (1=ok)
//   s[2048..3967] : caller-owned token/header/payload/key buffers for std/jwt_compact
//   s[3968..4095] : std/jwt_compact internal scratch (sig 3968..3999, dots 4064..4066)
//   s[4096..5119] : raw Authorization header staging buffer
//   s[5120..5631] : decoded JWT payload JSON copy
//   s[5632..6143] : decoded JWT header JSON copy
//   s[6144..6655] : expected claim buffers (iss=6144, aud=6272, sub=6400, jti=6528)
//   s[6656..7167] : parsed Bearer token / scratch staging buffer
//   s[7168..7679] : HMAC key backup copy
//   s[7872..7935] : per-check scratch slots (lengths, offsets, parsed claim values)
//   s[7936..7943] : summary ABI:
//     7936 = overall_ok (1)
//     7937 = passed (30)
//     7938 = total (30)
//     7939 = last_fail (0)
//     7940 = roundtrip_bearer_ok (1)
//     7941 = alg_tamper_neg_ok (1)
//     7942 = claims_b64_neg_ok (1)
//     7943 = magic (1247237170 = 0x4A575432 "JWT2")
//   s[7944..7973] : per-check PASS(1)/FAIL(0) flags (1..30)

import std/jwt_compact
import std/json

fn jo_r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn jo_w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn jo_zero_step(s:ints, i:int, off:int) -> ints = jo_w(s, off + i, 0);
fn jo_zero(s:ints, off:int, len:int) -> ints = iterate(jo_zero_step, len, s, off);

fn jo_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  jo_w(s, dst + i, jo_r(s, src + i));
fn jo_copy(s:ints, src:int, dst:int, len:int) -> ints =
  iterate(jo_copy_step, len, s, src, dst);

fn jo_sum_step(s:ints, i:int, base:int, dst:int) -> ints =
  jo_w(s, dst, jo_r(s, dst) + jo_r(s, base + i));

fn jo_rec(s:ints, idx:int, ok:int) -> ints =
  let f = ok == 1 ? 1 : 0 in
  let p = jo_r(s, 7937) + f in
  let t = jo_r(s, 7938) + 1 in
  let lf = f == 1 ? jo_r(s, 7939) : idx in
  jo_w(jo_w(jo_w(jo_w(s, 7943 + idx, f), 7937, p), 7938, t), 7939, lf);

// ---- Error codes ----
fn jo_ok() -> int = 0;
fn jo_err_hdr_crlf() -> int = -101;
fn jo_err_hdr_scheme() -> int = -102;
fn jo_err_hdr_trail() -> int = -103;
fn jo_err_b64_char() -> int = -104;
fn jo_err_b64_len() -> int = -105;
fn jo_err_dots() -> int = -106;
fn jo_err_hdr_json() -> int = -107;
fn jo_err_hdr_alg() -> int = -108;
fn jo_err_sig() -> int = -109;
fn jo_err_pay_json() -> int = -110;
fn jo_err_time() -> int = -111;
fn jo_err_iss() -> int = -112;
fn jo_err_aud() -> int = -113;
fn jo_err_sub() -> int = -114;
fn jo_err_jti() -> int = -115;

// ---- Byte helpers ----
fn jo_is_ws(c:int) -> int = (c == 32 || c == 9) ? 1 : 0;
fn jo_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
fn jo_is_b64u(c:int) -> int =
  ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) ||
   (c >= 48 && c <= 57) || c == 45 || c == 95) ? 1 : 0;

// Constant-time byte slice equality (returns 1 if equal, 0 otherwise)
fn jo_ct_diff_step(acc:int, i:int, s:ints, a:int, b:int) -> int =
  u32_or(acc, u32_xor(u32(jo_r(s, a + i)), u32(jo_r(s, b + i))));

fn jo_ct_eq_slice(s:ints, a:int, a_len:int, b:int, b_len:int) -> int =
  (a_len != b_len || a_len < 0) ? 0 :
  (iterate(jo_ct_diff_step, a_len, 0, s, a, b) == 0 ? 1 : 0);

// Reject CR(13), LF(10), NUL(0) anywhere in a header buffer
fn jo_crlf_step(bad:int, i:int, s:ints, off:int) -> int =
  let c = ints_get(s, off + i, -1) in
  (c == 13 || c == 10 || c == 0) ? 1 : bad;

fn jo_has_crlf(s:ints, off:int, len:int) -> int =
  len < 0 ? 1 : iterate(jo_crlf_step, len, 0, s, off);

// Strict RFC 7515 unpadded Base64url segment check:
// only [A-Za-z0-9_-], non-empty, len % 4 != 1
fn jo_b64u_bad_step(bad:int, i:int, s:ints, off:int) -> int =
  jo_is_b64u(ints_get(s, off + i, -1)) == 1 ? bad : 1;

fn jo_b64u_strict_ok(s:ints, off:int, len:int) -> int =
  (len <= 0 || (len % 4) == 1) ? 0 :
  (iterate(jo_b64u_bad_step, len, 0, s, off) == 0 ? 1 : 0);

// Lowercase ASCII letter for case-insensitive Bearer scheme matching
fn jo_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;

// Parse RFC 6750 `Authorization: Bearer <token>` (or raw `Bearer <token>`)
// Input at s[hdr_off .. hdr_off + hdr_len - 1]
// On success: s[7872]=1 (ok), s[7873]=tok_off, s[7874]=tok_len, s[7875]=0
// On failure: s[7872]=0, s[7875]=negative error code
fn jo_skip_ws_step(pos:int, i:int, s:ints, off:int, end:int, stop_slot:int) -> int =
  pos >= end ? pos :
  (jo_is_ws(jo_r(s, off + pos)) == 1 ? (pos + 1) : pos);

fn jo_find_ws_step(pos:int, i:int, s:ints, off:int, end:int) -> int =
  pos >= end ? pos :
  (jo_is_ws(jo_r(s, off + pos)) == 1 ? pos : (pos + 1));

fn jo_match_bearer(s:ints, p:int, end:int) -> int =
  (p + 7 > end) ? 0 :
  (jo_lower(jo_r(s, p)) == 98 &&      // b
   jo_lower(jo_r(s, p + 1)) == 101 && // e
   jo_lower(jo_r(s, p + 2)) == 97 &&  // a
   jo_lower(jo_r(s, p + 3)) == 114 && // r
   jo_lower(jo_r(s, p + 4)) == 101 && // e
   jo_lower(jo_r(s, p + 5)) == 114 && // r
   jo_r(s, p + 6) == 32) ? 1 : 0;     // SP

fn jo_parse_bearer(s:ints, hdr_off:int, hdr_len:int) -> ints =
  (hdr_len <= 7 || hdr_len > 1024) ? jo_w(jo_w(s, 7872, 0), 7875, jo_err_hdr_scheme()) :
  jo_has_crlf(s, hdr_off, hdr_len) == 1 ? jo_w(jo_w(s, 7872, 0), 7875, jo_err_hdr_crlf()) :
  let start = iterate(jo_skip_ws_step, hdr_len, 0, s, hdr_off, hdr_len, 0) in
  let p = hdr_off + start in
  let end = hdr_off + hdr_len in
  jo_match_bearer(s, p, end) == 0 ? jo_w(jo_w(s, 7872, 0), 7875, jo_err_hdr_scheme()) :
  let t0_rel = start + 7 in
  let t_start = iterate(jo_skip_ws_step, hdr_len, t0_rel, s, hdr_off, hdr_len, 0) in
  t_start >= hdr_len ? jo_w(jo_w(s, 7872, 0), 7875, jo_err_hdr_scheme()) :
  let t_end = iterate(jo_find_ws_step, hdr_len, t_start, s, hdr_off, hdr_len) in
  // Check trailing bytes after token: only optional whitespace allowed, NO junk
  let after = iterate(jo_skip_ws_step, hdr_len, t_end, s, hdr_off, hdr_len, 0) in
  after != hdr_len ? jo_w(jo_w(s, 7872, 0), 7875, jo_err_hdr_trail()) :
  let t_len = t_end - t_start in
  t_len <= 0 ? jo_w(jo_w(s, 7872, 0), 7875, jo_err_hdr_scheme()) :
  jo_w(jo_w(jo_w(jo_w(s, 7872, 1), 7873, hdr_off + t_start), 7874, t_len), 7875, 0);

// ---- Dot structure scanner (strict 2 dots, strict Base64url segments) ----
// Outputs: s[7876]=ok, s[7877]=dot1, s[7878]=dot2, s[7879]=err
fn jo_dot_step(s:ints, i:int, tok_off:int) -> ints =
  jo_r(s, tok_off + i) != 46 ? s :
  let dc = jo_r(s, 4064) in
  dc == 0 ? jo_w(jo_w(s, 4064, 1), 4065, i) :
  dc == 1 ? jo_w(jo_w(s, 4064, 2), 4066, i) :
  jo_w(s, 4064, dc + 1);

fn jo_check_compact_b64u(s:ints, tok_off:int, tok_len:int) -> ints =
  (tok_len <= 0 || tok_len > 1024) ? jo_w(jo_w(s, 7876, 0), 7879, jo_err_dots()) :
  let d0 = jo_w(jo_w(jo_w(s, 4064, 0), 4065, -1), 4066, -1) in
  let d1 = iterate(jo_dot_step, tok_len, d0, tok_off) in
  let dc = jo_r(d1, 4064) in
  let dot1 = jo_r(d1, 4065) in
  let dot2 = jo_r(d1, 4066) in
  dc != 2 ? jo_w(jo_w(d1, 7876, 0), 7879, jo_err_dots()) :
  let h_len = dot1 in
  let p_len = dot2 - dot1 - 1 in
  let s_len = tok_len - dot2 - 1 in
  (h_len <= 0 || p_len <= 0 || s_len <= 0) ? jo_w(jo_w(d1, 7876, 0), 7879, jo_err_dots()) :
  (jo_b64u_strict_ok(d1, tok_off, h_len) == 0 ||
   jo_b64u_strict_ok(d1, tok_off + dot1 + 1, p_len) == 0 ||
   jo_b64u_strict_ok(d1, tok_off + dot2 + 1, s_len) == 0) ?
    jo_w(jo_w(d1, 7876, 0), 7879, jo_err_b64_char()) :
  jo_w(jo_w(jo_w(jo_w(d1, 7876, 1), 7877, dot1), 7878, dot2), 7879, 0);

// ---- JSON flat top-level claim extractor (after std_json_stream_validate_run) ----
// Matches `"<k0><k1><k2>"` at s[pos..pos+4] (all RFC 7519 claims here are 3-char keys:
// alg, iss, aud, sub, jti, exp, nbf) followed by optional whitespace + `:` + optional whitespace.
fn jo_is_json_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

fn jo_jws_step(pos:int, i:int, s:ints, end:int) -> int =
  pos >= end ? pos : (jo_is_json_ws(jo_r(s, pos)) == 1 ? (pos + 1) : pos);

// Scan for top-level `"<k0><k1><k2>"` key, ignoring string contents and nested depth>1.
// State slots: s[7890]=found(0/1), s[7891]=val_pos, s[7892]=in_str(0/1), s[7893]=esc(0/1), s[7894]=depth
fn jo_key3_match(s:ints, p:int, end:int, k0:int, k1:int, k2:int) -> int =
  (p + 5 > end) ? 0 :
  (jo_r(s, p) == 34 && jo_r(s, p + 1) == k0 && jo_r(s, p + 2) == k1 &&
   jo_r(s, p + 3) == k2 && jo_r(s, p + 4) == 34) ? 1 : 0;

fn jo_find_key3_step(s:ints, i:int, base:int, len:int, k0:int, k1:int, k2:int) -> ints =
  jo_r(s, 7890) == 1 ? s :
  let p = base + i in
  let end = base + len in
  let c = jo_r(s, p) in
  let in_str = jo_r(s, 7892) in
  let esc = jo_r(s, 7893) in
  let depth = jo_r(s, 7894) in
  in_str == 1 ? (
    esc == 1 ? jo_w(s, 7893, 0) :
    (c == 92 ? jo_w(s, 7893, 1) : (c == 34 ? jo_w(s, 7892, 0) : s))
  ) : (
    c == 123 ? jo_w(s, 7894, depth + 1) :
    c == 125 ? jo_w(s, 7894, depth - 1) :
    (c == 34 && depth == 1 && jo_key3_match(s, p, end, k0, k1, k2) == 1) ? (
      let after_k = iterate(jo_jws_step, 16, p + 5, s, end) in
      (after_k < end && jo_r(s, after_k) == 58) ? (
        let vp = iterate(jo_jws_step, 16, after_k + 1, s, end) in
        jo_w(jo_w(s, 7890, 1), 7891, vp)
      ) : jo_w(s, 7892, 1)
    ) : (c == 34 ? jo_w(s, 7892, 1) : s)
  );

fn jo_find_key3(s:ints, base:int, len:int, k0:int, k1:int, k2:int) -> ints =
  let z = jo_w(jo_w(jo_w(jo_w(jo_w(s, 7890, 0), 7891, 0), 7892, 0), 7893, 0), 7894, 0) in
  iterate(jo_find_key3_step, len, z, base, len, k0, k1, k2);

// Extract JSON string value starting at s[vp] (must be '"')
// Outputs: s[7895]=ok, s[7896]=str_start, s[7897]=str_len
fn jo_str_end_step(s:ints, i:int, end:int) -> ints =
  jo_r(s, 7899) == 1 ? s :
  let pos = jo_r(s, 7898) in
  pos >= end ? jo_w(s, 7899, 1) :
  (jo_r(s, pos) == 34 ? jo_w(s, 7899, 1) : jo_w(s, 7898, pos + 1));

fn jo_extract_str3(s:ints, base:int, len:int, k0:int, k1:int, k2:int) -> ints =
  let f = jo_find_key3(s, base, len, k0, k1, k2) in
  let end = base + len in
  jo_r(f, 7890) != 1 ? jo_w(f, 7895, 0) :
  let vp = jo_r(f, 7891) in
  (vp >= end || jo_r(f, vp) != 34) ? jo_w(f, 7895, 0) :
  let s_start = vp + 1 in
  let z = jo_w(jo_w(jo_w(f, 7896, s_start), 7898, s_start), 7899, 0) in
  let r = iterate(jo_str_end_step, len, z, end) in
  let s_end = jo_r(r, 7898) in
  s_end >= end ? jo_w(r, 7895, 0) :
  jo_w(jo_w(r, 7895, 1), 7897, s_end - s_start);

// Extract non-negative JSON integer value (for exp/nbf)
// Outputs: s[7895]=ok, s[7896]=val
fn jo_num_step(s:ints, i:int, end:int) -> ints =
  jo_r(s, 7899) == 1 ? s :
  let p = jo_r(s, 7898) in
  p >= end ? jo_w(s, 7899, 1) :
  let c = jo_r(s, p) in
  jo_is_digit(c) == 1 ?
    jo_w(jo_w(jo_w(s, 7896, jo_r(s, 7896) * 10 + (c - 48)), 7898, p + 1), 7897, jo_r(s, 7897) + 1) :
    jo_w(s, 7899, 1);

fn jo_extract_num3(s:ints, base:int, len:int, k0:int, k1:int, k2:int) -> ints =
  let f = jo_find_key3(s, base, len, k0, k1, k2) in
  let end = base + len in
  jo_r(f, 7890) != 1 ? jo_w(f, 7895, 0) :
  let vp = jo_r(f, 7891) in
  (vp >= end || jo_is_digit(jo_r(f, vp)) == 0) ? jo_w(f, 7895, 0) :
  let z = jo_w(jo_w(jo_w(jo_w(f, 7896, 0), 7897, 0), 7898, vp), 7899, 0) in
  let n = iterate(jo_num_step, 12, z, end) in
  let digits = jo_r(n, 7897) in
  let np = jo_r(n, 7898) in
  digits <= 0 ? jo_w(n, 7895, 0) :
  (np < end && jo_r(n, np) != 44 && jo_r(n, np) != 125 && jo_is_json_ws(jo_r(n, np)) == 0) ?
    jo_w(n, 7895, 0) :
    jo_w(n, 7895, 1);

// Strict header "alg" check: decoded header at s[5632..5632+hdr_len-1]
// Must be valid JSON, and top-level "alg" MUST equal exact "HS256" (no "none", no RS256/HS384/etc.)
fn jo_hdr_alg_strict_ok(s:ints, hdr_len:int) -> ints =
  let jv = std_json_stream_validate_run(s, 5632, hdr_len) in
  std_json_status(jv) != 1 ? jo_w(jv, 7880, jo_err_hdr_json()) :
  // Extract "alg" (97,108,103)
  let a = jo_extract_str3(jv, 5632, hdr_len, 97, 108, 103) in
  jo_r(a, 7895) != 1 ? jo_w(a, 7880, jo_err_hdr_alg()) :
  let st = jo_r(a, 7896) in
  let al = jo_r(a, 7897) in
  (al == 5 &&
   jo_r(a, st) == 72 &&     // H
   jo_r(a, st + 1) == 83 && // S
   jo_r(a, st + 2) == 50 && // 2
   jo_r(a, st + 3) == 53 && // 5
   jo_r(a, st + 4) == 54) ? // 6
    jo_w(a, 7880, 0) : jo_w(a, 7880, jo_err_hdr_alg());

// ---- Full HS256 JWT/JWS + RFC 7519 Claims Verifier ----
// Verifies token at s[tok_off..tok_off+tok_len-1] with key at s[key_off..key_off+key_len-1].
// Expected iss at s[6144] (len=iss_len), aud at s[6272] (len=aud_len).
// Outputs: s[7881]=ok(1/0), s[7882]=err_code(0 or negative jo_err_*)
fn jo_verify_claims(s:ints, pay_len:int, now_s:int, skew_s:int, iss_len:int, aud_len:int) -> ints =
  // 1. Validate decoded payload JSON via std/json
  let jv = std_json_stream_validate_run(s, 5120, pay_len) in
  std_json_status(jv) != 1 ? jo_w(jo_w(jv, 7881, 0), 7882, jo_err_pay_json()) :
  // 2. Check "exp" (101,120,112)
  let ex = jo_extract_num3(jv, 5120, pay_len, 101, 120, 112) in
  jo_r(ex, 7895) != 1 ? jo_w(jo_w(ex, 7881, 0), 7882, jo_err_time()) :
  let exp_s = jo_r(ex, 7896) in
  // 3. Check "nbf" (110,98,102)
  let nb = jo_extract_num3(ex, 5120, pay_len, 110, 98, 102) in
  jo_r(nb, 7895) != 1 ? jo_w(jo_w(nb, 7881, 0), 7882, jo_err_time()) :
  let nbf_s = jo_r(nb, 7896) in
  jwt_check_time(now_s, nbf_s, exp_s, skew_s) != 0 ?
    jo_w(jo_w(nb, 7881, 0), 7882, jo_err_time()) :
  // 4. Check "iss" (105,115,115) constant-time
  let is = jo_extract_str3(nb, 5120, pay_len, 105, 115, 115) in
  (jo_r(is, 7895) != 1 || jo_ct_eq_slice(is, jo_r(is, 7896), jo_r(is, 7897), 6144, iss_len) == 0) ?
    jo_w(jo_w(is, 7881, 0), 7882, jo_err_iss()) :
  // 5. Check "aud" (97,117,100) constant-time
  let au = jo_extract_str3(is, 5120, pay_len, 97, 117, 100) in
  (jo_r(au, 7895) != 1 || jo_ct_eq_slice(au, jo_r(au, 7896), jo_r(au, 7897), 6272, aud_len) == 0) ?
    jo_w(jo_w(au, 7881, 0), 7882, jo_err_aud()) :
  // 6. Check "sub" (115,117,98) non-empty
  let su = jo_extract_str3(au, 5120, pay_len, 115, 117, 98) in
  (jo_r(su, 7895) != 1 || jo_r(su, 7897) <= 0) ?
    jo_w(jo_w(su, 7881, 0), 7882, jo_err_sub()) :
  // 7. Check "jti" (106,116,105) non-empty
  let jt = jo_extract_str3(su, 5120, pay_len, 106, 116, 105) in
  (jo_r(jt, 7895) != 1 || jo_r(jt, 7897) <= 0) ?
    jo_w(jo_w(jt, 7881, 0), 7882, jo_err_jti()) :
  jo_w(jo_w(jt, 7881, 1), 7882, jo_ok());

fn jo_verify_jwt(s:ints, tok_off:int, tok_len:int, key_off:int, key_len:int, now_s:int, skew_s:int, iss_len:int, aud_len:int) -> ints =
  let c0 = jo_check_compact_b64u(s, tok_off, tok_len) in
  jo_r(c0, 7876) != 1 ? jo_w(jo_w(c0, 7881, 0), 7882, jo_r(c0, 7879)) :
  let dot1 = jo_r(c0, 7877) in
  let dot2 = jo_r(c0, 7878) in
  let p_len = dot2 - dot1 - 1 in
  // Decode header into s[5632..] and strictly verify JSON + alg=="HS256"
  let hd = jwt_b64u_dec(c0, tok_off, dot1) in
  jo_r(hd, 2040) != 1 ? jo_w(jo_w(hd, 7881, 0), 7882, jo_err_b64_char()) :
  let hdec_len = jo_r(hd, 2041) in
  let hc = jo_copy(hd, 1024, 5632, hdec_len) in
  let ha = jo_hdr_alg_strict_ok(hc, hdec_len) in
  jo_r(ha, 7880) != 0 ? jo_w(jo_w(ha, 7881, 0), 7882, jo_r(ha, 7880)) :
  // Copy token into s[2048..] and key into s[3200..] for std/jwt_compact
  let t1 = jo_copy(ha, tok_off, 2048, tok_len) in
  let k1 = jo_copy(t1, key_off, 3200, key_len) in
  let vr = jwt_hs256_verify_run(k1, 2048, tok_len, 3200, key_len) in
  jo_r(vr, 192) != 1 ? jo_w(jo_w(vr, 7881, 0), 7882, jo_err_sig()) :
  // Decode payload into s[5120..] and verify RFC 7519 claims
  let pd = jwt_b64u_dec(vr, 2048 + dot1 + 1, p_len) in
  jo_r(pd, 2040) != 1 ? jo_w(jo_w(pd, 7881, 0), 7882, jo_err_b64_char()) :
  let pdec_len = jo_r(pd, 2041) in
  let pc = jo_copy(pd, 1024, 5120, pdec_len) in
  jo_verify_claims(pc, pdec_len, now_s, skew_s, iss_len, aud_len);

// Verify Authorization: Bearer <token> end-to-end
fn jo_verify_bearer(s:ints, hdr_off:int, hdr_len:int, key_off:int, key_len:int, now_s:int, skew_s:int, iss_len:int, aud_len:int) -> ints =
  let b = jo_parse_bearer(s, hdr_off, hdr_len) in
  jo_r(b, 7872) != 1 ? jo_w(jo_w(b, 7881, 0), 7882, jo_r(b, 7875)) :
  jo_verify_jwt(b, jo_r(b, 7873), jo_r(b, 7874), key_off, key_len, now_s, skew_s, iss_len, aud_len);

// ---- Fixture writers ----
// Key: "gs-jwt-secret-key" (17 B) at off
fn jo_put_key(s:ints, off:int) -> ints =
  let s1 = jo_w(jo_w(jo_w(jo_w(jo_w(s, off, 103), off+1, 115), off+2, 45), off+3, 106), off+4, 119) in
  let s2 = jo_w(jo_w(jo_w(jo_w(jo_w(s1, off+5, 116), off+6, 45), off+7, 115), off+8, 101), off+9, 99) in
  let s3 = jo_w(jo_w(jo_w(jo_w(jo_w(s2, off+10, 114), off+11, 101), off+12, 116), off+13, 45), off+14, 107) in
  jo_w(jo_w(s3, off+15, 101), off+16, 121);

// Expected iss: "auth.gs" (7 B) at 6144
fn jo_put_iss(s:ints) -> ints =
  let s1 = jo_w(jo_w(jo_w(jo_w(s, 6144, 97), 6145, 117), 6146, 116), 6147, 104) in
  jo_w(jo_w(jo_w(s1, 6148, 46), 6149, 103), 6150, 115);

// Expected aud: "api.gs" (6 B) at 6272
fn jo_put_aud(s:ints) -> ints =
  let s1 = jo_w(jo_w(jo_w(s, 6272, 97), 6273, 112), 6274, 105) in
  jo_w(jo_w(jo_w(s1, 6275, 46), 6276, 103), 6277, 115);

// Header: {"alg":"HS256","typ":"JWT"} (27 B) at off
fn jo_put_hdr_hs256(s:ints, off:int) -> ints =
  let s1 = jo_w(jo_w(jo_w(jo_w(jo_w(s, off, 123), off+1, 34), off+2, 97), off+3, 108), off+4, 103) in
  let s2 = jo_w(jo_w(jo_w(jo_w(jo_w(s1, off+5, 34), off+6, 58), off+7, 34), off+8, 72), off+9, 83) in
  let s3 = jo_w(jo_w(jo_w(jo_w(jo_w(s2, off+10, 50), off+11, 53), off+12, 54), off+13, 34), off+14, 44) in
  let s4 = jo_w(jo_w(jo_w(jo_w(jo_w(s3, off+15, 34), off+16, 116), off+17, 121), off+18, 112), off+19, 34) in
  let s5 = jo_w(jo_w(jo_w(jo_w(jo_w(s4, off+20, 58), off+21, 34), off+22, 74), off+23, 87), off+24, 84) in
  jo_w(jo_w(s5, off+25, 34), off+26, 125);

// Payload: {"iss":"auth.gs","aud":"api.gs","sub":"u1","jti":"j1","nbf":1000,"exp":2000} (74 B) at off
fn jo_put_pay_valid(s:ints, off:int) -> ints =
  let s1 = jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(s, off, 123), off+1, 34), off+2, 105), off+3, 115), off+4, 115), off+5, 34), off+6, 58), off+7, 34) in
  let s2 = jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(s1, off+8, 97), off+9, 117), off+10, 116), off+11, 104), off+12, 46), off+13, 103), off+14, 115), off+15, 34) in
  let s3 = jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(s2, off+16, 44), off+17, 34), off+18, 97), off+19, 117), off+20, 100), off+21, 34), off+22, 58), off+23, 34) in
  let s4 = jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(s3, off+24, 97), off+25, 112), off+26, 105), off+27, 46), off+28, 103), off+29, 115), off+30, 34), off+31, 44) in
  let s5 = jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(s4, off+32, 34), off+33, 115), off+34, 117), off+35, 98), off+36, 34), off+37, 58), off+38, 34), off+39, 117) in
  let s6 = jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(s5, off+40, 49), off+41, 34), off+42, 44), off+43, 34), off+44, 106), off+45, 116), off+46, 105), off+47, 34) in
  let s7 = jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(s6, off+48, 58), off+49, 34), off+50, 106), off+51, 49), off+52, 34), off+53, 44), off+54, 34), off+55, 110) in
  let s8 = jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(s7, off+56, 98), off+57, 102), off+58, 34), off+59, 58), off+60, 49), off+61, 48), off+62, 48), off+63, 48) in
  let s9 = jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(jo_w(s8, off+64, 44), off+65, 34), off+66, 101), off+67, 120), off+68, 112), off+69, 34), off+70, 58), off+71, 50) in
  jo_w(jo_w(jo_w(s9, off+72, 48), off+73, 48), off+74, 48);

// Encode canonical valid HS256 JWT into s[6656..], len at s[7900]
// Uses hdr at 2048 (27 B), pay at 2200 (76 B with closing '}'), key at 2400 (17 B), out at 2560
fn jo_encode_valid(s:ints) -> ints =
  let h = jo_put_hdr_hs256(s, 2048) in
  let p = jo_w(jo_put_pay_valid(h, 2200), 2275, 125) in
  let k = jo_put_key(p, 2400) in
  let e = jwt_hs256_encode_run(k, 2048, 27, 2200, 76, 2400, 17, 2560) in
  let tlen = jo_r(e, 194) in
  jo_w(jo_copy(e, 2560, 6656, tlen), 7900, tlen);

// Encode custom HS256 JWT with hdr at 2048 (hlen), pay at 2200 (plen), key at 2400 (17 B) -> s[4096..], len at s[7901]
fn jo_encode_custom(s:ints, hlen:int, plen:int) -> ints =
  let k = jo_put_key(s, 2400) in
  let e = jwt_hs256_encode_run(k, 2048, hlen, 2200, plen, 2400, 17, 2560) in
  let tlen = jo_r(e, 194) in
  jo_w(jo_copy(e, 2560, 4096, tlen), 7901, tlen);

// Put "Bearer " (7 B) at off
fn jo_put_bearer_prefix(s:ints, off:int, lower_b:int) -> ints =
  let b = lower_b == 1 ? 98 : 66 in
  let s1 = jo_w(jo_w(jo_w(jo_w(s, off, b), off+1, 101), off+2, 97), off+3, 114) in
  jo_w(jo_w(jo_w(s1, off+4, 101), off+5, 114), off+6, 32);

// Copy valid token into s[4096..] with prefix at s[4096..4102]
fn jo_make_bearer(s:ints, lower_b:int) -> ints =
  let tlen = jo_r(s, 7900) in
  let p = jo_put_bearer_prefix(s, 4096, lower_b) in
  jo_w(jo_copy(p, 6656, 4103, tlen), 7902, 7 + tlen);

// ==================== GROUP A: Roundtrip, Claims, Bearer & Skew (1..10) ====================

fn chk_01(s:ints) -> ints =
  // Valid HS256 JWT encode + JSON validity of header and payload
  let e = jo_encode_valid(s) in
  let ok_enc = jo_r(e, 192) == 1 && jo_r(e, 7900) > 40 ? 1 : 0 in
  let c1 = jo_copy(jo_put_hdr_hs256(e, 5632), 5632, 5632, 27) in
  let jh = std_json_stream_validate_run(c1, 5632, 27) in
  let ok_h = std_json_status(jh) == 1 ? 1 : 0 in
  let c2 = jo_w(jo_put_pay_valid(jh, 5120), 5195, 125) in
  let jp = std_json_stream_validate_run(c2, 5120, 76) in
  let ok_p = std_json_status(jp) == 1 ? 1 : 0 in
  jo_rec(jp, 1, (ok_enc == 1 && ok_h == 1 && ok_p == 1) ? 1 : 0);

fn chk_02(s:ints) -> ints =
  // Valid HS256 JWT verify roundtrip (constant-time HMAC-SHA256)
  let tlen = jo_r(s, 7900) in
  let s1 = jo_put_iss(jo_put_aud(jo_put_key(s, 7168))) in
  let v = jo_verify_jwt(s1, 6656, tlen, 7168, 17, 1500, 60, 7, 6) in
  jo_rec(v, 2, (jo_r(v, 7881) == 1 && jo_r(v, 7882) == 0) ? 1 : 0);

fn chk_03(s:ints) -> ints =
  // Verify exact RFC 7519 claims extraction on decoded payload (s[5120..])
  let s1 = jo_extract_str3(s, 5120, 76, 115, 117, 98) in
  let sub_ok = (jo_r(s1, 7895) == 1 && jo_r(s1, 7897) == 2 &&
                jo_r(s1, jo_r(s1, 7896)) == 117 && jo_r(s1, jo_r(s1, 7896) + 1) == 49) ? 1 : 0 in
  let s2 = jo_extract_str3(s1, 5120, 76, 106, 116, 105) in
  let jti_ok = (jo_r(s2, 7895) == 1 && jo_r(s2, 7897) == 2 &&
                jo_r(s2, jo_r(s2, 7896)) == 106 && jo_r(s2, jo_r(s2, 7896) + 1) == 49) ? 1 : 0 in
  jo_rec(s2, 3, (sub_ok == 1 && jti_ok == 1) ? 1 : 0);

fn chk_04(s:ints) -> ints =
  // Valid `Authorization: Bearer <token>` parsing (RFC 6750)
  let b = jo_make_bearer(s, 0) in
  let v = jo_verify_bearer(b, 4096, jo_r(b, 7902), 7168, 17, 1500, 60, 7, 6) in
  jo_rec(v, 4, (jo_r(v, 7881) == 1 && jo_r(v, 7882) == 0) ? 1 : 0);

fn chk_05(s:ints) -> ints =
  // Case-insensitive `bearer <token>` scheme accepted & verifies
  let b = jo_make_bearer(s, 1) in
  let v = jo_verify_bearer(b, 4096, jo_r(b, 7902), 7168, 17, 1500, 60, 7, 6) in
  jo_rec(v, 5, (jo_r(v, 7881) == 1 && jo_r(v, 7882) == 0) ? 1 : 0);

fn chk_06(s:ints) -> ints =
  // Exact nbf lower clock-skew boundary: now=940, nbf=1000, skew=60 -> 940+60 == 1000 PASS
  let v = jo_verify_jwt(s, 6656, jo_r(s, 7900), 7168, 17, 940, 60, 7, 6) in
  jo_rec(v, 6, (jo_r(v, 7881) == 1 && jo_r(v, 7882) == 0) ? 1 : 0);

fn chk_07(s:ints) -> ints =
  // Exact exp upper clock-skew boundary: now=2059, exp=2000, skew=60 -> 2059-60 == 1999 < 2000 PASS
  let v = jo_verify_jwt(s, 6656, jo_r(s, 7900), 7168, 17, 2059, 60, 7, 6) in
  jo_rec(v, 7, (jo_r(v, 7881) == 1 && jo_r(v, 7882) == 0) ? 1 : 0);

fn chk_08(s:ints) -> ints =
  // Max allowed clock skew (skew=300) PASS
  let v = jo_verify_jwt(s, 6656, jo_r(s, 7900), 7168, 17, 2299, 300, 7, 6) in
  jo_rec(v, 8, (jo_r(v, 7881) == 1 && jo_r(v, 7882) == 0) ? 1 : 0);

fn chk_09(s:ints) -> ints =
  // std/jwt_compact scalar layout validator
  let ok_hs = jwt_validate_layout(2, 36, 100, 43, jwt_alg_hs256()) == 0 ? 1 : 0 in
  let rej_none = jwt_validate_layout(2, 36, 100, 43, jwt_alg_none()) == jwt_err_alg() ? 1 : 0 in
  let rej_dots = jwt_validate_layout(1, 36, 100, 43, jwt_alg_hs256()) == jwt_err_dots() ? 1 : 0 in
  jo_rec(s, 9, (ok_hs == 1 && rej_none == 1 && rej_dots == 1) ? 1 : 0);

fn chk_10(s:ints) -> ints =
  // Truncated JSON payload rejected by std_json_stream_validate_run
  let c = jo_w(jo_put_pay_valid(s, 5120), 5195, 125) in
  let j_ok = std_json_stream_validate_run(c, 5120, 76) in
  let ok1 = std_json_status(j_ok) == 1 ? 1 : 0 in
  let j_bad = std_json_stream_validate_run(j_ok, 5120, 40) in
  let ok2 = std_json_status(j_bad) != 1 ? 1 : 0 in
  jo_rec(j_bad, 10, (ok1 == 1 && ok2 == 1) ? 1 : 0);

// ==================== GROUP B: Alg Confusion, Tamper & Sig Rejections (11..19) ====================

fn chk_11(s:ints) -> ints =
  // Fail-closed: alg="none" ({"alg":"none"}, 14 B)
  let h1 = jo_w(jo_w(jo_w(jo_w(jo_w(s, 2048, 123), 2049, 34), 2050, 97), 2051, 108), 2052, 103) in
  let h2 = jo_w(jo_w(jo_w(jo_w(jo_w(h1, 2053, 34), 2054, 58), 2055, 34), 2056, 110), 2057, 111) in
  let h3 = jo_w(jo_w(jo_w(jo_w(h2, 2058, 110), 2059, 101), 2060, 34), 2061, 125) in
  let p = jo_w(jo_put_pay_valid(h3, 2200), 2275, 125) in
  let e = jo_encode_custom(p, 14, 76) in
  let v = jo_verify_jwt(e, 4096, jo_r(e, 7901), 7168, 17, 1500, 60, 7, 6) in
  jo_rec(v, 11, (jo_r(v, 7881) == 0 && jo_r(v, 7882) == jo_err_hdr_alg()) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  // Fail-closed: alg="NONE" (case variant, {"alg":"NONE"}, 14 B)
  let h1 = jo_w(jo_w(jo_w(jo_w(jo_w(s, 2048, 123), 2049, 34), 2050, 97), 2051, 108), 2052, 103) in
  let h2 = jo_w(jo_w(jo_w(jo_w(jo_w(h1, 2053, 34), 2054, 58), 2055, 34), 2056, 78), 2057, 79) in
  let h3 = jo_w(jo_w(jo_w(jo_w(h2, 2058, 78), 2059, 69), 2060, 34), 2061, 125) in
  let p = jo_w(jo_put_pay_valid(h3, 2200), 2275, 125) in
  let e = jo_encode_custom(p, 14, 76) in
  let v = jo_verify_jwt(e, 4096, jo_r(e, 7901), 7168, 17, 1500, 60, 7, 6) in
  jo_rec(v, 12, (jo_r(v, 7881) == 0 && jo_r(v, 7882) == jo_err_hdr_alg()) ? 1 : 0);

fn chk_13(s:ints) -> ints =
  // Fail-closed: alg="RS256" confusion ({"alg":"RS256"}, 15 B)
  let h1 = jo_w(jo_w(jo_w(jo_w(jo_w(s, 2048, 123), 2049, 34), 2050, 97), 2051, 108), 2052, 103) in
  let h2 = jo_w(jo_w(jo_w(jo_w(jo_w(h1, 2053, 34), 2054, 58), 2055, 34), 2056, 82), 2057, 83) in
  let h3 = jo_w(jo_w(jo_w(jo_w(jo_w(h2, 2058, 50), 2059, 53), 2060, 54), 2061, 34), 2062, 125) in
  let p = jo_w(jo_put_pay_valid(h3, 2200), 2275, 125) in
  let e = jo_encode_custom(p, 15, 76) in
  let v = jo_verify_jwt(e, 4096, jo_r(e, 7901), 7168, 17, 1500, 60, 7, 6) in
  jo_rec(v, 13, (jo_r(v, 7881) == 0 && jo_r(v, 7882) == jo_err_hdr_alg()) ? 1 : 0);

fn chk_14(s:ints) -> ints =
  // Fail-closed: alg="HS384" unsupported HMAC ({"alg":"HS384"}, 15 B)
  let h1 = jo_w(jo_w(jo_w(jo_w(jo_w(s, 2048, 123), 2049, 34), 2050, 97), 2051, 108), 2052, 103) in
  let h2 = jo_w(jo_w(jo_w(jo_w(jo_w(h1, 2053, 34), 2054, 58), 2055, 34), 2056, 72), 2057, 83) in
  let h3 = jo_w(jo_w(jo_w(jo_w(jo_w(h2, 2058, 51), 2059, 56), 2060, 52), 2061, 34), 2062, 125) in
  let p = jo_w(jo_put_pay_valid(h3, 2200), 2275, 125) in
  let e = jo_encode_custom(p, 15, 76) in
  let v = jo_verify_jwt(e, 4096, jo_r(e, 7901), 7168, 17, 1500, 60, 7, 6) in
  jo_rec(v, 14, (jo_r(v, 7881) == 0 && jo_r(v, 7882) == jo_err_hdr_alg()) ? 1 : 0);

fn chk_15(s:ints) -> ints =
  // Fail-closed: alg="RS256" with smuggled "kid":"HS256" (must NOT match HS256!)
  // {"alg":"RS256","kid":"HS256"} (29 B)
  let h1 = jo_w(jo_w(jo_w(jo_w(jo_w(s, 2048, 123), 2049, 34), 2050, 97), 2051, 108), 2052, 103) in
  let h2 = jo_w(jo_w(jo_w(jo_w(jo_w(h1, 2053, 34), 2054, 58), 2055, 34), 2056, 82), 2057, 83) in
  let h3 = jo_w(jo_w(jo_w(jo_w(jo_w(h2, 2058, 50), 2059, 53), 2060, 54), 2061, 34), 2062, 44) in
  let h4 = jo_w(jo_w(jo_w(jo_w(jo_w(h3, 2063, 34), 2064, 107), 2065, 105), 2066, 100), 2067, 34) in
  let h5 = jo_w(jo_w(jo_w(jo_w(jo_w(h4, 2068, 58), 2069, 34), 2070, 72), 2071, 83), 2072, 50) in
  let h6 = jo_w(jo_w(jo_w(jo_w(h5, 2073, 53), 2074, 54), 2075, 34), 2076, 125) in
  let p = jo_w(jo_put_pay_valid(h6, 2200), 2275, 125) in
  let e = jo_encode_custom(p, 29, 76) in
  let v = jo_verify_jwt(e, 4096, jo_r(e, 7901), 7168, 17, 1500, 60, 7, 6) in
  jo_rec(v, 15, (jo_r(v, 7881) == 0 && jo_r(v, 7882) == jo_err_hdr_alg()) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  // Fail-closed: 1-bit tamper in header b64url (flip bit 0 of byte 2)
  let tlen = jo_r(s, 7900) in
  let c = jo_copy(s, 6656, 4096, tlen) in
  let t = jo_w(c, 4098, jo_r(c, 4098) ^ 1) in
  let v = jo_verify_jwt(t, 4096, tlen, 7168, 17, 1500, 60, 7, 6) in
  jo_rec(v, 16, jo_r(v, 7881) == 0 ? 1 : 0);

fn chk_17(s:ints) -> ints =
  // Fail-closed: 1-bit tamper in payload b64url
  let tlen = jo_r(s, 7900) in
  let c = jo_copy(s, 6656, 4096, tlen) in
  let t = jo_w(c, 4096 + 45, jo_r(c, 4096 + 45) ^ 1) in
  let v = jo_verify_jwt(t, 4096, tlen, 7168, 17, 1500, 60, 7, 6) in
  jo_rec(v, 17, (jo_r(v, 7881) == 0 && jo_r(v, 7882) == jo_err_sig()) ? 1 : 0);

fn chk_18(s:ints) -> ints =
  // Fail-closed: 1-bit tamper in signature b64url
  let tlen = jo_r(s, 7900) in
  let c = jo_copy(s, 6656, 4096, tlen) in
  let t = jo_w(c, 4096 + tlen - 3, jo_r(c, 4096 + tlen - 3) ^ 1) in
  let v = jo_verify_jwt(t, 4096, tlen, 7168, 17, 1500, 60, 7, 6) in
  jo_rec(v, 18, (jo_r(v, 7881) == 0 && jo_r(v, 7882) == jo_err_sig()) ? 1 : 0);

fn chk_19(s:ints) -> ints =
  // Fail-closed: wrong HMAC signing key (1-bit key flip)
  let tlen = jo_r(s, 7900) in
  let wk = jo_w(jo_put_key(s, 4600), 4600, jo_r(s, 7168) ^ 1) in
  let v = jo_verify_jwt(wk, 6656, tlen, 4600, 17, 1500, 60, 7, 6) in
  jo_rec(v, 19, (jo_r(v, 7881) == 0 && jo_r(v, 7882) == jo_err_sig()) ? 1 : 0);

// ==================== GROUP C: Claims, B64url, Trailing Garbage & CRLF (20..30) ====================

fn chk_20(s:ints) -> ints =
  // Fail-closed: expired exp (now=2060, exp=2000, skew=60 -> now-skew == exp)
  let v = jo_verify_jwt(s, 6656, jo_r(s, 7900), 7168, 17, 2060, 60, 7, 6) in
  jo_rec(v, 20, (jo_r(v, 7881) == 0 && jo_r(v, 7882) == jo_err_time()) ? 1 : 0);

fn chk_21(s:ints) -> ints =
  // Fail-closed: not-yet-valid nbf (now=939, nbf=1000, skew=60 -> now+skew < nbf)
  let v = jo_verify_jwt(s, 6656, jo_r(s, 7900), 7168, 17, 939, 60, 7, 6) in
  jo_rec(v, 21, (jo_r(v, 7881) == 0 && jo_r(v, 7882) == jo_err_time()) ? 1 : 0);

fn chk_22(s:ints) -> ints =
  // Fail-closed: clock skew out of bounds (skew=-1 and skew=301)
  let v1 = jo_verify_jwt(s, 6656, jo_r(s, 7900), 7168, 17, 1500, -1, 7, 6) in
  let ok1 = (jo_r(v1, 7881) == 0 && jo_r(v1, 7882) == jo_err_time()) ? 1 : 0 in
  let v2 = jo_verify_jwt(v1, 6656, jo_r(v1, 7900), 7168, 17, 1500, 301, 7, 6) in
  let ok2 = (jo_r(v2, 7881) == 0 && jo_r(v2, 7882) == jo_err_time()) ? 1 : 0 in
  jo_rec(v2, 22, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_23(s:ints) -> ints =
  // Fail-closed: wrong iss ("evil.gs" expected vs "auth.gs" in token)
  let s1 = jo_w(s, 6144, 101) in // 'e'
  let v = jo_verify_jwt(s1, 6656, jo_r(s1, 7900), 7168, 17, 1500, 60, 7, 6) in
  let ok = (jo_r(v, 7881) == 0 && jo_r(v, 7882) == jo_err_iss()) ? 1 : 0 in
  jo_rec(jo_put_iss(v), 23, ok);

fn chk_24(s:ints) -> ints =
  // Fail-closed: wrong aud ("xapi.gs" expected vs "api.gs" in token)
  let s1 = jo_w(s, 6272, 120) in // 'x'
  let v = jo_verify_jwt(s1, 6656, jo_r(s1, 7900), 7168, 17, 1500, 60, 7, 6) in
  let ok = (jo_r(v, 7881) == 0 && jo_r(v, 7882) == jo_err_aud()) ? 1 : 0 in
  jo_rec(jo_put_aud(v), 24, ok);

fn chk_25(s:ints) -> ints =
  // Fail-closed: empty sub ("sub":"") rejected
  let h = jo_put_hdr_hs256(s, 2048) in
  let p = jo_w(jo_put_pay_valid(h, 2200), 2275, 125) in
  // Replace "u1" at 2239..2240 with """" by compacting: {"iss":"auth.gs","aud":"api.gs","sub":"","jti":"j1","nbf":1000,"exp":2000} (74 B)
  let p1 = jo_w(p, 2239, 34) in
  let p2 = jo_copy(p1, 2242, 2240, 34) in
  let e = jo_encode_custom(p2, 27, 74) in
  let v = jo_verify_jwt(e, 4096, jo_r(e, 7901), 7168, 17, 1500, 60, 7, 6) in
  jo_rec(v, 25, (jo_r(v, 7881) == 0 && jo_r(v, 7882) == jo_err_sub()) ? 1 : 0);

fn chk_26(s:ints) -> ints =
  // Fail-closed: bad Base64url characters ('+', '/', '=' padding)
  let tlen = jo_r(s, 7900) in
  let c1 = jo_w(jo_copy(s, 6656, 4096, tlen), 4099, 43) in // '+'
  let v1 = jo_verify_jwt(c1, 4096, tlen, 7168, 17, 1500, 60, 7, 6) in
  let ok1 = (jo_r(v1, 7881) == 0 && jo_r(v1, 7882) == jo_err_b64_char()) ? 1 : 0 in
  let c2 = jo_w(jo_copy(v1, 6656, 4096, tlen), 4099, 47) in // '/'
  let v2 = jo_verify_jwt(c2, 4096, tlen, 7168, 17, 1500, 60, 7, 6) in
  let ok2 = (jo_r(v2, 7881) == 0 && jo_r(v2, 7882) == jo_err_b64_char()) ? 1 : 0 in
  let c3 = jo_w(jo_copy(v2, 6656, 4096, tlen), 4096 + tlen - 1, 61) in // '='
  let v3 = jo_verify_jwt(c3, 4096, tlen, 7168, 17, 1500, 60, 7, 6) in
  let ok3 = (jo_r(v3, 7881) == 0 && jo_r(v3, 7882) == jo_err_b64_char()) ? 1 : 0 in
  jo_rec(v3, 26, (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

fn chk_27(s:ints) -> ints =
  // Fail-closed: invalid Base64url length (sig segment truncated to rem4 == 1)
  let tlen = jo_r(s, 7900) in
  let c = jo_copy(s, 6656, 4096, tlen) in
  // Valid HS256 sig is 43 b64url chars (43%4==3). Drop 2 chars -> 41 (41%4==1)
  let v = jo_verify_jwt(c, 4096, tlen - 2, 7168, 17, 1500, 60, 7, 6) in
  jo_rec(v, 27, (jo_r(v, 7881) == 0 && jo_r(v, 7882) == jo_err_b64_char()) ? 1 : 0);

fn chk_28(s:ints) -> ints =
  // Fail-closed: trailing garbage (3rd dot `.x` and trailing ` junk` in Bearer header)
  let tlen = jo_r(s, 7900) in
  let c1 = jo_w(jo_w(jo_copy(s, 6656, 4096, tlen), 4096 + tlen, 46), 4097 + tlen, 120) in
  let v1 = jo_verify_jwt(c1, 4096, tlen + 2, 7168, 17, 1500, 60, 7, 6) in
  let ok1 = (jo_r(v1, 7881) == 0 && jo_r(v1, 7882) == jo_err_dots()) ? 1 : 0 in
  let b = jo_make_bearer(v1, 0) in
  let blen = jo_r(b, 7902) in
  let bj = jo_w(jo_w(jo_w(b, 4096 + blen, 32), 4097 + blen, 120), 4098 + blen, 121) in
  let v2 = jo_verify_bearer(bj, 4096, blen + 3, 7168, 17, 1500, 60, 7, 6) in
  let ok2 = (jo_r(v2, 7881) == 0 && jo_r(v2, 7882) == jo_err_hdr_trail()) ? 1 : 0 in
  jo_rec(v2, 28, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_29(s:ints) -> ints =
  // Fail-closed: CRLF / NUL header injection inside Authorization: Bearer
  let b = jo_make_bearer(s, 0) in
  let blen = jo_r(b, 7902) in
  let b1 = jo_w(jo_w(b, 4096 + blen, 13), 4097 + blen, 10) in // \r\n
  let v1 = jo_verify_bearer(b1, 4096, blen + 2, 7168, 17, 1500, 60, 7, 6) in
  let ok1 = (jo_r(v1, 7881) == 0 && jo_r(v1, 7882) == jo_err_hdr_crlf()) ? 1 : 0 in
  let b2 = jo_w(v1, 4096 + blen, 0) in // \0
  let v2 = jo_verify_bearer(b2, 4096, blen + 1, 7168, 17, 1500, 60, 7, 6) in
  let ok2 = (jo_r(v2, 7881) == 0 && jo_r(v2, 7882) == jo_err_hdr_crlf()) ? 1 : 0 in
  jo_rec(v2, 29, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_30(s:ints) -> ints =
  // Fail-closed: wrong Authorization scheme ("Basic "), empty ("Bearer "), no space ("Bearer<tok>")
  let b = jo_make_bearer(s, 0) in
  let blen = jo_r(b, 7902) in
  let b1 = jo_w(b, 4096, 65) in // "Aearer ..."
  let v1 = jo_verify_bearer(b1, 4096, blen, 7168, 17, 1500, 60, 7, 6) in
  let ok1 = (jo_r(v1, 7881) == 0 && jo_r(v1, 7882) == jo_err_hdr_scheme()) ? 1 : 0 in
  let b2 = jo_put_bearer_prefix(v1, 4096, 0) in
  let v2 = jo_verify_bearer(b2, 4096, 7, 7168, 17, 1500, 60, 7, 6) in
  let ok2 = (jo_r(v2, 7881) == 0 && jo_r(v2, 7882) == jo_err_hdr_scheme()) ? 1 : 0 in
  let b3 = jo_w(jo_put_bearer_prefix(v2, 4096, 0), 4102, 120) in // "Bearerx..."
  let v3 = jo_verify_bearer(b3, 4096, 12, 7168, 17, 1500, 60, 7, 6) in
  let ok3 = (jo_r(v3, 7881) == 0 && jo_r(v3, 7882) == jo_err_hdr_scheme()) ? 1 : 0 in
  jo_rec(v3, 30, (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

// ==================== Orchestration ====================

fn run_a(s:ints) -> ints =
  chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))));

fn run_b(s:ints) -> ints =
  chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(s)))))))));

fn run_c(s:ints) -> ints =
  chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(s)))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(jo_sum_step, 10, jo_w(s, 7930, 0), 7944, 7930) in
  let s2 = iterate(jo_sum_step, 9, jo_w(s1, 7931, 0), 7954, 7931) in
  let s3 = iterate(jo_sum_step, 11, jo_w(s2, 7932, 0), 7963, 7932) in
  let a_ok = jo_r(s3, 7930) == 10 ? 1 : 0 in
  let b_ok = jo_r(s3, 7931) == 9 ? 1 : 0 in
  let c_ok = jo_r(s3, 7932) == 11 ? 1 : 0 in
  let passed = jo_r(s3, 7937) in
  let total = jo_r(s3, 7938) in
  let ok = (passed == 30 && total == 30 && a_ok == 1 && b_ok == 1 && c_ok == 1) ? 1 : 0 in
  jo_w(jo_w(jo_w(jo_w(jo_w(s3, 7936, ok), 7940, a_ok), 7941, b_ok), 7942, c_ok), 7943, 1247237170);

fn main(s:ints) -> ints =
  finish(run_c(run_b(run_a(jo_zero(s, 7936, 48)))));
