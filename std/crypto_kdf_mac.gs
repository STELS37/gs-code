// Consolidated pure-GS domain module: std/crypto_kdf_mac.gs
// Members: std/hkdf.gs, std/hkdf_sha512.gs, std/hmac.gs, std/hmac_sha1.gs, std/hmac_sha512.gs, std/hmac_tag_cmp.gs, std/pbkdf2.gs

// === begin std/hkdf.gs ===
// Canonical GS Standard Library: std/hkdf (ABI v1)
// RFC 5869 HKDF-SHA256 Extract+Expand contract facade + full byte-stream engine.
// Reuses std/hmac (RFC 2104) with zero heap and zero libc.
//
// Region ABI (>= 4096 i32 words):
//   s[0..2047]    : std/hmac & std/sha256 scratch/output (s[96..127], ok=s[192], err=s[193], out_len=s[194])
//   s[2048..]     : caller-owned salt/PRK/IKM/info/OKM buffers
//   Internal Expand scratch (safe from caller buffers in 2048..3487):
//     s[3488..3519] : T(i-1) (32 bytes)
//     s[3520..4063] : T(i-1) || info || counter_byte (up to 32 + 512 + 1 = 545 bytes)
//
// Error codes (s[193]): 0=ok, 1=bad_len/bounds, 2=bad_byte, 3=bad_region
import std/hmac

fn std_hkdf_sha256_max_okm_len() -> int = 8160;
fn std_hkdf_okm_len_ok(l:int) -> int = (l >= 0 && l <= 8160) ? 1 : 0;

// ---- Byte-stream RFC 5869 HKDF-SHA256 Extract + Expand ----

// RFC 5869 §2.2: PRK = HMAC-SHA256(salt, IKM).
// Writes 32-byte PRK into s[96..127], sets s[192]=1, s[193]=0, s[194]=32.
// Empty salt (salt_len == 0) is equivalent to 32 zero bytes in HMAC-SHA256.
fn std_hkdf_extract_run(s:ints, salt_off:int, salt_len:int, ikm_off:int, ikm_len:int) -> ints =
  std_hmac_sha256_run(s, salt_off, salt_len, ikm_off, ikm_len);

// Internal Expand block step (k = 0..n-1, counter = k + 1).
fn std_hkdf_expand_step(s:ints, k:int, prk_off:int, prk_len:int, info_off:int, info_len:int, okm_off:int, okm_len:int) -> ints =
  ints_get(s, 192, 0) != 1 && k > 0 ? s :
  let ctr = k + 1 in
  let prev_len = k == 0 ? 0 : 32 in
  let s0 = prev_len == 0 ? s : iterate(std_cc20_copy_at, 32, s, 3488, 3520) in
  let s1 = iterate(std_cc20_copy_at, info_len, s0, info_off, 3520 + prev_len) in
  let s2 = ints_set(s1, 3520 + prev_len + info_len, ctr) in
  let mlen = prev_len + info_len + 1 in
  let s3 = std_hmac_sha256_run(s2, prk_off, prk_len, 3520, mlen) in
  ints_get(s3, 192, 0) != 1 ? s3 :
  let s4 = iterate(std_cc20_copy_at, 32, s3, 96, 3488) in
  let out_base = k * 32 in
  let rem = okm_len - out_base in
  let take = rem < 32 ? rem : 32 in
  iterate(std_cc20_copy_at, take, s4, 96, okm_off + out_base);

// RFC 5869 §2.3: Expand(PRK, info, L) -> OKM at s[okm_off .. okm_off + okm_len - 1].
// Uses internal scratch at s[3488..4063]; caller buffers must lie within s[2048..3487].
// Sets s[192]=1, s[193]=0, s[194]=okm_len on success.
fn std_hkdf_expand_run(s:ints, prk_off:int, prk_len:int, info_off:int, info_len:int, okm_off:int, okm_len:int) -> ints =
  ints_len(s) < 4096 ? std_cc20_fail(s, 3) :
  (std_hkdf_okm_len_ok(okm_len) == 0 || prk_len < 0 || prk_len > 1024 || info_len < 0 || info_len > 512) ?
    std_cc20_fail(s, 1) :
  (prk_off < 2048 || prk_off + prk_len > 3488) ? std_cc20_fail(s, 1) :
  (info_off < 2048 || info_off + info_len > 3488) ? std_cc20_fail(s, 1) :
  (okm_off < 2048 || okm_off + okm_len > 3488) ? std_cc20_fail(s, 1) :
  okm_len == 0 ? ints_set(ints_set(ints_set(s, 192, 1), 193, 0), 194, 0) :
  let n = (okm_len + 31) / 32 in
  let s0 = ints_set(ints_set(s, 192, 1), 193, 0) in
  let s1 = iterate(std_hkdf_expand_step, n, s0, prk_off, prk_len, info_off, info_len, okm_off, okm_len) in
  ints_get(s1, 192, 0) != 1 ? s1 :
  ints_set(ints_set(ints_set(s1, 192, 1), 193, 0), 194, okm_len);

// Full RFC 5869 HKDF-SHA256 (Extract then Expand).
// Note: prk_tmp_off must be in [2048..3487] and disjoint from info/okm (e.g. 3456).
fn std_hkdf_sha256_run(s:ints, salt_off:int, salt_len:int, ikm_off:int, ikm_len:int, info_off:int, info_len:int, prk_tmp_off:int, okm_off:int, okm_len:int) -> ints =
  ints_len(s) < 4096 ? std_cc20_fail(s, 3) :
  (prk_tmp_off < 2048 || prk_tmp_off + 32 > 3488) ? std_cc20_fail(s, 1) :
  let e = std_hkdf_extract_run(s, salt_off, salt_len, ikm_off, ikm_len) in
  ints_get(e, 192, 0) != 1 ? e :
  let e1 = iterate(std_cc20_copy_at, 32, e, 96, prk_tmp_off) in
  std_hkdf_expand_run(e1, prk_tmp_off, 32, info_off, info_len, okm_off, okm_len);
// === end std/hkdf.gs ===

// === begin std/hkdf_sha512.gs ===
// Canonical GS Standard Library: std/hkdf_sha512 (ABI v1)
// RFC 5869 HKDF-SHA512 Extract+Expand contract facade reusing std/hmac_sha512.
import std/hmac_sha512
import std/chacha20

fn std_hkdf_sha512_max_okm_len() -> int = 16320;
fn std_hkdf_sha512_blocks_needed(l:int) -> int = std_chacha20_blocks_needed(l);
fn std_hkdf_sha512_okm_len_ok(l:int) -> int = (l >= 0 && l <= 16320) ? 1 : 0;
// === end std/hkdf_sha512.gs ===

// === begin std/hmac.gs ===
// Canonical GS Standard Library: std/hmac (ABI v1)
// RFC 2104 HMAC-SHA256 scalar contract facade + full byte-stream engine.
// Reuses std/sha256 (FIPS 180-4) with zero heap and zero libc.
//
// Region ABI (>= 2048 i32 words; caller inputs placed at offsets >= 2048):
//   s[0..194]     : std/sha256 workspace & output (digest s[96..127], ok=s[192], err=s[193], out_len=s[194])
//   s[256..1791]  : std/sha256 message staging buffer
//   s[1920..1983] : normalized 64-byte key K0
//   s[1984..2015] : inner 32-byte digest scratch
//   s[2048..]     : caller-owned key/msg buffers (never clobbered)
//
// Error codes (s[193]): 0=ok, 1=bad_len/bounds, 2=bad_byte, 3=bad_region
import std/sha256

fn std_hmac_ipad_byte() -> int = 54;
fn std_hmac_opad_byte() -> int = 92;
fn std_hmac_blocks_needed(out_len:int) -> int = out_len > 0 ? ((out_len + 31) / 32) : 0;

// ---- Byte-stream RFC 2104 HMAC-SHA256 engine ----

fn std_hmac_xor_pad_step(s:ints, i:int, pad:int) -> ints =
  ints_set(s, 256 + i, u32_xor(u32(ints_get(s, 1920 + i, 0)), u32(pad)));

fn std_hmac_prepare_key(s:ints, key_off:int, key_len:int) -> ints =
  let z = iterate(std_cc20_zero_at, 64, s, 1920) in
  key_len > 64 ? (
    let c = iterate(std_cc20_copy_at, key_len, z, key_off, 256) in
    let h = std_sha256_digest_bytes_run(c, 256, key_len) in
    ints_get(h, 192, 0) != 1 ? h :
    iterate(std_cc20_copy_at, 32, h, 96, 1920)
  ) : iterate(std_cc20_copy_at, key_len, z, key_off, 1920);

fn std_hmac_sha256_run(s:ints, key_off:int, key_len:int, msg_off:int, msg_len:int) -> ints =
  ints_len(s) < 2048 ? std_cc20_fail(s, 3) :
  (key_len < 0 || key_len > 1024 || msg_len < 0 || msg_len > 1024) ? std_cc20_fail(s, 1) :
  (key_off < 2048 || key_off + key_len > ints_len(s)) ? std_cc20_fail(s, 1) :
  (msg_off < 2048 || msg_off + msg_len > ints_len(s)) ? std_cc20_fail(s, 1) :
  let s0 = ints_set(s, 193, 0) in
  let s1 = iterate(std_cc20_check_byte, key_len, s0, key_off) in
  ints_get(s1, 193, 0) != 0 ? s1 :
  let s2 = iterate(std_cc20_check_byte, msg_len, s1, msg_off) in
  ints_get(s2, 193, 0) != 0 ? s2 :
  let s3 = std_hmac_prepare_key(s2, key_off, key_len) in
  ints_get(s3, 193, 0) != 0 ? s3 :
  let i0 = iterate(std_hmac_xor_pad_step, 64, s3, 54) in
  let i1 = iterate(std_cc20_copy_at, msg_len, i0, msg_off, 320) in
  let i2 = std_sha256_digest_bytes_run(i1, 256, 64 + msg_len) in
  ints_get(i2, 192, 0) != 1 ? i2 :
  let i3 = iterate(std_cc20_copy_at, 32, i2, 96, 1984) in
  let o0 = iterate(std_hmac_xor_pad_step, 64, i3, 92) in
  let o1 = iterate(std_cc20_copy_at, 32, o0, 1984, 320) in
  std_sha256_digest_bytes_run(o1, 256, 96);

// Constant-time 32-byte tag comparison (1=equal, 0=mismatch or out of bounds).
fn std_hmac_ct_diff_step(acc:int, i:int, s:ints, a_off:int, b_off:int) -> int =
  u32_or(acc, u32_xor(u32(ints_get(s, a_off + i, 0)), u32(ints_get(s, b_off + i, 0))));

fn std_hmac_ct_eq_32(s:ints, a_off:int, b_off:int) -> int =
  (a_off < 0 || b_off < 0 || a_off + 32 > ints_len(s) || b_off + 32 > ints_len(s)) ? 0 :
  (iterate(std_hmac_ct_diff_step, 32, 0, s, a_off, b_off) == 0 ? 1 : 0);
// === end std/hmac.gs ===

// === begin std/hmac_sha1.gs ===
// Canonical GS Standard Library: std/hmac_sha1 (ABI v1)
// RFC 2104 / RFC 2202 HMAC-SHA1 byte-stream engine reusing std/sha1.
// Zero heap, zero libc.
//
// Region ABI (>= 2048 i32 words; caller inputs placed at offsets >= 2048):
//   s[0..127]     : std/sha1 workspace & output (digest s[32..51])
//   s[192]        : ok (1=success, 0=error)
//   s[193]        : err_code (0=ok, 1=bad_len/bounds, 2=bad_byte)
//   s[194]        : out_len (20 on success)
//   s[256..1791]  : message staging buffer (64B pad + up to 1472B message)
//   s[1920..1983] : normalized 64-byte key K0
//   s[1984..2003] : inner 20-byte digest scratch
//   s[2048..]     : caller-owned key/msg buffers (never clobbered)
import std/sha1
import std/chacha20

fn std_hmac_sha1_xor_pad_step(s:ints, i:int, pad_byte:int) -> ints =
  ints_set(s, 256 + i, u32_xor(u32_and(ints_get(s, 1920 + i, 0), 255), pad_byte));

fn std_hmac_sha1_norm_key(s:ints, key_off:int, key_len:int) -> ints =
  let s0 = iterate(std_cc20_zero_at, 64, s, 1920) in
  key_len > 64 ?
    let s1 = std_sha1_run(s0, key_off, key_len) in
    iterate(std_cc20_copy_at, 20, s1, 32, 1920) :
    (key_len > 0 ? iterate(std_cc20_copy_at, key_len, s0, key_off, 1920) : s0);

// Computes RFC 2104 HMAC-SHA1(key=s[key_off..key_off+key_len-1], msg=s[msg_off..msg_off+msg_len-1]).
// Writes 20-byte tag to s[out_off..out_off+19] and sets s[192]=1, s[193]=0, s[194]=20 on success.
fn std_hmac_sha1_run(s:ints, key_off:int, key_len:int, msg_off:int, msg_len:int, out_off:int) -> ints =
  let cap = ints_len(s) in
  (cap < 2048 || key_off < 2048 || msg_off < 2048 || out_off < 0 ||
   key_len < 0 || key_len > 1472 || msg_len < 0 || msg_len > 1472 ||
   key_off + key_len > cap || msg_off + msg_len > cap || out_off + 20 > cap) ?
    std_cc20_fail(s, 1) :
  let s_clr = ints_set(ints_set(ints_set(s, 192, 0), 193, 0), 194, 0) in
  let s_ck = key_len > 0 ? iterate(std_cc20_check_byte, key_len, s_clr, key_off) : s_clr in
  ints_get(s_ck, 193, 0) != 0 ? s_ck :
  let s_cm = msg_len > 0 ? iterate(std_cc20_check_byte, msg_len, s_ck, msg_off) : s_ck in
  ints_get(s_cm, 193, 0) != 0 ? s_cm :
  let s0 = std_hmac_sha1_norm_key(s_cm, key_off, key_len) in
  let s1 = iterate(std_hmac_sha1_xor_pad_step, 64, s0, 54) in
  let s2 = msg_len > 0 ? iterate(std_cc20_copy_at, msg_len, s1, msg_off, 320) : s1 in
  let s3 = std_sha1_run(s2, 256, 64 + msg_len) in
  let s4 = iterate(std_cc20_copy_at, 20, s3, 32, 1984) in
  let s5 = iterate(std_hmac_sha1_xor_pad_step, 64, s4, 92) in
  let s6 = iterate(std_cc20_copy_at, 20, s5, 1984, 320) in
  let s7 = std_sha1_run(s6, 256, 84) in
  let s8 = out_off == 32 ? s7 : iterate(std_cc20_copy_at, 20, s7, 32, out_off) in
  ints_set(ints_set(ints_set(s8, 192, 1), 193, 0), 194, 20);
// === end std/hmac_sha1.gs ===

// === begin std/hmac_sha512.gs ===
// Canonical GS Standard Library: std/hmac_sha512 (ABI v1)
// RFC 4231 / RFC 2104 HMAC-SHA512 contract facade reusing std/sha512 (block=128, digest=64).
import std/sha512
// === end std/hmac_sha512.gs ===

// === begin std/hmac_tag_cmp.gs ===
import std/hdr_status
import std/sha256-protocol
// std/hmac_tag_cmp.gs — Constant-Time MAC Tag Comparison & Length Contract (Pure-GS)
// Enforces allowed tag lengths (16/20/32/48/64 B) and branchless diff-accumulator check.

fn hmt_valid_len(tag_len: int) -> bool =
  tag_len == 16 || tag_len == 20 || tag_len == 32 || tag_len == 48 || tag_len == 64;

fn hmt_ct_eq_u64_pair(a0: int, a1: int, b0: int, b1: int, tag_len: int) -> int =
  !hmt_valid_len(tag_len) ? gs_hdr_err1() :
  (((a0 ^ b0) | (a1 ^ b1)) == 0 ? gs_hdr_ok() : gs_hdr_err2());
// === end std/hmac_tag_cmp.gs ===

// === begin std/pbkdf2.gs ===
// Canonical GS Standard Library: std/pbkdf2 (ABI v1)
// RFC 2898 / RFC 6070 PBKDF2-HMAC-SHA256 scalar contract facade + full byte-stream engine.
// Reuses std/hmac and std/sha256 with zero heap, zero libc, and precomputed
// HMAC ipad/opad SHA-256 midstates for strictly linear O(1)-AST inner loops.
//
// Region ABI (>= 4096 i32 words; caller inputs placed at offsets >= 2048):
//   s[0..194]     : std/sha256 workspace & output (ok=s[192], err=s[193], out_len=s[194])
//   s[256..1791]  : std/sha256 message staging buffer
//   s[1920..2015] : std/hmac normalized key K0 & inner digest scratch
//   s[2048..3487] : caller-owned password, salt, and derived output buffers
//   s[3488..3519] : reserved T scratch (32 bytes, kept compatible)
//   s[3520..4035] : salt || INT_32_BE(i) scratch (up to 512 + 4 bytes)
//   s[4040..4047] : T_w[0..7] (8 packed u32 words as i32 bit patterns)
//   s[4048..4055] : U_w[0..7] (8 packed u32 words as i32 bit patterns)
//   s[4064..4071] : precomputed HMAC ipad SHA-256 midstate H[0..7]
//   s[4072..4079] : precomputed HMAC opad SHA-256 midstate H[0..7]
//
// Error codes (s[193]): 0=ok, 1=bad_len/bounds/params, 2=bad_byte, 3=bad_region
import std/hmac

fn std_pbkdf2_min_work_words(pw_bytes:int, salt_bytes:int, out_bytes:int) -> int =
  let pw = std_max(0, pw_bytes) in
  let sw = std_max(0, salt_bytes) in
  let ow = std_max(0, out_bytes) in
  96 + pw + sw + ow;

fn std_pbkdf2_header_words() -> int = 224;

fn std_pbkdf2_words(password_bytes:int, salt_bytes:int, length:int) -> int =
  std_pbkdf2_header_words() +
  std_max(0, (length + 3) / 4) +
  std_max(0, (password_bytes + 3) / 4) +
  std_max(0, (salt_bytes + 3) / 4);

fn std_pbkdf2_params_ok(iterations:int, out_len:int) -> int =
  (iterations > 0 && out_len > 0 && out_len <= 1048576) ? 1 : 0;

// ---- Byte-stream RFC 2898 / RFC 6070 PBKDF2-HMAC-SHA256 engine ----

fn std_pbkdf2_xor_w_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, std_sha256_i32(u32_xor(u32(ints_get(s, dst + i, 0)), u32(ints_get(s, src + i, 0)))));

fn std_pbkdf2_pack_u_to_word(s:ints, i:int, src:int, dst:int) -> ints =
  let o = src + i * 4 in
  let b0 = u32_and(ints_get(s, o, 0), 255) in
  let b1 = u32_and(ints_get(s, o + 1, 0), 255) in
  let b2 = u32_and(ints_get(s, o + 2, 0), 255) in
  let b3 = u32_and(ints_get(s, o + 3, 0), 255) in
  let w = u32_or(u32_or(u32_shl(b0, 24), u32_shl(b1, 16)),
                 u32_or(u32_shl(b2, 8), b3)) in
  ints_set(s, dst + i, std_sha256_i32(w));

fn std_pbkdf2_emit_byte_step(s:ints, i:int, w_off:int, out_base:int) -> ints =
  let w = u32(ints_get(s, w_off + (i / 4), 0)) in
  let sh = (3 - (i % 4)) * 8 in
  ints_set(s, out_base + i, u32_and(u32_shr(w, sh), 255));

// Precompute SHA-256 midstate for a 64-byte HMAC pad block (K0 ^ pad).
// Assumes K[0..63] is initialized in s[32..95] and K0 is in s[1920..1983].
fn std_pbkdf2_precompute_mid(s:ints, pad:int, dst_off:int) -> ints =
  let s0 = std_sha256_init_iv(s) in
  let s1 = iterate(std_hmac_xor_pad_step, 64, s0, pad) in
  let s2 = iterate(std_sha256_load_be_word, 16, s1, 256) in
  let s3 = std_sha256_compress(s2) in
  iterate(std_cc20_copy_at, 8, s3, 0, dst_off);

// Compress one 32-byte block (8 packed words at w_off) on top of a 64-byte
// midstate at mid_off (total message length = 96 bytes = 768 bits).
// Reads w_off into W[0..7] BEFORE loading mid_off into H[0..7] so w_off=0 is safe.
fn std_pbkdf2_hmac32_fast(s:ints, mid_off:int, w_off:int) -> ints =
  let s0 = iterate(std_cc20_copy_at, 8, s, w_off, 16) in
  let s1 = iterate(std_cc20_copy_at, 8, s0, mid_off, 0) in
  let s2 = ints_set(s1, 24, -2147483648) in
  let s3 = iterate(std_cc20_zero_at, 6, s2, 25) in
  let s4 = ints_set(s3, 31, 768) in
  std_sha256_compress(s4);

fn std_pbkdf2_iter_step(s:ints, j:int) -> ints =
  let s1 = std_pbkdf2_hmac32_fast(s, 4064, 4048) in
  let s2 = std_pbkdf2_hmac32_fast(s1, 4072, 0) in
  let s3 = iterate(std_cc20_copy_at, 8, s2, 0, 4048) in
  iterate(std_pbkdf2_xor_w_step, 8, s3, 0, 4040);

fn std_pbkdf2_block_step(s:ints, b:int) -> ints =
  ints_get(s, 192, 0) != 1 && b > 0 ? s :
  let pw_off = ints_get(s, 4056, 0) in
  let pw_len = ints_get(s, 4057, 0) in
  let salt_off = ints_get(s, 4058, 0) in
  let salt_len = ints_get(s, 4059, 0) in
  let iterations = ints_get(s, 4060, 0) in
  let out_off = ints_get(s, 4061, 0) in
  let out_len = ints_get(s, 4062, 0) in
  let idx = b + 1 in
  let s0 = iterate(std_cc20_copy_at, salt_len, s, salt_off, 3520) in
  let s1 = ints_set(s0, 3520 + salt_len, (idx >> 24) & 255) in
  let s2 = ints_set(s1, 3520 + salt_len + 1, (idx >> 16) & 255) in
  let s3 = ints_set(s2, 3520 + salt_len + 2, (idx >> 8) & 255) in
  let s4 = ints_set(s3, 3520 + salt_len + 3, idx & 255) in
  let u1 = std_hmac_sha256_run(s4, pw_off, pw_len, 3520, salt_len + 4) in
  ints_get(u1, 192, 0) != 1 ? u1 :
  let tw = iterate(std_pbkdf2_pack_u_to_word, 8, u1, 96, 4040) in
  let uw = iterate(std_cc20_copy_at, 8, tw, 4040, 4048) in
  let done = iterations > 1 ? iterate(std_pbkdf2_iter_step, iterations - 1, uw) : uw in
  let out_base = b * 32 in
  let rem = out_len - out_base in
  let take = rem < 32 ? rem : 32 in
  iterate(std_pbkdf2_emit_byte_step, take, done, 4040, out_off + out_base);

// RFC 2898 §5.2 PBKDF2-HMAC-SHA256.
// Writes out_len derived bytes into s[out_off .. out_off + out_len - 1].
// Caller buffers (password, salt, output) must lie within s[2048..3487].
// Sets s[192]=1, s[193]=0, s[194]=out_len on success.
fn std_pbkdf2_sha256_run(s:ints, pw_off:int, pw_len:int, salt_off:int, salt_len:int, iterations:int, out_off:int, out_len:int) -> ints =
  ints_len(s) < 4096 ? std_cc20_fail(s, 3) :
  (std_pbkdf2_params_ok(iterations, out_len) == 0 || pw_len < 0 || pw_len > 1024 || salt_len < 0 || salt_len > 512) ?
    std_cc20_fail(s, 1) :
  (pw_off < 2048 || pw_off + pw_len > 3488) ? std_cc20_fail(s, 1) :
  (salt_off < 2048 || salt_off + salt_len > 3488) ? std_cc20_fail(s, 1) :
  (out_off < 2048 || out_off + out_len > 3488) ? std_cc20_fail(s, 1) :
  let v0 = ints_set(s, 193, 0) in
  let v1 = iterate(std_cc20_check_byte, pw_len, v0, pw_off) in
  ints_get(v1, 193, 0) != 0 ? v1 :
  let v2 = iterate(std_cc20_check_byte, salt_len, v1, salt_off) in
  ints_get(v2, 193, 0) != 0 ? v2 :
  let k0 = std_hmac_prepare_key(v2, pw_off, pw_len) in
  ints_get(k0, 193, 0) != 0 && pw_len > 64 ? k0 :
  let k1 = std_sha256_init(k0) in
  let m1 = std_pbkdf2_precompute_mid(k1, 54, 4064) in
  let m2 = std_pbkdf2_precompute_mid(m1, 92, 4072) in
  let nblocks = (out_len + 31) / 32 in
  let p0 = ints_set(ints_set(ints_set(m2, 4056, pw_off), 4057, pw_len), 4058, salt_off) in
  let p1 = ints_set(ints_set(ints_set(p0, 4059, salt_len), 4060, iterations), 4061, out_off) in
  let p2 = ints_set(p1, 4062, out_len) in
  let s0 = ints_set(ints_set(p2, 192, 1), 193, 0) in
  let s1 = iterate(std_pbkdf2_block_step, nblocks, s0) in
  ints_get(s1, 192, 0) != 1 ? s1 :
  ints_set(ints_set(ints_set(s1, 192, 1), 193, 0), 194, out_len);
// === end std/pbkdf2.gs ===
