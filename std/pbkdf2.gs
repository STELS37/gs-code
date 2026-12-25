// Canonical GS Standard Library: std/pbkdf2 (ABI v1)
// RFC 2898 / RFC 6070 PBKDF2-HMAC-SHA256 scalar contract facade + full byte-stream engine.
// Reuses std/hmac (RFC 2104) with zero heap and zero libc.
//
// Region ABI (>= 4096 i32 words):
//   s[0..2047]    : std/hmac & std/sha256 scratch/output (s[96..127], ok=s[192], err=s[193], out_len=s[194])
//   s[2048..3487] : caller-owned password / salt / output buffers (never clobbered by internal scratch)
//   Internal PBKDF2 scratch:
//     s[3488..3519] : T_i accumulator (32 bytes)
//     s[3520..4063] : U_prev / salt || INT_32_BE(block_idx) (up to 512 + 4 = 516 bytes)
//
// Error codes (s[193]): 0=ok, 1=bad_len/bounds, 2=bad_byte, 3=bad_region
import std/sha256
import std/hmac

fn std_pbkdf2_header_words() -> int = 224;

fn std_pbkdf2_words(password_bytes:int, salt_bytes:int, out_len:int) -> int =
  let pw = ((std_max(0, password_bytes) + 3) / 4) in
  let sw = ((std_max(0, salt_bytes) + 3) / 4) in
  let ow = ((std_max(0, out_len) + 3) / 4) in
  std_pbkdf2_header_words() + pw + sw + ow;

fn std_pbkdf2_sha256_hash_len() -> int = 32;

fn std_pbkdf2_params_ok(iterations:int, out_len:int) -> int =
  (iterations > 0 && out_len > 0 && out_len <= 1048576) ? 1 : 0;

// ---- Byte-stream RFC 2898 / RFC 6070 PBKDF2-HMAC-SHA256 engine ----

fn std_pbkdf2_fail(s:ints, err:int) -> ints =
  ints_set(ints_set(ints_set(s, 192, 0), 193, err), 194, 0);

fn std_pbkdf2_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0));

fn std_pbkdf2_xor_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, u32_xor(u32(ints_get(s, dst + i, 0)), u32(ints_get(s, src + i, 0))));

fn std_pbkdf2_iter_step(s:ints, j:int, pw_off:int, pw_len:int) -> ints =
  ints_get(s, 192, 0) != 1 ? s :
  let h = std_hmac_sha256_run(s, pw_off, pw_len, 3520, 32) in
  ints_get(h, 192, 0) != 1 ? h :
  let h1 = iterate(std_pbkdf2_xor_step, 32, h, 96, 3488) in
  iterate(std_pbkdf2_copy_step, 32, h1, 96, 3520);

fn std_pbkdf2_block_step(s:ints, b:int, pw_off:int, pw_len:int, salt_off:int, salt_len:int, iterations:int, out_off:int, out_len:int) -> ints =
  ints_get(s, 192, 0) != 1 && b > 0 ? s :
  let idx = b + 1 in
  let s0 = iterate(std_pbkdf2_copy_step, salt_len, s, salt_off, 3520) in
  let s1 = ints_set(s0, 3520 + salt_len, (idx >> 24) & 255) in
  let s2 = ints_set(s1, 3520 + salt_len + 1, (idx >> 16) & 255) in
  let s3 = ints_set(s2, 3520 + salt_len + 2, (idx >> 8) & 255) in
  let s4 = ints_set(s3, 3520 + salt_len + 3, idx & 255) in
  let u1 = std_hmac_sha256_run(s4, pw_off, pw_len, 3520, salt_len + 4) in
  ints_get(u1, 192, 0) != 1 ? u1 :
  let t0 = iterate(std_pbkdf2_copy_step, 32, u1, 96, 3488) in
  let u0 = iterate(std_pbkdf2_copy_step, 32, t0, 96, 3520) in
  let done = iterations > 1 ? iterate(std_pbkdf2_iter_step, iterations - 1, u0, pw_off, pw_len) : u0 in
  ints_get(done, 192, 0) != 1 ? done :
  let out_base = b * 32 in
  let rem = out_len - out_base in
  let take = rem < 32 ? rem : 32 in
  iterate(std_pbkdf2_copy_step, take, done, 3488, out_off + out_base);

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
  let nblocks = (out_len + 31) / 32 in
  let s0 = ints_set(ints_set(s, 192, 1), 193, 0) in
  let s1 = iterate(std_pbkdf2_block_step, nblocks, s0, pw_off, pw_len, salt_off, salt_len, iterations, out_off, out_len) in
  ints_get(s1, 192, 0) != 1 ? s1 :
  ints_set(ints_set(ints_set(s1, 192, 1), 193, 0), 194, out_len);
