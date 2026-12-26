// Standalone Pure-GS Zero-Libc OAuth 2.0 PKCE (RFC 7636) & OIDC Discovery/JWKS/ID-token Gate
// Subsystem: selfhost-pure-gs/integrations/oidc-pkce-pure-gs/oidc_pkce_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Reuses std/sha256.gs read-only (no edits to std/).
// Strict single-use linear s:ints passing and pure iterate(...) loops (zero recursion)
// per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Error codes:
//   0  = OK
//   1  = ERR_PKCE_VER_LEN
//   2  = ERR_PKCE_VER_CHAR
//   3  = ERR_PKCE_METHOD_INVALID
//   4  = ERR_PKCE_METHOD_FORBIDDEN (plain in strict mode)
//   5  = ERR_PKCE_MISMATCH
//   6  = ERR_SHA256_FAIL
//   7  = ERR_URL_SCHEME (not https://)
//   8  = ERR_URL_USERINFO (@ in authority)
//   9  = ERR_URL_BAD_CHAR (control/whitespace)
//   10 = ERR_URL_HOST (empty/invalid authority)
//   11 = ERR_URL_QUERY_FRAG (forbidden ? or # on issuer)
//   12 = ERR_ISS_MISMATCH
//   13 = ERR_JWKS_EMPTY_KID
//   14 = ERR_JWKS_DUP_KID
//   15 = ERR_JWKS_NOT_FOUND
//   16 = ERR_JWKS_BAD_USE
//   17 = ERR_JWKS_BAD_KTY_ALG
//   18 = ERR_STATE_EMPTY
//   19 = ERR_STATE_MISMATCH
//   20 = ERR_NONCE_EMPTY
//   21 = ERR_NONCE_MISMATCH
//   22 = ERR_AUD_MISMATCH
//   23 = ERR_SKEW_BOUNDS
//   24 = ERR_EXP
//   25 = ERR_IAT_FUTURE
//   26 = ERR_NBF
//   27 = ERR_EXP_LE_IAT
//   28 = ERR_ALG_NONE
//   29 = ERR_ALG_UNSUPPORTED
//   30 = ERR_PAYLOAD_TAMPER
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..255]     : std/sha256.gs scratch workspace (digest output s[96..127], status s[192..194])
//   s[256..1023]  : SHA-256 input buffer (msg_off >= 256)
//   s[1024..1151] : Base64url(no-pad) output buffer (43 bytes for SHA-256 digest)
//   s[1200..1599] : PKCE verifier/challenge staging buffers
//   s[1600..2559] : OIDC Discovery URL staging buffers
//   s[2560..3071] : JWKS key table (8 keys x 64 words)
//   s[3584..4095] : ID-token / callback staging buffers
//   s[4096..4159] : Function result / scratch registers
//   s[7936..7943] : Gate summary (overall_ok, passed, total, last_fail, pkce_ok, oidc_jwks_ok, idtoken_ok, magic)
//   s[7944..7979] : Per-check PASS(1)/FAIL(0) flags for checks 1..36

import std/sha256

// ---------------------------------------------------------------------------
// Low-level linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, count:int) -> ints =
  iterate(zero_step, count, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  w(s, dst + i, r(s, src + i));
fn copy_range(s:ints, src:int, dst:int, count:int) -> ints =
  iterate(copy_step, count, s, src, dst);

fn ascii_lower(c:int) -> int =
  let b = u32_and(c, 255) in
  (b >= 65 && b <= 90) ? (b + 32) : b;

// Constant-time byte slice comparison (accumulates XOR diff into s[4096], no early exit)
fn ct_eq_step(s:ints, i:int, a_off:int, b_off:int) -> ints =
  let d = u32_xor(u32_and(r(s, a_off + i), 255), u32_and(r(s, b_off + i), 255)) in
  w(s, 4096, u32_or(r(s, 4096), d));

fn ct_eq_bytes(s:ints, a_off:int, a_len:int, b_off:int, b_len:int) -> ints =
  let s0 = w(s, 4096, a_len == b_len ? 0 : 1) in
  let n = a_len < b_len ? a_len : b_len in
  let s1 = iterate(ct_eq_step, n, s0, a_off, b_off) in
  w(s1, 4097, r(s1, 4096) == 0 ? 1 : 0);

// ---------------------------------------------------------------------------
// Base64url (no padding, RFC 4648 §5) encoder for 32-byte SHA-256 digest -> 43 chars
// ---------------------------------------------------------------------------
fn b64u_char(v:int) -> int =
  let x = u32_and(v, 63) in
  x < 26 ? (65 + x) :
  x < 52 ? (97 + x - 26) :
  x < 62 ? (48 + x - 52) :
  x == 62 ? 45 : 95; // '-' = 45, '_' = 95

fn b64u_tri_step(s:ints, i:int, src:int, dst:int) -> ints =
  let b0 = u32_and(r(s, src + i * 3), 255) in
  let b1 = u32_and(r(s, src + i * 3 + 1), 255) in
  let b2 = u32_and(r(s, src + i * 3 + 2), 255) in
  let c0 = b64u_char(u32_shr(b0, 2)) in
  let c1 = b64u_char(u32_or(u32_shl(u32_and(b0, 3), 4), u32_shr(b1, 4))) in
  let c2 = b64u_char(u32_or(u32_shl(u32_and(b1, 15), 2), u32_shr(b2, 6))) in
  let c3 = b64u_char(u32_and(b2, 63)) in
  let o = dst + i * 4 in
  w(w(w(w(s, o, c0), o + 1, c1), o + 2, c2), o + 3, c3);

// Encodes exactly 32 bytes at s[src..src+31] into 43 base64url no-pad chars at s[dst..dst+42]
fn b64u_encode_32(s:ints, src:int, dst:int) -> ints =
  let s1 = iterate(b64u_tri_step, 10, s, src, dst) in
  let b30 = u32_and(r(s1, src + 30), 255) in
  let b31 = u32_and(r(s1, src + 31), 255) in
  let c40 = b64u_char(u32_shr(b30, 2)) in
  let c41 = b64u_char(u32_or(u32_shl(u32_and(b30, 3), 4), u32_shr(b31, 4))) in
  let c42 = b64u_char(u32_shl(u32_and(b31, 15), 2)) in
  w(w(w(s1, dst + 40, c40), dst + 41, c41), dst + 42, c42);

// ---------------------------------------------------------------------------
// 1. OAuth 2.0 PKCE (RFC 7636)
// ---------------------------------------------------------------------------
fn pkce_is_unreserved(c:int) -> int =
  let b = u32_and(c, 255) in
  ((b >= 65 && b <= 90) || (b >= 97 && b <= 122) || (b >= 48 && b <= 57) ||
   b == 45 || b == 46 || b == 95 || b == 126) ? 1 : 0;

fn pkce_char_step(s:ints, i:int, off:int) -> ints =
  let ok = pkce_is_unreserved(r(s, off + i)) in
  ok == 0 ? w(s, 4098, 0) : s;

// Result in s[4100]=ok, s[4101]=err
fn pkce_validate_verifier(s:ints, off:int, len:int) -> ints =
  (len < 43 || len > 128) ? w(w(s, 4100, 0), 4101, 1) :
  let s1 = iterate(pkce_char_step, len, w(s, 4098, 1), off) in
  r(s1, 4098) == 1 ? w(w(s1, 4100, 1), 4101, 0) : w(w(s1, 4100, 0), 4101, 2);

// Computes S256 challenge of verifier s[ver_off..ver_off+ver_len-1] into s[1024..1066]
// Result in s[4100]=ok, s[4101]=err, s[4102]=out_len (43)
fn pkce_compute_s256(s:ints, ver_off:int, ver_len:int) -> ints =
  let v = pkce_validate_verifier(s, ver_off, ver_len) in
  r(v, 4100) != 1 ? v :
  let s1 = copy_range(v, ver_off, 256, ver_len) in
  let s2 = std_sha256_digest_bytes_run(s1, 256, ver_len) in
  (r(s2, 192) != 1 || r(s2, 193) != 0 || r(s2, 194) != 32) ?
    w(w(s2, 4100, 0), 4101, 6) :
  let s3 = b64u_encode_32(s2, 96, 1024) in
  w(w(w(s3, 4100, 1), 4101, 0), 4102, 43);

// method: 1 = S256, 2 = plain; strict: 1 = forbid plain
// Result in s[4100]=ok, s[4101]=err
fn pkce_verify_challenge(s:ints, ver_off:int, ver_len:int, ch_off:int, ch_len:int, method:int, strict:int) -> ints =
  (method != 1 && method != 2) ? w(w(s, 4100, 0), 4101, 3) :
  (method == 2 && strict == 1) ? w(w(s, 4100, 0), 4101, 4) :
  let v = pkce_validate_verifier(s, ver_off, ver_len) in
  r(v, 4100) != 1 ? v :
  method == 2 ? (
    let c = ct_eq_bytes(v, ver_off, ver_len, ch_off, ch_len) in
    r(c, 4097) == 1 ? w(w(c, 4100, 1), 4101, 0) : w(w(c, 4100, 0), 4101, 5)
  ) : (
    let h = pkce_compute_s256(v, ver_off, ver_len) in
    r(h, 4100) != 1 ? h :
    let c = ct_eq_bytes(h, 1024, 43, ch_off, ch_len) in
    r(c, 4097) == 1 ? w(w(c, 4100, 1), 4101, 0) : w(w(c, 4100, 0), 4101, 5)
  );

// ---------------------------------------------------------------------------
// 2. OIDC Discovery URL & Issuer Exact Match
// ---------------------------------------------------------------------------
// Scratch: s[4104]=err, s[4105]=in_authority, s[4106]=host_len, s[4107]=has_query_frag
fn url_scan_step(s:ints, i:int, off:int) -> ints =
  let c = u32_and(r(s, off + i), 255) in
  let bad = (c <= 32 || c >= 127) ? 1 : 0 in
  let s1 = (bad == 1 && r(s, 4104) == 0) ? w(s, 4104, 9) : s in
  let in_auth = r(s1, 4105) in
  let is_delim = (c == 47 || c == 63 || c == 35) ? 1 : 0 in // '/', '?', '#'
  let s2 = (c == 63 || c == 35) ? w(s1, 4107, 1) : s1 in
  (in_auth == 1 && is_delim == 1) ? w(s2, 4105, 0) :
  (in_auth == 1 && c == 64 && r(s2, 4104) == 0) ? w(s2, 4104, 8) : // '@' userinfo
  (in_auth == 1) ? w(s2, 4106, r(s2, 4106) + 1) : s2;

// Validates strict https:// URL (no http downgrade, no userinfo, non-empty host, no ctl/space)
// forbid_qf: 1 rejects '?' or '#' (required for issuer)
// Result in s[4110]=ok, s[4111]=err
fn validate_https_url(s:ints, off:int, len:int, forbid_qf:int) -> ints =
  len < 9 ? w(w(s, 4110, 0), 4111, 7) :
  let ok_scheme = (
    r(s, off) == 104 && r(s, off + 1) == 116 && r(s, off + 2) == 116 && r(s, off + 3) == 112 &&
    r(s, off + 4) == 115 && r(s, off + 5) == 58 && r(s, off + 6) == 47 && r(s, off + 7) == 47
  ) ? 1 : 0 in
  ok_scheme == 0 ? w(w(s, 4110, 0), 4111, 7) :
  let s0 = w(w(w(w(s, 4104, 0), 4105, 1), 4106, 0), 4107, 0) in
  let s1 = iterate(url_scan_step, len - 8, s0, off + 8) in
  r(s1, 4104) != 0 ? w(w(s1, 4110, 0), 4111, r(s1, 4104)) :
  r(s1, 4106) <= 0 ? w(w(s1, 4110, 0), 4111, 10) :
  (r(s1, off + 8) == 46 || r(s1, off + 8) == 58) ? w(w(s1, 4110, 0), 4111, 10) :
  (forbid_qf == 1 && r(s1, 4107) == 1) ? w(w(s1, 4110, 0), 4111, 11) :
  w(w(s1, 4110, 1), 4111, 0);

// Result in s[4110]=ok, s[4111]=err
fn validate_issuer_match(s:ints, exp_off:int, exp_len:int, disc_off:int, disc_len:int) -> ints =
  let u1 = validate_https_url(s, exp_off, exp_len, 1) in
  r(u1, 4110) != 1 ? u1 :
  let u2 = validate_https_url(u1, disc_off, disc_len, 1) in
  r(u2, 4110) != 1 ? u2 :
  let c = ct_eq_bytes(u2, exp_off, exp_len, disc_off, disc_len) in
  r(c, 4097) == 1 ? w(w(c, 4110, 1), 4111, 0) : w(w(c, 4110, 0), 4111, 12);

// Validates full discovery metadata (issuer match + auth/token/jwks_uri strict HTTPS)
fn validate_discovery_doc(
  s:ints,
  exp_iss_off:int, exp_iss_len:int,
  disc_iss_off:int, disc_iss_len:int,
  auth_off:int, auth_len:int,
  tok_off:int, tok_len:int,
  jwks_off:int, jwks_len:int
) -> ints =
  let s1 = validate_issuer_match(s, exp_iss_off, exp_iss_len, disc_iss_off, disc_iss_len) in
  r(s1, 4110) != 1 ? s1 :
  let s2 = validate_https_url(s1, auth_off, auth_len, 0) in
  r(s2, 4110) != 1 ? s2 :
  let s3 = validate_https_url(s2, tok_off, tok_len, 0) in
  r(s3, 4110) != 1 ? s3 :
  validate_https_url(s3, jwks_off, jwks_len, 0);

// ---------------------------------------------------------------------------
// 3. JWKS Key Table (max 8 keys, stride 64 words at s[2560..3071])
// Slot layout:
//   base+0  = kid_len
//   base+1  = kty (1=RSA, 2=EC, 3=OKP)
//   base+2  = use (1=sig, 2=enc)
//   base+3  = alg (0=unspecified, 1=RS256, 2=ES256, 3=EdDSA)
//   base+4..35 = kid bytes (max 32)
// ---------------------------------------------------------------------------
fn jwks_base(idx:int) -> int = 2560 + idx * 64;

fn jwks_dup_inner(s:ints, j:int, i:int, count:int) -> ints =
  (j <= i || j >= count) ? s :
  let bi = jwks_base(i) in
  let bj = jwks_base(j) in
  let li = r(s, bi) in
  let lj = r(s, bj) in
  (li == 0 || lj == 0) ? s :
  let c = ct_eq_bytes(s, bi + 4, li, bj + 4, lj) in
  r(c, 4097) == 1 ? w(c, 4122, 1) : c;

fn jwks_dup_outer(s:ints, i:int, count:int) -> ints =
  iterate(jwks_dup_inner, count, s, i, count);

fn jwks_has_dup(s:ints, count:int) -> ints =
  iterate(jwks_dup_outer, count, w(s, 4122, 0), count);

fn kty_matches_alg(kty:int, alg:int) -> int =
  ((alg == 1 && kty == 1) || (alg == 2 && kty == 2) || (alg == 3 && kty == 3)) ? 1 : 0;

fn jwks_find_step(s:ints, i:int, want_kid_off:int, want_kid_len:int, want_alg:int) -> ints =
  r(s, 4123) >= 0 ? s :
  let b = jwks_base(i) in
  let kl = r(s, b) in
  let c = ct_eq_bytes(s, b + 4, kl, want_kid_off, want_kid_len) in
  r(c, 4097) != 1 ? c :
  let use_v = r(c, b + 2) in
  let kty_v = r(c, b + 1) in
  let alg_v = r(c, b + 3) in
  use_v != 1 ? w(w(c, 4120, 0), 4121, 16) :
  (kty_matches_alg(kty_v, want_alg) != 1 || (alg_v != 0 && alg_v != want_alg)) ?
    w(w(c, 4120, 0), 4121, 17) :
  w(w(w(c, 4123, i), 4120, 1), 4121, 0);

// Result in s[4120]=ok, s[4121]=err, s[4123]=selected_idx (-1 if none)
fn jwks_select_key(s:ints, count:int, want_kid_off:int, want_kid_len:int, want_alg:int) -> ints =
  want_kid_len <= 0 ? w(w(w(s, 4120, 0), 4121, 13), 4123, -1) :
  (want_alg != 1 && want_alg != 2 && want_alg != 3) ? w(w(w(s, 4120, 0), 4121, 29), 4123, -1) :
  let d = jwks_has_dup(s, count) in
  r(d, 4122) == 1 ? w(w(w(d, 4120, 0), 4121, 14), 4123, -1) :
  let s0 = w(w(w(d, 4120, 0), 4121, 15), 4123, -1) in
  iterate(jwks_find_step, count, s0, want_kid_off, want_kid_len, want_alg);

// ---------------------------------------------------------------------------
// 4. ID-token & Callback Guards (state, nonce, claims, alg:none, tamper)
// ---------------------------------------------------------------------------
// Result in s[4130]=ok, s[4131]=err
fn validate_callback_state(s:ints, exp_off:int, exp_len:int, got_off:int, got_len:int) -> ints =
  (exp_len <= 0 || got_len <= 0) ? w(w(s, 4130, 0), 4131, 18) :
  let c = ct_eq_bytes(s, exp_off, exp_len, got_off, got_len) in
  r(c, 4097) == 1 ? w(w(c, 4130, 1), 4131, 0) : w(w(c, 4130, 0), 4131, 19);

fn validate_nonce(s:ints, exp_off:int, exp_len:int, got_off:int, got_len:int) -> ints =
  (exp_len <= 0 || got_len <= 0) ? w(w(s, 4130, 0), 4131, 20) :
  let c = ct_eq_bytes(s, exp_off, exp_len, got_off, got_len) in
  r(c, 4097) == 1 ? w(w(c, 4130, 1), 4131, 0) : w(w(c, 4130, 0), 4131, 21);

// Validates iss, aud, nonce, and exp/iat/nbf with clock_skew in [0, 300]
// Result in s[4130]=ok, s[4131]=err
fn validate_id_token_claims(
  s:ints,
  exp_iss_off:int, exp_iss_len:int, tok_iss_off:int, tok_iss_len:int,
  exp_aud_off:int, exp_aud_len:int, tok_aud_off:int, tok_aud_len:int,
  exp_nonce_off:int, exp_nonce_len:int, tok_nonce_off:int, tok_nonce_len:int,
  iat:int, nbf:int, exp_t:int, now_t:int, skew:int
) -> ints =
  (skew < 0 || skew > 300) ? w(w(s, 4130, 0), 4131, 23) :
  let s1 = validate_issuer_match(s, exp_iss_off, exp_iss_len, tok_iss_off, tok_iss_len) in
  r(s1, 4110) != 1 ? w(w(s1, 4130, 0), 4131, 12) :
  let s2 = ct_eq_bytes(s1, exp_aud_off, exp_aud_len, tok_aud_off, tok_aud_len) in
  (exp_aud_len <= 0 || r(s2, 4097) != 1) ? w(w(s2, 4130, 0), 4131, 22) :
  let s3 = validate_nonce(s2, exp_nonce_off, exp_nonce_len, tok_nonce_off, tok_nonce_len) in
  r(s3, 4130) != 1 ? s3 :
  exp_t <= iat ? w(w(s3, 4130, 0), 4131, 27) :
  (exp_t + skew) <= now_t ? w(w(s3, 4130, 0), 4131, 24) :
  (iat - skew) > now_t ? w(w(s3, 4130, 0), 4131, 25) :
  (nbf != 0 && (nbf - skew) > now_t) ? w(w(s3, 4130, 0), 4131, 26) :
  w(w(s3, 4130, 1), 4131, 0);

// Checks JWT header alg string; rejects "none" (case-insensitive) and allows only RS256/ES256/EdDSA
// Result in s[4130]=ok, s[4131]=err, s[4132]=alg_id (1=RS256, 2=ES256, 3=EdDSA)
fn validate_jwt_alg(s:ints, off:int, len:int) -> ints =
  (len == 4 &&
   ascii_lower(r(s, off)) == 110 && ascii_lower(r(s, off + 1)) == 111 &&
   ascii_lower(r(s, off + 2)) == 110 && ascii_lower(r(s, off + 3)) == 101) ?
    w(w(w(s, 4130, 0), 4131, 28), 4132, 0) :
  (len == 5 && r(s, off) == 82 && r(s, off + 1) == 83 && r(s, off + 2) == 50 && r(s, off + 3) == 53 && r(s, off + 4) == 54) ?
    w(w(w(s, 4130, 1), 4131, 0), 4132, 1) :
  (len == 5 && r(s, off) == 69 && r(s, off + 1) == 83 && r(s, off + 2) == 50 && r(s, off + 3) == 53 && r(s, off + 4) == 54) ?
    w(w(w(s, 4130, 1), 4131, 0), 4132, 2) :
  (len == 5 && r(s, off) == 69 && r(s, off + 1) == 100 && r(s, off + 2) == 68 && r(s, off + 3) == 83 && r(s, off + 4) == 65) ?
    w(w(w(s, 4130, 1), 4131, 0), 4132, 3) :
  w(w(w(s, 4130, 0), 4131, 29), 4132, 0);

// Verifies SHA-256 of signing input s[in_off..in_off+in_len-1] matches expected 32-byte digest at s[dg_off..]
fn verify_payload_sha256_ct(s:ints, in_off:int, in_len:int, dg_off:int) -> ints =
  let s1 = copy_range(s, in_off, 256, in_len) in
  let s2 = std_sha256_digest_bytes_run(s1, 256, in_len) in
  (r(s2, 192) != 1 || r(s2, 193) != 0 || r(s2, 194) != 32) ?
    w(w(s2, 4130, 0), 4131, 6) :
  let c = ct_eq_bytes(s2, 96, 32, dg_off, 32) in
  r(c, 4097) == 1 ? w(w(c, 4130, 1), 4131, 0) : w(w(c, 4130, 0), 4131, 30);

// ---------------------------------------------------------------------------
// Fixture writers (exact ASCII byte arrays)
// ---------------------------------------------------------------------------
// RFC 7636 Appendix B code_verifier (43 bytes):
// "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"
fn write_rfc7636_verifier(s:ints, off:int) -> ints =
  let a = w(w(w(w(w(w(w(w(s,
    off+0, 100), off+1, 66), off+2, 106), off+3, 102), off+4, 116), off+5, 74), off+6, 101), off+7, 90) in
  let b = w(w(w(w(w(w(w(w(a,
    off+8, 52), off+9, 67), off+10, 86), off+11, 80), off+12, 45), off+13, 109), off+14, 66), off+15, 57) in
  let c = w(w(w(w(w(w(w(w(b,
    off+16, 50), off+17, 75), off+18, 50), off+19, 55), off+20, 117), off+21, 104), off+22, 98), off+23, 85) in
  let d = w(w(w(w(w(w(w(w(c,
    off+24, 74), off+25, 85), off+26, 49), off+27, 112), off+28, 49), off+29, 114), off+30, 95), off+31, 119) in
  let e = w(w(w(w(w(w(w(w(d,
    off+32, 87), off+33, 49), off+34, 103), off+35, 70), off+36, 87), off+37, 70), off+38, 79), off+39, 69) in
  w(w(w(e, off+40, 106), off+41, 88), off+42, 107);

// RFC 7636 Appendix B expected S256 code_challenge (43 bytes):
// "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
fn write_rfc7636_challenge(s:ints, off:int) -> ints =
  let a = w(w(w(w(w(w(w(w(s,
    off+0, 69), off+1, 57), off+2, 77), off+3, 101), off+4, 108), off+5, 104), off+6, 111), off+7, 97) in
  let b = w(w(w(w(w(w(w(w(a,
    off+8, 50), off+9, 79), off+10, 119), off+11, 118), off+12, 70), off+13, 114), off+14, 69), off+15, 77) in
  let c = w(w(w(w(w(w(w(w(b,
    off+16, 84), off+17, 74), off+18, 103), off+19, 117), off+20, 67), off+21, 72), off+22, 97), off+23, 111) in
  let d = w(w(w(w(w(w(w(w(c,
    off+24, 101), off+25, 75), off+26, 49), off+27, 116), off+28, 56), off+29, 85), off+30, 82), off+31, 87) in
  let e = w(w(w(w(w(w(w(w(d,
    off+32, 98), off+33, 117), off+34, 71), off+35, 74), off+36, 83), off+37, 115), off+38, 116), off+39, 119) in
  w(w(w(e, off+40, 45), off+41, 99), off+42, 77);

fn fill_byte_step(s:ints, i:int, off:int, val:int) -> ints = w(s, off + i, val);
fn fill_bytes(s:ints, off:int, len:int, val:int) -> ints =
  iterate(fill_byte_step, len, s, off, val);

// "https://idp.example" (19 bytes)
fn write_iss_https(s:ints, off:int) -> ints =
  let a = w(w(w(w(w(w(w(w(s,
    off+0, 104), off+1, 116), off+2, 116), off+3, 112), off+4, 115), off+5, 58), off+6, 47), off+7, 47) in
  let b = w(w(w(w(w(w(w(w(a,
    off+8, 105), off+9, 100), off+10, 112), off+11, 46), off+12, 101), off+13, 120), off+14, 97), off+15, 109) in
  w(w(w(b, off+16, 112), off+17, 108), off+18, 101);

// "http://idp.example" (18 bytes)
fn write_iss_http(s:ints, off:int) -> ints =
  let a = w(w(w(w(w(w(w(s,
    off+0, 104), off+1, 116), off+2, 116), off+3, 112), off+4, 58), off+5, 47), off+6, 47) in
  let b = w(w(w(w(w(w(w(w(a,
    off+7, 105), off+8, 100), off+9, 112), off+10, 46), off+11, 101), off+12, 120), off+13, 97), off+14, 109) in
  w(w(w(b, off+15, 112), off+16, 108), off+17, 101);

// "https://u@idp.example" (21 bytes)
fn write_iss_userinfo(s:ints, off:int) -> ints =
  let a = w(w(w(w(w(w(w(w(s,
    off+0, 104), off+1, 116), off+2, 116), off+3, 112), off+4, 115), off+5, 58), off+6, 47), off+7, 47) in
  let b = w(w(w(w(w(w(w(w(a,
    off+8, 117), off+9, 64), off+10, 105), off+11, 100), off+12, 112), off+13, 46), off+14, 101), off+15, 120) in
  w(w(w(w(w(b, off+16, 97), off+17, 109), off+18, 112), off+19, 108), off+20, 101);

// Write JWKS key slot
fn jwks_put_k1(s:ints, idx:int, kty:int, use_v:int, alg:int, k0:int, k1:int, k2:int) -> ints =
  let b = jwks_base(idx) in
  w(w(w(w(w(w(w(s, b, 3), b + 1, kty), b + 2, use_v), b + 3, alg), b + 4, k0), b + 5, k1), b + 6, k2);

// Write ASCII short tag helpers
fn write_alg_str(s:ints, off:int, c0:int, c1:int, c2:int, c3:int, c4:int) -> ints =
  w(w(w(w(w(s, off, c0), off+1, c1), off+2, c2), off+3, c3), off+4, c4);

// ---------------------------------------------------------------------------
// Recording helper: s[7944 + id - 1] = ok, s[7937] += ok, s[7938] += 1
// ---------------------------------------------------------------------------
fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = ok == 1 ? 1 : 0 in
  let s1 = w(s, 7944 + id - 1, pass) in
  pass == 0 ? w(s1, 7939, id) : s1;

// ---------------------------------------------------------------------------
// Group A: PKCE Checks 1..12
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  let a = write_rfc7636_challenge(write_rfc7636_verifier(s, 1200), 1350) in
  let b = pkce_verify_challenge(a, 1200, 43, 1350, 43, 1, 1) in
  rec(b, 1, (r(b, 4100) == 1 && r(b, 4101) == 0) ? 1 : 0);

fn chk_02(s:ints) -> ints =
  let a = fill_bytes(s, 1200, 128, 97) in // 'a' x 128
  let b = pkce_compute_s256(a, 1200, 128) in
  rec(b, 2, (r(b, 4100) == 1 && r(b, 4102) == 43) ? 1 : 0);

fn chk_03(s:ints) -> ints =
  let a = fill_bytes(s, 1200, 42, 97) in
  let b = pkce_validate_verifier(a, 1200, 42) in
  rec(b, 3, (r(b, 4100) == 0 && r(b, 4101) == 1) ? 1 : 0);

fn chk_04(s:ints) -> ints =
  let a = fill_bytes(s, 1200, 129, 97) in
  let b = pkce_validate_verifier(a, 1200, 129) in
  rec(b, 4, (r(b, 4100) == 0 && r(b, 4101) == 1) ? 1 : 0);

fn chk_05(s:ints) -> ints =
  let a = w(fill_bytes(s, 1200, 43, 97), 1210, 32) in // space
  let b = pkce_validate_verifier(a, 1200, 43) in
  rec(b, 5, (r(b, 4100) == 0 && r(b, 4101) == 2) ? 1 : 0);

fn chk_06(s:ints) -> ints =
  let a = w(fill_bytes(s, 1200, 43, 97), 1205, 47) in // '/'
  let b = pkce_validate_verifier(a, 1200, 43) in
  let ok1 = (r(b, 4100) == 0 && r(b, 4101) == 2) ? 1 : 0 in
  let c = w(b, 1205, 43) in // '+'
  let d = pkce_validate_verifier(c, 1200, 43) in
  let ok2 = (r(d, 4100) == 0 && r(d, 4101) == 2) ? 1 : 0 in
  let e = w(d, 1205, 61) in // '='
  let f = pkce_validate_verifier(e, 1200, 43) in
  rec(f, 6, (ok1 == 1 && ok2 == 1 && r(f, 4100) == 0 && r(f, 4101) == 2) ? 1 : 0);

fn chk_07(s:ints) -> ints =
  let a = write_rfc7636_verifier(s, 1200) in
  let b = pkce_verify_challenge(a, 1200, 43, 1200, 43, 2, 1) in // plain + strict=1
  rec(b, 7, (r(b, 4100) == 0 && r(b, 4101) == 4) ? 1 : 0);

fn chk_08(s:ints) -> ints =
  let a = write_rfc7636_verifier(s, 1200) in
  let b = pkce_verify_challenge(a, 1200, 43, 1200, 43, 2, 0) in // plain + strict=0
  rec(b, 8, (r(b, 4100) == 1 && r(b, 4101) == 0) ? 1 : 0);

fn chk_09(s:ints) -> ints =
  let a = write_rfc7636_challenge(write_rfc7636_verifier(s, 1200), 1350) in
  let b = w(a, 1392, r(a, 1392) ^ 1) in // flip 1 bit in last char
  let c = pkce_verify_challenge(b, 1200, 43, 1350, 43, 1, 1) in
  rec(c, 9, (r(c, 4100) == 0 && r(c, 4101) == 5) ? 1 : 0);

fn chk_10(s:ints) -> ints =
  let a = write_rfc7636_challenge(write_rfc7636_verifier(s, 1200), 1350) in
  let b = pkce_verify_challenge(a, 1200, 43, 1350, 42, 1, 1) in
  let ok1 = (r(b, 4100) == 0 && r(b, 4101) == 5) ? 1 : 0 in
  let c = pkce_verify_challenge(b, 1200, 43, 1350, 44, 1, 1) in
  rec(c, 10, (ok1 == 1 && r(c, 4100) == 0 && r(c, 4101) == 5) ? 1 : 0);

fn chk_11(s:ints) -> ints =
  let a = write_rfc7636_challenge(write_rfc7636_verifier(s, 1200), 1350) in
  let b = pkce_verify_challenge(a, 1200, 43, 1350, 43, 0, 1) in
  rec(b, 11, (r(b, 4100) == 0 && r(b, 4101) == 3) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  let a = fill_bytes(fill_bytes(s, 1200, 16, 65), 1250, 16, 65) in
  let b = ct_eq_bytes(a, 1200, 16, 1250, 16) in
  let ok1 = r(b, 4097) == 1 ? 1 : 0 in
  let c = w(b, 1250, 66) in
  let d = ct_eq_bytes(c, 1200, 16, 1250, 16) in
  let ok2 = r(d, 4097) == 0 ? 1 : 0 in
  let e = w(w(d, 1250, 65), 1265, 66) in
  let f = ct_eq_bytes(e, 1200, 16, 1250, 16) in
  rec(f, 12, (ok1 == 1 && ok2 == 1 && r(f, 4097) == 0) ? 1 : 0);

// ---------------------------------------------------------------------------
// Group B: OIDC Discovery & JWKS Checks 13..24
// ---------------------------------------------------------------------------
fn setup_disc(s:ints) -> ints =
  let a = write_iss_https(s, 1600) in
  let b = write_iss_https(a, 1650) in
  let c = w(w(write_iss_https(b, 1700), 1719, 47), 1720, 97) in // /a
  let d = w(w(write_iss_https(c, 1750), 1769, 47), 1770, 116) in // /t
  w(w(write_iss_https(d, 1800), 1819, 47), 1820, 106); // /j

fn chk_13(s:ints) -> ints =
  let a = setup_disc(s) in
  let b = validate_discovery_doc(a, 1600, 19, 1650, 19, 1700, 21, 1750, 21, 1800, 21) in
  rec(b, 13, (r(b, 4110) == 1 && r(b, 4111) == 0) ? 1 : 0);

fn chk_14(s:ints) -> ints =
  let a = write_iss_http(write_iss_https(s, 1600), 1650) in
  let b = validate_issuer_match(a, 1600, 19, 1650, 18) in
  rec(b, 14, (r(b, 4110) == 0 && r(b, 4111) == 7) ? 1 : 0);

fn chk_15(s:ints) -> ints =
  let a = w(write_iss_https(write_iss_https(s, 1600), 1650), 1669, 47) in // trailing '/'
  let b = validate_issuer_match(a, 1600, 19, 1650, 20) in
  rec(b, 15, (r(b, 4110) == 0 && r(b, 4111) == 12) ? 1 : 0);

fn chk_16(s:ints) -> ints =
  let a = w(write_iss_https(write_iss_https(s, 1600), 1650), 1668, 120) in // idp.examplx
  let b = validate_issuer_match(a, 1600, 19, 1650, 19) in
  rec(b, 16, (r(b, 4110) == 0 && r(b, 4111) == 12) ? 1 : 0);

fn chk_17(s:ints) -> ints =
  let a = write_iss_userinfo(write_iss_https(s, 1600), 1650) in
  let b = validate_issuer_match(a, 1600, 19, 1650, 21) in
  rec(b, 17, (r(b, 4110) == 0 && r(b, 4111) == 8) ? 1 : 0);

fn chk_18(s:ints) -> ints =
  let a = w(w(write_iss_https(write_iss_https(s, 1600), 1650), 1669, 63), 1670, 97) in // ?a
  let b = validate_issuer_match(a, 1600, 19, 1650, 21) in
  rec(b, 18, (r(b, 4110) == 0 && r(b, 4111) == 11) ? 1 : 0);

fn chk_19(s:ints) -> ints =
  let a = write_iss_http(setup_disc(s), 1700) in
  let b = validate_discovery_doc(a, 1600, 19, 1650, 19, 1700, 18, 1750, 21, 1800, 21) in
  rec(b, 19, (r(b, 4110) == 0 && r(b, 4111) == 7) ? 1 : 0);

fn chk_20(s:ints) -> ints =
  let a = write_iss_userinfo(setup_disc(s), 1750) in
  let b = validate_discovery_doc(a, 1600, 19, 1650, 19, 1700, 21, 1750, 21, 1800, 21) in
  rec(b, 20, (r(b, 4110) == 0 && r(b, 4111) == 8) ? 1 : 0);

fn chk_21(s:ints) -> ints =
  let a = write_iss_http(setup_disc(s), 1800) in
  let b = validate_discovery_doc(a, 1600, 19, 1650, 19, 1700, 21, 1750, 21, 1800, 18) in
  rec(b, 21, (r(b, 4110) == 0 && r(b, 4111) == 7) ? 1 : 0);

fn chk_22(s:ints) -> ints =
  let a = jwks_put_k1(jwks_put_k1(s, 0, 1, 1, 1, 107, 48, 49), 1, 2, 1, 2, 107, 48, 50) in // k01 RSA, k02 EC
  let b = w(w(w(a, 4150, 107), 4151, 48), 4152, 49) in // want k01
  let c = jwks_select_key(b, 2, 4150, 3, 1) in
  rec(c, 22, (r(c, 4120) == 1 && r(c, 4121) == 0 && r(c, 4123) == 0) ? 1 : 0);

fn chk_23(s:ints) -> ints =
  let a = jwks_put_k1(jwks_put_k1(s, 0, 1, 1, 1, 107, 48, 49), 1, 1, 1, 1, 107, 48, 49) in // duplicate k01
  let b = w(w(w(a, 4150, 107), 4151, 48), 4152, 49) in
  let c = jwks_select_key(b, 2, 4150, 3, 1) in
  rec(c, 23, (r(c, 4120) == 0 && r(c, 4121) == 14) ? 1 : 0);

fn chk_24(s:ints) -> ints =
  let a = jwks_put_k1(jwks_put_k1(s, 0, 1, 2, 1, 107, 48, 49), 1, 2, 1, 2, 107, 48, 50) in // k01 enc, k02 EC/ES256
  let b = w(w(w(a, 4150, 107), 4151, 48), 4152, 49) in
  let c = jwks_select_key(b, 2, 4150, 3, 1) in
  let ok1 = (r(c, 4120) == 0 && r(c, 4121) == 16) ? 1 : 0 in // bad use
  let d = w(c, 4152, 50) in // k02 requested with RS256 (kty=EC mismatch)
  let e = jwks_select_key(d, 2, 4150, 3, 1) in
  let ok2 = (r(e, 4120) == 0 && r(e, 4121) == 17) ? 1 : 0 in
  let f = w(e, 4152, 57) in // k09 unknown
  let g = jwks_select_key(f, 2, 4150, 3, 1) in
  rec(g, 24, (ok1 == 1 && ok2 == 1 && r(g, 4120) == 0 && r(g, 4121) == 15) ? 1 : 0);

// ---------------------------------------------------------------------------
// Group C: ID-token / Callback Guards Checks 25..36
// ---------------------------------------------------------------------------
fn setup_claims(s:ints) -> ints =
  let a = write_iss_https(write_iss_https(s, 3584), 3620) in // iss 19B
  let b = fill_bytes(fill_bytes(a, 3660, 8, 99), 3680, 8, 99) in // aud "cccccccc" 8B
  fill_bytes(fill_bytes(b, 3700, 12, 110), 3720, 12, 110); // nonce "nnnnnnnnnnnn" 12B

fn chk_25(s:ints) -> ints =
  let a = fill_bytes(fill_bytes(s, 3740, 16, 115), 3760, 16, 115) in
  let b = validate_callback_state(a, 3740, 16, 3760, 16) in
  rec(b, 25, (r(b, 4130) == 1 && r(b, 4131) == 0) ? 1 : 0);

fn chk_26(s:ints) -> ints =
  let a = w(fill_bytes(fill_bytes(s, 3740, 16, 115), 3760, 16, 115), 3765, 116) in
  let b = validate_callback_state(a, 3740, 16, 3760, 16) in
  let ok1 = (r(b, 4130) == 0 && r(b, 4131) == 19) ? 1 : 0 in
  let c = validate_callback_state(b, 3740, 16, 3760, 0) in
  rec(c, 26, (ok1 == 1 && r(c, 4130) == 0 && r(c, 4131) == 18) ? 1 : 0);

fn chk_27(s:ints) -> ints =
  let a = setup_claims(s) in
  let b = validate_nonce(a, 3700, 12, 3720, 12) in
  let ok1 = r(b, 4130) == 1 ? 1 : 0 in
  let c = w(b, 3720, 120) in
  let d = validate_nonce(c, 3700, 12, 3720, 12) in
  let ok2 = (r(d, 4130) == 0 && r(d, 4131) == 21) ? 1 : 0 in
  let e = validate_nonce(d, 3700, 12, 3720, 0) in
  rec(e, 27, (ok1 == 1 && ok2 == 1 && r(e, 4130) == 0 && r(e, 4131) == 20) ? 1 : 0);

fn chk_28(s:ints) -> ints =
  let a = setup_claims(s) in
  let b = validate_id_token_claims(a, 3584, 19, 3620, 19, 3660, 8, 3680, 8, 3700, 12, 3720, 12, 1000, 1000, 1600, 1200, 60) in
  rec(b, 28, (r(b, 4130) == 1 && r(b, 4131) == 0) ? 1 : 0);

fn chk_29(s:ints) -> ints =
  let a = w(setup_claims(s), 3638, 120) in // iss mismatch
  let b = validate_id_token_claims(a, 3584, 19, 3620, 19, 3660, 8, 3680, 8, 3700, 12, 3720, 12, 1000, 1000, 1600, 1200, 60) in
  rec(b, 29, (r(b, 4130) == 0 && r(b, 4131) == 12) ? 1 : 0);

fn chk_30(s:ints) -> ints =
  let a = w(setup_claims(s), 3687, 100) in // aud mismatch
  let b = validate_id_token_claims(a, 3584, 19, 3620, 19, 3660, 8, 3680, 8, 3700, 12, 3720, 12, 1000, 1000, 1600, 1200, 60) in
  rec(b, 30, (r(b, 4130) == 0 && r(b, 4131) == 22) ? 1 : 0);

fn chk_31(s:ints) -> ints =
  let a = setup_claims(s) in
  // exp=1600, skew=60, now=1660 => exp+skew <= now -> expired
  let b = validate_id_token_claims(a, 3584, 19, 3620, 19, 3660, 8, 3680, 8, 3700, 12, 3720, 12, 1000, 1000, 1600, 1660, 60) in
  rec(b, 31, (r(b, 4130) == 0 && r(b, 4131) == 24) ? 1 : 0);

fn chk_32(s:ints) -> ints =
  let a = setup_claims(s) in
  // iat=1261, skew=60, now=1200 => iat-skew > now
  let b = validate_id_token_claims(a, 3584, 19, 3620, 19, 3660, 8, 3680, 8, 3700, 12, 3720, 12, 1261, 1000, 1600, 1200, 60) in
  rec(b, 32, (r(b, 4130) == 0 && r(b, 4131) == 25) ? 1 : 0);

fn chk_33(s:ints) -> ints =
  let a = setup_claims(s) in
  // nbf=1261, skew=60, now=1200 => nbf-skew > now
  let b = validate_id_token_claims(a, 3584, 19, 3620, 19, 3660, 8, 3680, 8, 3700, 12, 3720, 12, 1000, 1261, 1600, 1200, 60) in
  rec(b, 33, (r(b, 4130) == 0 && r(b, 4131) == 26) ? 1 : 0);

fn chk_34(s:ints) -> ints =
  let a = setup_claims(s) in
  let b = validate_id_token_claims(a, 3584, 19, 3620, 19, 3660, 8, 3680, 8, 3700, 12, 3720, 12, 1000, 1000, 1600, 1200, -1) in
  let ok1 = (r(b, 4130) == 0 && r(b, 4131) == 23) ? 1 : 0 in
  let c = validate_id_token_claims(b, 3584, 19, 3620, 19, 3660, 8, 3680, 8, 3700, 12, 3720, 12, 1000, 1000, 1600, 1200, 301) in
  rec(c, 34, (ok1 == 1 && r(c, 4130) == 0 && r(c, 4131) == 23) ? 1 : 0);

fn chk_35(s:ints) -> ints =
  let a = write_alg_str(s, 3800, 110, 111, 110, 101, 0) in // "none"
  let b = validate_jwt_alg(a, 3800, 4) in
  let ok1 = (r(b, 4130) == 0 && r(b, 4131) == 28) ? 1 : 0 in
  let c = write_alg_str(b, 3800, 78, 79, 78, 69, 0) in // "NONE"
  let d = validate_jwt_alg(c, 3800, 4) in
  let ok2 = (r(d, 4130) == 0 && r(d, 4131) == 28) ? 1 : 0 in
  let e = write_alg_str(d, 3800, 82, 83, 50, 53, 54) in // "RS256"
  let f = validate_jwt_alg(e, 3800, 5) in
  rec(f, 35, (ok1 == 1 && ok2 == 1 && r(f, 4130) == 1 && r(f, 4132) == 1) ? 1 : 0);

fn chk_36(s:ints) -> ints =
  let a = write_rfc7636_verifier(s, 3850) in // 43-byte signing input fixture
  let b = copy_range(a, 3850, 256, 43) in
  let c = std_sha256_digest_bytes_run(b, 256, 43) in
  let d = copy_range(c, 96, 3920, 32) in // save expected digest at 3920
  let e = verify_payload_sha256_ct(d, 3850, 43, 3920) in
  let ok1 = (r(e, 4130) == 1 && r(e, 4131) == 0) ? 1 : 0 in
  let f = w(e, 3860, r(e, 3860) ^ 1) in // 1-bit tamper in payload
  let g = verify_payload_sha256_ct(f, 3850, 43, 3920) in
  rec(g, 36, (ok1 == 1 && r(g, 4130) == 0 && r(g, 4131) == 30) ? 1 : 0);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_pkce(s:ints) -> ints =
  chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))));

fn run_oidc(s:ints) -> ints =
  chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(s))))))))))));

fn run_idtoken(s:ints) -> ints =
  chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(s))))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 12, w(s, 4140, 0), 7944, 4140) in
  let s2 = iterate(sum_range_step, 12, w(s1, 4141, 0), 7956, 4141) in
  let s3 = iterate(sum_range_step, 12, w(s2, 4142, 0), 7968, 4142) in
  let c1 = r(s3, 4140) in
  let c2 = r(s3, 4141) in
  let c3 = r(s3, 4142) in
  let pkce_ok = c1 == 12 ? 1 : 0 in
  let oidc_ok = c2 == 12 ? 1 : 0 in
  let idtok_ok = c3 == 12 ? 1 : 0 in
  let passed = c1 + c2 + c3 in
  let total = 36 in
  let ok = (passed == 36 && pkce_ok == 1 && oidc_ok == 1 && idtok_ok == 1) ? 1 : 0 in
  w(w(w(w(w(w(w(s3, 7936, ok), 7937, passed), 7938, total), 7940, pkce_ok), 7941, oidc_ok), 7942, idtok_ok), 7943, 1330201667);

fn main(s:ints) -> ints =
  finish(run_idtoken(run_oidc(run_pkce(zero_range(s, 7936, 48)))));
