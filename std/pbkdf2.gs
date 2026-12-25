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
  std_sha256_workspace_words() + pw + sw + ow;

fn std_pbkdf2_header_words() -> int = 224;

fn std_pbkdf2_words(password_bytes:int, salt_bytes:int, length:int) -> int =
  std_pbkdf2_header_words() +
  std_max(0, (length + 3) / 4) +
  std_max(0, (password_bytes + 3) / 4) +
  std_max(0, (salt_bytes + 3) / 4);

fn std_pbkdf2_sha256_hash_len() -> int = 32;

fn std_pbkdf2_params_ok(iterations:int, out_len:int) -> int =
  (iterations > 0 && out_len > 0 && out_len <= 1048576) ? 1 : 0;

// ---- Byte-stream RFC 2898 / RFC 6070 PBKDF2-HMAC-SHA256 engine ----

fn std_pbkdf2_fail(s:ints, err:int) -> ints =
  ints_set(ints_set(ints_set(s, 192, 0), 193, err), 194, 0);

fn std_pbkdf2_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0));

fn std_pbkdf2_zero_step(s:ints, i:int, dst:int) -> ints =
  ints_set(s, dst + i, 0);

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
  iterate(std_pbkdf2_copy_step, 8, s3, 0, dst_off);

// Compress one 32-byte block (8 packed words at w_off) on top of a 64-byte
// midstate at mid_off (total message length = 96 bytes = 768 bits).
// Reads w_off into W[0..7] BEFORE loading mid_off into H[0..7] so w_off=0 is safe.
fn std_pbkdf2_hmac32_fast(s:ints, mid_off:int, w_off:int) -> ints =
  let s0 = iterate(std_pbkdf2_copy_step, 8, s, w_off, 16) in
  let s1 = iterate(std_pbkdf2_copy_step, 8, s0, mid_off, 0) in
  let s2 = ints_set(s1, 24, -2147483648) in
  let s3 = iterate(std_pbkdf2_zero_step, 6, s2, 25) in
  let s4 = ints_set(s3, 31, 768) in
  std_sha256_compress(s4);

fn std_pbkdf2_iter_step(s:ints, j:int) -> ints =
  let s1 = std_pbkdf2_hmac32_fast(s, 4064, 4048) in
  let s2 = std_pbkdf2_hmac32_fast(s1, 4072, 0) in
  let s3 = iterate(std_pbkdf2_copy_step, 8, s2, 0, 4048) in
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
  let s0 = iterate(std_pbkdf2_copy_step, salt_len, s, salt_off, 3520) in
  let s1 = ints_set(s0, 3520 + salt_len, (idx >> 24) & 255) in
  let s2 = ints_set(s1, 3520 + salt_len + 1, (idx >> 16) & 255) in
  let s3 = ints_set(s2, 3520 + salt_len + 2, (idx >> 8) & 255) in
  let s4 = ints_set(s3, 3520 + salt_len + 3, idx & 255) in
  let u1 = std_hmac_sha256_run(s4, pw_off, pw_len, 3520, salt_len + 4) in
  ints_get(u1, 192, 0) != 1 ? u1 :
  let tw = iterate(std_pbkdf2_pack_u_to_word, 8, u1, 96, 4040) in
  let uw = iterate(std_pbkdf2_copy_step, 8, tw, 4040, 4048) in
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
  ints_len(s) < 4096 ? std_pbkdf2_fail(s, 3) :
  (std_pbkdf2_params_ok(iterations, out_len) == 0 || pw_len < 0 || pw_len > 1024 || salt_len < 0 || salt_len > 512) ?
    std_pbkdf2_fail(s, 1) :
  (pw_off < 2048 || pw_off + pw_len > 3488) ? std_pbkdf2_fail(s, 1) :
  (salt_off < 2048 || salt_off + salt_len > 3488) ? std_pbkdf2_fail(s, 1) :
  (out_off < 2048 || out_off + out_len > 3488) ? std_pbkdf2_fail(s, 1) :
  let v0 = ints_set(s, 193, 0) in
  let v1 = iterate(std_hmac_check_byte, pw_len, v0, pw_off) in
  ints_get(v1, 193, 0) != 0 ? v1 :
  let v2 = iterate(std_hmac_check_byte, salt_len, v1, salt_off) in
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
