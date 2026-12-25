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

fn std_hmac_sha256_block_size() -> int = 64;
fn std_hmac_sha256_digest_size() -> int = 32;
fn std_hmac_ipad_byte() -> int = 54;
fn std_hmac_opad_byte() -> int = 92;
fn std_hmac_blocks_needed(out_len:int) -> int = out_len > 0 ? ((out_len + 31) / 32) : 0;

// ---- Byte-stream RFC 2104 HMAC-SHA256 engine ----

fn std_hmac_fail(s:ints, err:int) -> ints =
  ints_set(ints_set(ints_set(s, 192, 0), 193, err), 194, 0);

fn std_hmac_check_byte(s:ints, i:int, off:int) -> ints =
  ints_get(s, 193, 0) != 0 ? s :
  let b = ints_get(s, off + i, -1) in
  (b >= 0 && b <= 255) ? s : std_hmac_fail(s, 2);

fn std_hmac_zero_step(s:ints, i:int, dst:int) -> ints =
  ints_set(s, dst + i, 0);

fn std_hmac_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0));

fn std_hmac_xor_pad_step(s:ints, i:int, pad:int) -> ints =
  ints_set(s, 256 + i, u32_xor(u32(ints_get(s, 1920 + i, 0)), u32(pad)));

fn std_hmac_prepare_key(s:ints, key_off:int, key_len:int) -> ints =
  let z = iterate(std_hmac_zero_step, 64, s, 1920) in
  key_len > 64 ? (
    let c = iterate(std_hmac_copy_step, key_len, z, key_off, 256) in
    let h = std_sha256_digest_bytes_run(c, 256, key_len) in
    ints_get(h, 192, 0) != 1 ? h :
    iterate(std_hmac_copy_step, 32, h, 96, 1920)
  ) : iterate(std_hmac_copy_step, key_len, z, key_off, 1920);

fn std_hmac_sha256_run(s:ints, key_off:int, key_len:int, msg_off:int, msg_len:int) -> ints =
  ints_len(s) < 2048 ? std_hmac_fail(s, 3) :
  (key_len < 0 || key_len > 1024 || msg_len < 0 || msg_len > 1024) ? std_hmac_fail(s, 1) :
  (key_off < 2048 || key_off + key_len > ints_len(s)) ? std_hmac_fail(s, 1) :
  (msg_off < 2048 || msg_off + msg_len > ints_len(s)) ? std_hmac_fail(s, 1) :
  let s0 = ints_set(s, 193, 0) in
  let s1 = iterate(std_hmac_check_byte, key_len, s0, key_off) in
  ints_get(s1, 193, 0) != 0 ? s1 :
  let s2 = iterate(std_hmac_check_byte, msg_len, s1, msg_off) in
  ints_get(s2, 193, 0) != 0 ? s2 :
  let s3 = std_hmac_prepare_key(s2, key_off, key_len) in
  ints_get(s3, 193, 0) != 0 ? s3 :
  let i0 = iterate(std_hmac_xor_pad_step, 64, s3, 54) in
  let i1 = iterate(std_hmac_copy_step, msg_len, i0, msg_off, 320) in
  let i2 = std_sha256_digest_bytes_run(i1, 256, 64 + msg_len) in
  ints_get(i2, 192, 0) != 1 ? i2 :
  let i3 = iterate(std_hmac_copy_step, 32, i2, 96, 1984) in
  let o0 = iterate(std_hmac_xor_pad_step, 64, i3, 92) in
  let o1 = iterate(std_hmac_copy_step, 32, o0, 1984, 320) in
  std_sha256_digest_bytes_run(o1, 256, 96);

// Constant-time 32-byte tag comparison (1=equal, 0=mismatch or out of bounds).
fn std_hmac_ct_diff_step(acc:int, i:int, s:ints, a_off:int, b_off:int) -> int =
  u32_or(acc, u32_xor(u32(ints_get(s, a_off + i, 0)), u32(ints_get(s, b_off + i, 0))));

fn std_hmac_ct_eq_32(s:ints, a_off:int, b_off:int) -> int =
  (a_off < 0 || b_off < 0 || a_off + 32 > ints_len(s) || b_off + 32 > ints_len(s)) ? 0 :
  (iterate(std_hmac_ct_diff_step, 32, 0, s, a_off, b_off) == 0 ? 1 : 0);
