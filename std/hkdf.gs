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

fn std_hkdf_sha256_hash_len() -> int = 32;
fn std_hkdf_sha256_max_okm_len() -> int = 8160;
fn std_hkdf_okm_len_ok(l:int) -> int = (l >= 0 && l <= 8160) ? 1 : 0;

// ---- Byte-stream RFC 5869 HKDF-SHA256 Extract + Expand ----

fn std_hkdf_fail(s:ints, err:int) -> ints =
  ints_set(ints_set(ints_set(s, 192, 0), 193, err), 194, 0);

fn std_hkdf_copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  ints_set(s, dst + i, ints_get(s, src + i, 0));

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
  let s0 = prev_len == 0 ? s : iterate(std_hkdf_copy_step, 32, s, 3488, 3520) in
  let s1 = iterate(std_hkdf_copy_step, info_len, s0, info_off, 3520 + prev_len) in
  let s2 = ints_set(s1, 3520 + prev_len + info_len, ctr) in
  let mlen = prev_len + info_len + 1 in
  let s3 = std_hmac_sha256_run(s2, prk_off, prk_len, 3520, mlen) in
  ints_get(s3, 192, 0) != 1 ? s3 :
  let s4 = iterate(std_hkdf_copy_step, 32, s3, 96, 3488) in
  let out_base = k * 32 in
  let rem = okm_len - out_base in
  let take = rem < 32 ? rem : 32 in
  iterate(std_hkdf_copy_step, take, s4, 96, okm_off + out_base);

// RFC 5869 §2.3: Expand(PRK, info, L) -> OKM at s[okm_off .. okm_off + okm_len - 1].
// Uses internal scratch at s[3488..4063]; caller buffers must lie within s[2048..3487].
// Sets s[192]=1, s[193]=0, s[194]=okm_len on success.
fn std_hkdf_expand_run(s:ints, prk_off:int, prk_len:int, info_off:int, info_len:int, okm_off:int, okm_len:int) -> ints =
  ints_len(s) < 4096 ? std_hkdf_fail(s, 3) :
  (std_hkdf_okm_len_ok(okm_len) == 0 || prk_len < 0 || prk_len > 1024 || info_len < 0 || info_len > 512) ?
    std_hkdf_fail(s, 1) :
  (prk_off < 2048 || prk_off + prk_len > 3488) ? std_hkdf_fail(s, 1) :
  (info_off < 2048 || info_off + info_len > 3488) ? std_hkdf_fail(s, 1) :
  (okm_off < 2048 || okm_off + okm_len > 3488) ? std_hkdf_fail(s, 1) :
  okm_len == 0 ? ints_set(ints_set(ints_set(s, 192, 1), 193, 0), 194, 0) :
  let n = (okm_len + 31) / 32 in
  let s0 = ints_set(ints_set(s, 192, 1), 193, 0) in
  let s1 = iterate(std_hkdf_expand_step, n, s0, prk_off, prk_len, info_off, info_len, okm_off, okm_len) in
  ints_get(s1, 192, 0) != 1 ? s1 :
  ints_set(ints_set(ints_set(s1, 192, 1), 193, 0), 194, okm_len);

// Full RFC 5869 HKDF-SHA256 (Extract then Expand).
// Note: prk_tmp_off must be in [2048..3487] and disjoint from info/okm (e.g. 3456).
fn std_hkdf_sha256_run(s:ints, salt_off:int, salt_len:int, ikm_off:int, ikm_len:int, info_off:int, info_len:int, prk_tmp_off:int, okm_off:int, okm_len:int) -> ints =
  ints_len(s) < 4096 ? std_hkdf_fail(s, 3) :
  (prk_tmp_off < 2048 || prk_tmp_off + 32 > 3488) ? std_hkdf_fail(s, 1) :
  let e = std_hkdf_extract_run(s, salt_off, salt_len, ikm_off, ikm_len) in
  ints_get(e, 192, 0) != 1 ? e :
  let e1 = iterate(std_hkdf_copy_step, 32, e, 96, prk_tmp_off) in
  std_hkdf_expand_run(e1, prk_tmp_off, 32, info_off, info_len, okm_off, okm_len);
