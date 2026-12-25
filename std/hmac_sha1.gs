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

fn std_hmac_sha1_block_size() -> int = 64;
fn std_hmac_sha1_digest_size() -> int = 20;
fn std_hmac_sha1_ipad_byte() -> int = 54;
fn std_hmac_sha1_opad_byte() -> int = 92;

fn std_hmac_sha1_fail(s:ints, err:int) -> ints =
  ints_set(ints_set(ints_set(s, 192, 0), 193, err), 194, 0);

fn std_hmac_sha1_zero_step(s:ints, i:int, dst:int) -> ints =
  ints_set(s, dst + i, 0);

fn std_hmac_sha1_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0));

fn std_hmac_sha1_xor_pad_step(s:ints, i:int, pad_byte:int) -> ints =
  ints_set(s, 256 + i, u32_xor(u32_and(ints_get(s, 1920 + i, 0), 255), pad_byte));

fn std_hmac_sha1_check_byte(s:ints, i:int, off:int) -> ints =
  ints_get(s, 193, 0) != 0 ? s :
  let b = ints_get(s, off + i, -1) in
  (b >= 0 && b <= 255) ? s : std_hmac_sha1_fail(s, 2);

fn std_hmac_sha1_norm_key(s:ints, key_off:int, key_len:int) -> ints =
  let s0 = iterate(std_hmac_sha1_zero_step, 64, s, 1920) in
  key_len > 64 ?
    let s1 = std_sha1_run(s0, key_off, key_len) in
    iterate(std_hmac_sha1_copy_step, 20, s1, 32, 1920) :
    (key_len > 0 ? iterate(std_hmac_sha1_copy_step, key_len, s0, key_off, 1920) : s0);

// Computes RFC 2104 HMAC-SHA1(key=s[key_off..key_off+key_len-1], msg=s[msg_off..msg_off+msg_len-1]).
// Writes 20-byte tag to s[out_off..out_off+19] and sets s[192]=1, s[193]=0, s[194]=20 on success.
fn std_hmac_sha1_run(s:ints, key_off:int, key_len:int, msg_off:int, msg_len:int, out_off:int) -> ints =
  let cap = ints_len(s) in
  (cap < 2048 || key_off < 2048 || msg_off < 2048 || out_off < 0 ||
   key_len < 0 || key_len > 1472 || msg_len < 0 || msg_len > 1472 ||
   key_off + key_len > cap || msg_off + msg_len > cap || out_off + 20 > cap) ?
    std_hmac_sha1_fail(s, 1) :
  let s_clr = ints_set(ints_set(ints_set(s, 192, 0), 193, 0), 194, 0) in
  let s_ck = key_len > 0 ? iterate(std_hmac_sha1_check_byte, key_len, s_clr, key_off) : s_clr in
  ints_get(s_ck, 193, 0) != 0 ? s_ck :
  let s_cm = msg_len > 0 ? iterate(std_hmac_sha1_check_byte, msg_len, s_ck, msg_off) : s_ck in
  ints_get(s_cm, 193, 0) != 0 ? s_cm :
  let s0 = std_hmac_sha1_norm_key(s_cm, key_off, key_len) in
  let s1 = iterate(std_hmac_sha1_xor_pad_step, 64, s0, std_hmac_sha1_ipad_byte()) in
  let s2 = msg_len > 0 ? iterate(std_hmac_sha1_copy_step, msg_len, s1, msg_off, 320) : s1 in
  let s3 = std_sha1_run(s2, 256, 64 + msg_len) in
  let s4 = iterate(std_hmac_sha1_copy_step, 20, s3, 32, 1984) in
  let s5 = iterate(std_hmac_sha1_xor_pad_step, 64, s4, std_hmac_sha1_opad_byte()) in
  let s6 = iterate(std_hmac_sha1_copy_step, 20, s5, 1984, 320) in
  let s7 = std_sha1_run(s6, 256, 84) in
  let s8 = out_off == 32 ? s7 : iterate(std_hmac_sha1_copy_step, 20, s7, 32, out_off) in
  ints_set(ints_set(ints_set(s8, 192, 1), 193, 0), 194, 20);
