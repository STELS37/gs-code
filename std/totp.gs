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

fn std_totp_min_secret_len() -> int = 10;
fn std_totp_default_step() -> int = 30;
fn std_totp_min_digits() -> int = 6;
fn std_totp_max_digits() -> int = 8;

fn std_totp_err_ok() -> int = 0;
fn std_totp_err_bounds() -> int = 1;
fn std_totp_err_digits() -> int = 2;
fn std_totp_err_short_secret() -> int = 3;
fn std_totp_err_step() -> int = 4;
fn std_totp_err_time() -> int = 5;
fn std_totp_err_window() -> int = 6;
fn std_totp_err_hmac() -> int = 7;
fn std_totp_err_code() -> int = 8;
fn std_totp_err_mismatch() -> int = 9;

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
    std_totp_fail(s, std_totp_err_bounds()) :
  (digits < 6 || digits > 8) ?
    std_totp_fail(s, std_totp_err_digits()) :
  key_len < std_totp_min_secret_len() ?
    std_totp_fail(s, std_totp_err_short_secret()) :
  let s0 = std_totp_write_be64(s, msg_off, ctr_hi, ctr_lo) in
  let s1 = std_hmac_sha1_run(s0, key_off, key_len, msg_off, 8, tag_off) in
  ints_get(s1, 192, 0) != 1 ?
    std_totp_fail(s1, std_totp_err_hmac()) :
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
  step <= 0 ? std_totp_fail(s, std_totp_err_step()) :
  now_ts < t0 ? std_totp_fail(s, std_totp_err_time()) :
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
    std_totp_fail(s, std_totp_err_bounds()) :
  (digits < 6 || digits > 8) ?
    std_totp_fail(s, std_totp_err_digits()) :
  key_len < std_totp_min_secret_len() ?
    std_totp_fail(s, std_totp_err_short_secret()) :
  step <= 0 ?
    std_totp_fail(s, std_totp_err_step()) :
  now_ts < t0 ?
    std_totp_fail(s, std_totp_err_time()) :
  (window < 0 || window > 10) ?
    std_totp_fail(s, std_totp_err_window()) :
  let modv = std_totp_pow10(digits) in
  (expected_code < 0 || expected_code >= modv) ?
    std_totp_fail(s, std_totp_err_code()) :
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
    std_totp_fail(s1, std_totp_err_mismatch());
