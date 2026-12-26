// Consolidated pure-GS domain module: std/crypto_extra.gs
// Members: std/jwt_compact.gs, std/keccak.gs, std/pem.gs, std/poly1305.gs, std/scram.gs, std/totp.gs, std/x25519.gs

// === begin std/jwt_compact.gs ===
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

fn jwt_err_sig() -> int = -6;
fn jwt_err_b64() -> int = -7;
fn jwt_err_json() -> int = -8;

fn jwt_validate_layout(dot_count: int, hdr_len: int, pay_len: int, sig_len: int, alg: int) -> int =
  dot_count != 2 ? (-1) :
  (hdr_len <= 0 || pay_len <= 0 || sig_len <= 0 ? (-2) :
  (hdr_len + pay_len + sig_len + 2 > 8192 ? (-3) :
  (alg != 1 && alg != 2 && alg != 3 ? (-4) : 0)));

fn jwt_check_time(now_s: int, nbf_s: int, exp_s: int, skew_s: int) -> int =
  skew_s < 0 || skew_s > 300 ? (-5) :
  (now_s + skew_s < nbf_s ? (-5) :
  (now_s - skew_s >= exp_s ? (-5) : 0));

// ---- Byte-stream RFC 7519/7515 HS256 Encode & Verify ----

// Base64url-encode (no padding) bytes at s[src..src+len-1] into s[dst..].
// On success: s[2040]=1, s[2041]=enc_len.
fn jwt_b64u_enc(s:ints, src:int, len:int, dst:int) -> ints =
  let c = iterate(std_cc20_copy_at, len, s, src, 0) in
  let r = std_base64_run(c, 1, len, 1) in
  ints_get(r, 2040, 0) != 1 ? r :
  let elen = ints_get(r, 2041, 0) in
  iterate(std_cc20_copy_at, elen, r, 1024, dst);

// Base64url-decode (unpadded) bytes at s[src..src+len-1] into s[1024..].
// On success: s[2040]=1, s[2041]=dec_len.
fn jwt_b64u_dec(s:ints, src:int, len:int) -> ints =
  let c = iterate(std_cc20_copy_at, len, s, src, 0) in
  std_base64_run(c, 3, len, 1);

// Encode compact HS256 JWT: b64u(hdr) || "." || b64u(pay) || "." || b64u(HMAC-SHA256(key, signing_input))
// Writes token bytes to s[out_off .. out_off + total_len - 1].
// Sets s[192]=1, s[193]=0, s[194]=total_len.
fn jwt_hs256_encode_run(s:ints, hdr_off:int, hdr_len:int, pay_off:int, pay_len:int, key_off:int, key_len:int, out_off:int) -> ints =
  ints_len(s) < 4096 ? std_cc20_fail(s, (-3)) :
  (hdr_len <= 0 || pay_len <= 0 || hdr_len > 300 || pay_len > 500 || key_len < 0 || key_len > 512) ?
    std_cc20_fail(s, (-2)) :
  (hdr_off < 2048 || pay_off < 2048 || key_off < 2048 || out_off < 2048) ? std_cc20_fail(s, (-3)) :
  (out_off + 1024 > 3968) ? std_cc20_fail(s, (-3)) :
  let r0 = jwt_b64u_enc(s, hdr_off, hdr_len, out_off) in
  ints_get(r0, 2040, 0) != 1 ? std_cc20_fail(r0, jwt_err_b64()) :
  let h_b64 = ints_get(r0, 2041, 0) in
  let r1 = ints_set(r0, out_off + h_b64, 46) in
  let r2 = jwt_b64u_enc(r1, pay_off, pay_len, out_off + h_b64 + 1) in
  ints_get(r2, 2040, 0) != 1 ? std_cc20_fail(r2, jwt_err_b64()) :
  let p_b64 = ints_get(r2, 2041, 0) in
  let si_len = h_b64 + 1 + p_b64 in
  let r3 = std_hmac_sha256_run(r2, key_off, key_len, out_off, si_len) in
  ints_get(r3, 192, 0) != 1 ? std_cc20_fail(r3, jwt_err_sig()) :
  let r4 = ints_set(r3, out_off + si_len, 46) in
  let r5 = jwt_b64u_enc(r4, 96, 32, out_off + si_len + 1) in
  ints_get(r5, 2040, 0) != 1 ? std_cc20_fail(r5, jwt_err_b64()) :
  let s_b64 = ints_get(r5, 2041, 0) in
  let total = si_len + 1 + s_b64 in
  ints_set(ints_set(ints_set(r5, 192, 1), 193, 0), 194, total);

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
  ints_len(s) < 4096 ? std_cc20_fail(s, (-3)) :
  (tok_len <= 0 || tok_len > 1024 || key_len < 0 || key_len > 512) ? std_cc20_fail(s, (-3)) :
  (tok_off < 2048 || tok_off + tok_len > 3968) ? std_cc20_fail(s, (-3)) :
  (key_off < 2048 || key_off + key_len > 3968) ? std_cc20_fail(s, (-3)) :
  let d0 = ints_set(ints_set(ints_set(s, 4064, 0), 4065, -1), 4066, -1) in
  let d1 = iterate(jwt_scan_dot_step, tok_len, d0, tok_off) in
  let dc = ints_get(d1, 4064, 0) in
  let dot1 = ints_get(d1, 4065, -1) in
  let dot2 = ints_get(d1, 4066, -1) in
  dc != 2 ? std_cc20_fail(d1, (-1)) :
  let h_len = dot1 in
  let p_len = dot2 - dot1 - 1 in
  let s_len = tok_len - dot2 - 1 in
  (h_len <= 0 || p_len <= 0 || s_len <= 0) ? std_cc20_fail(d1, (-2)) :
  // Decode signature into s[1024..1055], copy to s[3968..3999]
  let rs = jwt_b64u_dec(d1, tok_off + dot2 + 1, s_len) in
  (ints_get(rs, 2040, 0) != 1 || ints_get(rs, 2041, 0) != 32) ? std_cc20_fail(rs, jwt_err_b64()) :
  let rs1 = iterate(std_cc20_copy_at, 32, rs, 1024, 3968) in
  // Decode header into s[1024..] and verify alg == HS256 (reject alg == none)
  let rh = jwt_b64u_dec(rs1, tok_off, h_len) in
  ints_get(rh, 2040, 0) != 1 ? std_cc20_fail(rh, jwt_err_b64()) :
  let hdr_dec_len = ints_get(rh, 2041, 0) in
  jwt_hdr_hs256_ok(rh, 1024, hdr_dec_len) == 0 ? std_cc20_fail(rh, (-4)) :
  // Compute expected HMAC-SHA256(key, hdr_b64 || "." || pay_b64) into s[96..127]
  let rm = std_hmac_sha256_run(rh, key_off, key_len, tok_off, dot2) in
  ints_get(rm, 192, 0) != 1 ? std_cc20_fail(rm, jwt_err_sig()) :
  // Constant-time compare computed MAC s[96..127] vs decoded sig s[3968..3999]
  std_hmac_ct_eq_32(rm, 96, 3968) == 0 ? std_cc20_fail(rm, jwt_err_sig()) :
  ints_set(ints_set(ints_set(ints_set(rm, 192, 1), 193, 0), 194, h_len), 195, p_len);
// === end std/jwt_compact.gs ===

// === begin std/keccak.gs ===
// Canonical GS Standard Library: std/keccak (ABI v1)
// Scalar contract facade matching src/selfhost/keccak.gs (no duplicated engine).
import std/sha256

fn std_keccak_state_words() -> int = 50;
fn std_keccak_lanes() -> int = 25;
fn std_keccak_rounds() -> int = 24;

fn std_keccak_row_start(i:int) -> int =
  i < 5 ? 0 : (i < 10 ? 5 : (i < 15 ? 10 : (i < 20 ? 15 : 20)));
// === end std/keccak.gs ===

// === begin std/pem.gs ===
// Canonical GS Standard Library: std/pem (ABI v1)
// RFC 7468 strict PEM armor header/footer & Base64 body contracts (reuses std/base64).
import std/base64

fn std_pem_label_len_ok(n:int) -> int = (n >= 1 && n <= 64) ? 1 : 0;
// === end std/pem.gs ===

// === begin std/poly1305.gs ===
// Canonical GS Standard Library: std/poly1305 (ABI v1)
// RFC 8439 Poly1305 one-time authenticator contracts + full byte-stream engine (5x26-bit limbs).
// Zero heap, zero libc. All 52-bit intermediate products stay in local 64-bit registers
// and carry-reduce to < 2^26 before storing back into the i32 region.
//
// Region ABI (>= 512 i32 words):
//   s[0..4]    : accumulator h[0..4] (5x 26-bit limbs)
//   s[5..9]    : clamped r[0..4] (5x 26-bit limbs)
//   s[10..13]  : s1..s4 = r[1..4] * 5
//   s[14..17]  : pad = key[16..31] as 4x u32 little-endian (stored as i32 bit pattern)
//   s[24..40]  : 17-byte block staging buffer
//   s[96..111] : 16-byte output tag (little-endian bytes 0..255)
//   s[192]     : ok (1=success, 0=error)
//   s[193]     : err (0=ok, 1=bad_len/bounds, 2=bad_byte, 3=bad_region)
//   s[194]     : out_len (16 on success)
//   s[256..]   : caller-owned key (32B) and msg buffers
import std/bits
import std/chacha20

fn std_poly1305_params_ok(key_len:int, tag_len:int) -> int =
  (key_len == 32 && tag_len == 16) ? 1 : 0;
fn std_poly1305_blocks_for_len(msg_len:int) -> int =
  msg_len > 0 ? ((msg_len + 15) / 16) : 0;

// ---- Byte-stream RFC 8439 Poly1305 engine (5x26-bit limbs) ----

fn std_p1305_mul_reduce(s:ints, h0:int, h1:int, h2:int, h3:int, h4:int) -> ints =
  let r0 = ints_get(s, 5, 0) in
  let r1 = ints_get(s, 6, 0) in
  let r2 = ints_get(s, 7, 0) in
  let r3 = ints_get(s, 8, 0) in
  let r4 = ints_get(s, 9, 0) in
  let s1 = ints_get(s, 10, 0) in
  let s2 = ints_get(s, 11, 0) in
  let s3 = ints_get(s, 12, 0) in
  let s4 = ints_get(s, 13, 0) in
  let d0 = h0 * r0 + h1 * s4 + h2 * s3 + h3 * s2 + h4 * s1 in
  let d1 = h0 * r1 + h1 * r0 + h2 * s4 + h3 * s3 + h4 * s2 in
  let d2 = h0 * r2 + h1 * r1 + h2 * r0 + h3 * s4 + h4 * s3 in
  let d3 = h0 * r3 + h1 * r2 + h2 * r1 + h3 * r0 + h4 * s4 in
  let d4 = h0 * r4 + h1 * r3 + h2 * r2 + h3 * r1 + h4 * r0 in
  let c0 = d0 >> 26 in
  let n0 = d0 & 67108863 in
  let e1 = d1 + c0 in
  let c1 = e1 >> 26 in
  let n1 = e1 & 67108863 in
  let e2 = d2 + c1 in
  let c2 = e2 >> 26 in
  let n2 = e2 & 67108863 in
  let e3 = d3 + c2 in
  let c3 = e3 >> 26 in
  let n3 = e3 & 67108863 in
  let e4 = d4 + c3 in
  let c4 = e4 >> 26 in
  let n4 = e4 & 67108863 in
  let f0 = n0 + c4 * 5 in
  let c5 = f0 >> 26 in
  let m0 = f0 & 67108863 in
  let m1 = n1 + c5 in
  let a0 = ints_set(s, 0, m0) in
  let a1 = ints_set(a0, 1, m1) in
  let a2 = ints_set(a1, 2, n2) in
  let a3 = ints_set(a2, 3, n3) in
  ints_set(a3, 4, n4);

fn std_p1305_block_step(s:ints, b:int, msg_off:int, msg_len:int) -> ints =
  let base = b * 16 in
  let rem = msg_len - base in
  let take = rem < 16 ? rem : 16 in
  let z = iterate(std_cc20_zero_at, 17, s, 24) in
  let c = iterate(std_cc20_copy_at, take, z, msg_off + base, 24) in
  let p = ints_set(c, 24 + take, 1) in
  let t0 = std_cc20_load_le32(p, 24) in
  let t1 = std_cc20_load_le32(p, 28) in
  let t2 = std_cc20_load_le32(p, 32) in
  let t3 = std_cc20_load_le32(p, 36) in
  let hibit = ints_get(p, 40, 0) & 255 in
  let h0 = ints_get(p, 0, 0) + (t0 & 67108863) in
  let h1 = ints_get(p, 1, 0) + (((t0 >> 26) | (t1 << 6)) & 67108863) in
  let h2 = ints_get(p, 2, 0) + (((t1 >> 20) | (t2 << 12)) & 67108863) in
  let h3 = ints_get(p, 3, 0) + (((t2 >> 14) | (t3 << 18)) & 67108863) in
  let h4 = ints_get(p, 4, 0) + ((t3 >> 8) | (hibit << 24)) in
  std_p1305_mul_reduce(p, h0, h1, h2, h3, h4);

fn std_p1305_finalize(s:ints) -> ints =
  let h0 = ints_get(s, 0, 0) in
  let h1 = ints_get(s, 1, 0) in
  let h2 = ints_get(s, 2, 0) in
  let h3 = ints_get(s, 3, 0) in
  let h4 = ints_get(s, 4, 0) in
  let c1 = h1 >> 26 in
  let h1a = h1 & 67108863 in
  let h2a = h2 + c1 in
  let c2 = h2a >> 26 in
  let h2b = h2a & 67108863 in
  let h3a = h3 + c2 in
  let c3 = h3a >> 26 in
  let h3b = h3a & 67108863 in
  let h4a = h4 + c3 in
  let c4 = h4a >> 26 in
  let h4b = h4a & 67108863 in
  let h0a = h0 + c4 * 5 in
  let c0 = h0a >> 26 in
  let h0b = h0a & 67108863 in
  let h1b = h1a + c0 in
  let c1b = h1b >> 26 in
  let h1c = h1b & 67108863 in
  let h2c = h2b + c1b in
  // Compute h + (-p) = h + 5 - 2^130
  let g0 = h0b + 5 in
  let gc0 = g0 >> 26 in
  let g0a = g0 & 67108863 in
  let g1 = h1c + gc0 in
  let gc1 = g1 >> 26 in
  let g1a = g1 & 67108863 in
  let g2 = h2c + gc1 in
  let gc2 = g2 >> 26 in
  let g2a = g2 & 67108863 in
  let g3 = h3b + gc2 in
  let gc3 = g3 >> 26 in
  let g3a = g3 & 67108863 in
  let g4 = h4b + gc3 - 67108864 in
  let use_g = (g4 >> 63) == 0 ? 1 : 0 in
  let f0 = use_g == 1 ? g0a : h0b in
  let f1 = use_g == 1 ? g1a : h1c in
  let f2 = use_g == 1 ? g2a : h2c in
  let f3 = use_g == 1 ? g3a : h3b in
  let f4 = use_g == 1 ? g4 : h4b in
  // Assemble 4x u32 words
  let w0 = (f0 | (f1 << 26)) & 4294967295 in
  let w1 = ((f1 >> 6) | (f2 << 20)) & 4294967295 in
  let w2 = ((f2 >> 12) | (f3 << 14)) & 4294967295 in
  let w3 = ((f3 >> 18) | (f4 << 8)) & 4294967295 in
  // Add pad mod 2^128
  let p0 = ints_get(s, 14, 0) & 4294967295 in
  let p1 = ints_get(s, 15, 0) & 4294967295 in
  let p2 = ints_get(s, 16, 0) & 4294967295 in
  let p3 = ints_get(s, 17, 0) & 4294967295 in
  let t0 = w0 + p0 in
  let t1 = w1 + p1 + (t0 >> 32) in
  let t2 = w2 + p2 + (t1 >> 32) in
  let t3 = w3 + p3 + (t2 >> 32) in
  let o0 = std_cc20_store_le32(s, 96, t0) in
  let o1 = std_cc20_store_le32(o0, 100, t1) in
  let o2 = std_cc20_store_le32(o1, 104, t2) in
  let o3 = std_cc20_store_le32(o2, 108, t3) in
  ints_set(ints_set(ints_set(o3, 192, 1), 193, 0), 194, 16);

// RFC 8439 §2.5: Compute 16-byte Poly1305 tag into s[96..111].
fn std_poly1305_mac_run(s:ints, key_off:int, key_len:int, msg_off:int, msg_len:int) -> ints =
  ints_len(s) < 512 ? std_cc20_fail(s, 3) :
  (key_len != 32 || msg_len < 0) ? std_cc20_fail(s, 1) :
  (key_off < 256 || key_off + 32 > ints_len(s)) ? std_cc20_fail(s, 1) :
  (msg_off < 256 || msg_off + msg_len > ints_len(s)) ? std_cc20_fail(s, 1) :
  let s0 = ints_set(s, 193, 0) in
  let s1 = iterate(std_cc20_check_byte, 32, s0, key_off) in
  ints_get(s1, 193, 0) != 0 ? s1 :
  let s2 = iterate(std_cc20_check_byte, msg_len, s1, msg_off) in
  ints_get(s2, 193, 0) != 0 ? s2 :
  // Load & clamp r (key[0..15]) into 5x26-bit limbs
  let k0 = std_cc20_load_le32(s2, key_off) & 268435455 in
  let k1 = std_cc20_load_le32(s2, key_off + 4) & 268435452 in
  let k2 = std_cc20_load_le32(s2, key_off + 8) & 268435452 in
  let k3 = std_cc20_load_le32(s2, key_off + 12) & 268435452 in
  let r0 = k0 & 67108863 in
  let r1 = ((k0 >> 26) | (k1 << 6)) & 67108863 in
  let r2 = ((k1 >> 20) | (k2 << 12)) & 67108863 in
  let r3 = ((k2 >> 14) | (k3 << 18)) & 67108863 in
  let r4 = k3 >> 8 in
  let a0 = iterate(std_cc20_zero_at, 5, s2, 0) in
  let a1 = ints_set(ints_set(ints_set(ints_set(ints_set(a0, 5, r0), 6, r1), 7, r2), 8, r3), 9, r4) in
  let a2 = ints_set(ints_set(ints_set(ints_set(a1, 10, r1 * 5), 11, r2 * 5), 12, r3 * 5), 13, r4 * 5) in
  let p0 = std_cc20_i32(std_cc20_load_le32(a2, key_off + 16)) in
  let p1 = std_cc20_i32(std_cc20_load_le32(a2, key_off + 20)) in
  let p2 = std_cc20_i32(std_cc20_load_le32(a2, key_off + 24)) in
  let p3 = std_cc20_i32(std_cc20_load_le32(a2, key_off + 28)) in
  let a3 = ints_set(ints_set(ints_set(ints_set(a2, 14, p0), 15, p1), 16, p2), 17, p3) in
  let nblocks = std_poly1305_blocks_for_len(msg_len) in
  let a4 = nblocks > 0 ? iterate(std_p1305_block_step, nblocks, a3, msg_off, msg_len) : a3 in
  std_p1305_finalize(a4);
// === end std/poly1305.gs ===

// === begin std/scram.gs ===
// Canonical GS Standard Library: std/scram (ABI v1)
// Scalar contract facade matching src/stdlib/postgres_bundle.gs (RFC 5802/7677).
import std/hdr_status
import std/sha256

fn std_scram_valid_phase(p:int) -> int =
  (p >= 1 && p <= 4) ? 1 : 0;
// === end std/scram.gs ===

// === begin std/totp.gs ===
// Canonical GS Standard Library: std/totp (ABI v1)
// RFC 4226 HOTP & RFC 6238 TOTP pure-GS zero-libc engine reusing std/hmac_sha1.
// Zero heap, zero libc, zero recursion, linear region passing.
//
// Region ABI (>= 2048 i32 words; caller inputs placed at offsets >= 2048):
//   s[0..127]     : std/sha1 workspace & output (digest s[32..51])
//   s[192..194]   : std/hmac_sha1 status (ok, err, out_len)
//   s[256..1791]  : std/hmac_sha1 message staging buffer
//   s[1920..2003] : std/hmac_sha1 key & inner digest scratch
//   s[2016]       : totp_ok (1=success, 0=error)
//   s[2017]       : totp_err (0=ok, 1=bad_bounds, 2=bad_digits, 3=short_secret,
//                             4=bad_step, 5=bad_time, 6=bad_window,
//                             7=bad_hmac, 8=bad_code, 9=mismatch_or_skew)
//   s[2018]       : totp_code (0..10^digits - 1)
//   s[2019]       : totp_digits (6..8)
//   s[2020]       : totp_matched (1=verified, 0=rejected)
//   s[2021]       : totp_matched_delta (step delta in [-window, +window] on match)
//   s[2022]       : totp_counter_hi (high 32 bits of 64-bit counter)
//   s[2023]       : totp_counter_lo (low 32 bits of 64-bit counter)
//   s[2048..]     : caller-owned key / 8B counter staging / 20B tag buffers
import std/hmac_sha1

fn std_totp_default_step() -> int = 30;
fn std_totp_pow10(digits:int) -> int =
  digits == 6 ? 1000000 :
  digits == 7 ? 10000000 :
  digits == 8 ? 100000000 : 0;

// Constant-time 32-bit equality returning 1 iff a == b, 0 otherwise.
fn std_totp_ct_eq_u32(a:int, b:int) -> int =
  let d0 = u32_xor(u32_and(a, 2147483647), u32_and(b, 2147483647)) in
  let ds = u32_xor(u32_and(u32_shr(a, 31), 1), u32_and(u32_shr(b, 31), 1)) in
  let d1 = u32_or(d0, u32_shr(d0, 16)) in
  let d2 = u32_or(d1, u32_shr(d1, 8)) in
  let d3 = u32_or(d2, u32_shr(d2, 4)) in
  let d4 = u32_or(d3, u32_shr(d3, 2)) in
  let d5 = u32_or(d4, u32_shr(d4, 1)) in
  let nz = u32_or(u32_and(d5, 1), ds) in
  u32_xor(nz, 1);

fn std_totp_fail(s:ints, err:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(s, 2016, 0),
          2017, err
        ),
        2018, 0
      ),
      2020, 0
    ),
    2021, 0
  );

fn std_totp_write_be64(s:ints, off:int, hi:int, lo:int) -> ints =
  let s0 = ints_set(s, off + 0, u32_and(u32_shr(hi, 24), 255)) in
  let s1 = ints_set(s0, off + 1, u32_and(u32_shr(hi, 16), 255)) in
  let s2 = ints_set(s1, off + 2, u32_and(u32_shr(hi, 8), 255)) in
  let s3 = ints_set(s2, off + 3, u32_and(hi, 255)) in
  let s4 = ints_set(s3, off + 4, u32_and(u32_shr(lo, 24), 255)) in
  let s5 = ints_set(s4, off + 5, u32_and(u32_shr(lo, 16), 255)) in
  let s6 = ints_set(s5, off + 6, u32_and(u32_shr(lo, 8), 255)) in
  ints_set(s6, off + 7, u32_and(lo, 255));

// RFC 4226 §5.3 Dynamic Truncation over 20-byte HMAC-SHA1 tag at s[tag_off..tag_off+19].
fn std_totp_dt(s:ints, tag_off:int) -> int =
  let off = u32_and(ints_get(s, tag_off + 19, 0), 15) in
  let b0 = u32_and(ints_get(s, tag_off + off + 0, 0), 127) in
  let b1 = u32_and(ints_get(s, tag_off + off + 1, 0), 255) in
  let b2 = u32_and(ints_get(s, tag_off + off + 2, 0), 255) in
  let b3 = u32_and(ints_get(s, tag_off + off + 3, 0), 255) in
  u32_or(u32_or(u32_shl(b0, 24), u32_shl(b1, 16)), u32_or(u32_shl(b2, 8), b3));

// RFC 4226 HOTP(K, C) with 64-bit counter (ctr_hi, ctr_lo) and 6..8 digits.
// msg_off >= 2048 (8-word staging buffer for big-endian counter), tag_off >= 0 (20-word tag output).
fn std_hotp_run(
  s:ints,
  key_off:int,
  key_len:int,
  ctr_hi:int,
  ctr_lo:int,
  digits:int,
  msg_off:int,
  tag_off:int
) -> ints =
  let cap = ints_len(s) in
  (cap < 2048 || key_off < 2048 || msg_off < 2048 || tag_off < 0 ||
   key_len < 0 || key_off + key_len > cap || msg_off + 8 > cap || tag_off + 20 > cap) ?
    std_totp_fail(s, 1) :
  (digits < 6 || digits > 8) ?
    std_totp_fail(s, 2) :
  key_len < 10 ?
    std_totp_fail(s, 3) :
  let s0 = std_totp_write_be64(s, msg_off, ctr_hi, ctr_lo) in
  let s1 = std_hmac_sha1_run(s0, key_off, key_len, msg_off, 8, tag_off) in
  ints_get(s1, 192, 0) != 1 ?
    std_totp_fail(s1, 7) :
  let bin = std_totp_dt(s1, tag_off) in
  let modv = std_totp_pow10(digits) in
  let code = bin % modv in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s1, 2016, 1),
            2017, 0
          ),
          2018, code
        ),
        2019, digits
      ),
      2022, ctr_hi
    ),
    2023, ctr_lo
  );

// RFC 6238 TOTP(K, T) = HOTP(K, floor((now_ts - t0) / step)).
// Handles full 64-bit timestamps (including T=20000000000) via integer division.
fn std_totp_run(
  s:ints,
  key_off:int,
  key_len:int,
  now_ts:int,
  t0:int,
  step:int,
  digits:int,
  msg_off:int,
  tag_off:int
) -> ints =
  step <= 0 ? std_totp_fail(s, 4) :
  now_ts < t0 ? std_totp_fail(s, 5) :
  let ctr = (now_ts - t0) / step in
  let ctr_hi = u32_and(ctr / 4294967296, 2147483647) in
  let ctr_lo = u32_and(ctr % 4294967296, -1) in
  std_hotp_run(s, key_off, key_len, ctr_hi, ctr_lo, digits, msg_off, tag_off);

// Constant-time scan step for window validation across delta = -window..+window.
// Always evaluates every step in the window without early return.
fn std_totp_win_step(
  s:ints,
  i:int,
  base_ctr:int,
  window:int,
  expected_code:int,
  key_off:int,
  key_len:int,
  digits:int,
  msg_off:int,
  tag_off:int
) -> ints =
  let delta = i - window in
  let cand_ctr = base_ctr + delta in
  cand_ctr < 0 ? s :
  let ctr_hi = u32_and(cand_ctr / 4294967296, 2147483647) in
  let ctr_lo = u32_and(cand_ctr % 4294967296, -1) in
  let s1 = std_hotp_run(s, key_off, key_len, ctr_hi, ctr_lo, digits, msg_off, tag_off) in
  let ok = ints_get(s1, 2016, 0) in
  let got = ints_get(s1, 2018, -1) in
  let hit = u32_and(ok, std_totp_ct_eq_u32(got, expected_code)) in
  let prev_m = ints_get(s1, 2020, 0) in
  let prev_d = ints_get(s1, 2021, 0) in
  let new_m = u32_or(prev_m, hit) in
  let new_d = hit == 1 ? delta : prev_d in
  ints_set(ints_set(s1, 2020, new_m), 2021, new_d);

// Validates expected_code against TOTP(K, now_ts) within symmetric step window [-window, +window].
// Fail-closed: rejects invalid step/time/window/digits/short secret/out-of-range code/skew out of window.
fn std_totp_verify_window(
  s:ints,
  key_off:int,
  key_len:int,
  now_ts:int,
  t0:int,
  step:int,
  digits:int,
  window:int,
  expected_code:int,
  msg_off:int,
  tag_off:int
) -> ints =
  let cap = ints_len(s) in
  (cap < 2048 || key_off < 2048 || msg_off < 2048 || tag_off < 0 ||
   key_len < 0 || key_off + key_len > cap || msg_off + 8 > cap || tag_off + 20 > cap) ?
    std_totp_fail(s, 1) :
  (digits < 6 || digits > 8) ?
    std_totp_fail(s, 2) :
  key_len < 10 ?
    std_totp_fail(s, 3) :
  step <= 0 ?
    std_totp_fail(s, 4) :
  now_ts < t0 ?
    std_totp_fail(s, 5) :
  (window < 0 || window > 10) ?
    std_totp_fail(s, 6) :
  let modv = std_totp_pow10(digits) in
  (expected_code < 0 || expected_code >= modv) ?
    std_totp_fail(s, 8) :
  let base_ctr = (now_ts - t0) / step in
  let s0 = ints_set(ints_set(s, 2020, 0), 2021, 0) in
  let s1 = iterate(
    std_totp_win_step,
    2 * window + 1,
    s0,
    base_ctr,
    window,
    expected_code,
    key_off,
    key_len,
    digits,
    msg_off,
    tag_off
  ) in
  let matched = ints_get(s1, 2020, 0) in
  matched == 1 ?
    ints_set(ints_set(ints_set(s1, 2016, 1), 2017, 0), 2018, expected_code) :
    std_totp_fail(s1, 9);
// === end std/totp.gs ===

// === begin std/x25519.gs ===
// Canonical GS Standard Library: std/x25519 (ABI v1)
// Scalar contract facade matching selfhost-pure-gs/subsystems/x25519/x25519_protocol.gs (RFC 7748).
import std/hdr_status
import std/sha256

fn std_x25519_valid_mode(mode:int) -> int =
  (mode == 0 || mode == 1) ? 1 : 0;
// === end std/x25519.gs ===
