/// Standalone gate verifying GS-STD-DECIMAL-EXACT-RESCALE-V1 exact checked i64 rescale contract.

/// Returns 1 if decimal scale is within supported signed-i64 range 0..18 inclusive.
fn dec_rescale_scale_ok(scale:int) -> int =
  (scale >= 0 && scale <= 18) ? 1 : 0;

/// Returns exact 10^k for 0 <= k <= 18, or 0 for out-of-range k.
fn dec_rescale_pow10(k:int) -> int =
  k == 0 ? 1 :
  k == 1 ? 10 :
  k == 2 ? 100 :
  k == 3 ? 1000 :
  k == 4 ? 10000 :
  k == 5 ? 100000 :
  k == 6 ? 1000000 :
  k == 7 ? 10000000 :
  k == 8 ? 100000000 :
  k == 9 ? 1000000000 :
  k == 10 ? 10000000000 :
  k == 11 ? 100000000000 :
  k == 12 ? 1000000000000 :
  k == 13 ? 10000000000000 :
  k == 14 ? 100000000000000 :
  k == 15 ? 1000000000000000 :
  k == 16 ? 10000000000000000 :
  k == 17 ? 100000000000000000 :
  k == 18 ? 1000000000000000000 : 0;

/// Returns signed 64-bit maximum constant (2^63 - 1).
fn dec_rescale_i64_max() -> int = 9223372036854775807;

/// Returns signed 64-bit minimum constant (-2^63) without literal overflow.
fn dec_rescale_i64_min() -> int = (0 - 9223372036854775807) - 1;

/// Checks overflow for upscaling coeff by 10^diff (0=ok, -2=overflow).
fn dec_rescale_up_status(coeff:int, diff:int) -> int =
  let p = dec_rescale_pow10(diff) in
  coeff == 0 ? 0 :
  coeff > (dec_rescale_i64_max() / p) ? -2 :
  coeff < (dec_rescale_i64_min() / p) ? -2 : 0;

/// Checks exact divisibility for downscaling coeff by 10^diff (0=ok, -3=inexact).
fn dec_rescale_down_status(coeff:int, diff:int) -> int =
  let p = dec_rescale_pow10(diff) in
  (coeff % p) != 0 ? -3 : 0;

/// Computes exact rescale status: 0=ok, -1=bad_scale, -2=overflow, -3=inexact_rounding.
fn dec_rescale_status(coeff:int, from_scale:int, to_scale:int) -> int =
  (dec_rescale_scale_ok(from_scale) == 0 || dec_rescale_scale_ok(to_scale) == 0) ? -1 :
  from_scale == to_scale ? 0 :
  to_scale > from_scale ? dec_rescale_up_status(coeff, to_scale - from_scale) :
  dec_rescale_down_status(coeff, from_scale - to_scale);

/// Computes exact rescaled signed-i64 coefficient when status==0; returns original coeff on error.
fn dec_rescale_value(coeff:int, from_scale:int, to_scale:int) -> int =
  dec_rescale_status(coeff, from_scale, to_scale) != 0 ? coeff :
  from_scale == to_scale ? coeff :
  to_scale > from_scale ? (coeff * dec_rescale_pow10(to_scale - from_scale)) :
  (coeff / dec_rescale_pow10(from_scale - to_scale));

/// Verifies one exact rescale roundtrip (from_s -> to_s -> from_s) returns coeff unchanged.
fn check_roundtrip(coeff:int, from_s:int, to_s:int) -> int =
  let s1 = dec_rescale_status(coeff, from_s, to_s) in
  let v1 = dec_rescale_value(coeff, from_s, to_s) in
  let s2 = dec_rescale_status(v1, to_s, from_s) in
  let v2 = dec_rescale_value(v1, to_s, from_s) in
  (s1 == 0 && s2 == 0 && v2 == coeff) ? 1 : 0;

/// Verifies composition (s0 -> s1 -> s2) matches direct (s0 -> s2).
fn check_compose(coeff:int, s0:int, s1:int, s2:int) -> int =
  let st1 = dec_rescale_status(coeff, s0, s1) in
  let v1 = dec_rescale_value(coeff, s0, s1) in
  let st2 = dec_rescale_status(v1, s1, s2) in
  let v2 = dec_rescale_value(v1, s1, s2) in
  let std = dec_rescale_status(coeff, s0, s2) in
  let vd = dec_rescale_value(coeff, s0, s2) in
  (st1 == 0 && st2 == 0 && std == 0 && v2 == vd) ? 1 : 0;

/// Exercises full scale diffs 0..18, i64 bounds, overflow, no-implicit-rounding, roundtrip, and composition.
effect(pure)
fn main() -> int =
  let mx = dec_rescale_i64_max() in
  let mn = dec_rescale_i64_min() in
  let b_bad = (dec_rescale_status(1, -1, 0) == -1 &&
               dec_rescale_status(1, 0, -1) == -1 &&
               dec_rescale_status(1, 19, 0) == -1 &&
               dec_rescale_status(1, 0, 19) == -1) ? 1 : 0 in
  let b_same = (dec_rescale_status(mx, 18, 18) == 0 &&
                dec_rescale_value(mx, 18, 18) == mx &&
                dec_rescale_status(mn, 0, 0) == 0 &&
                dec_rescale_value(mn, 0, 0) == mn) ? 1 : 0 in
  let b_ovf = (dec_rescale_status(mx / 10, 0, 1) == 0 &&
               dec_rescale_status((mx / 10) + 1, 0, 1) == -2 &&
               dec_rescale_value((mx / 10) + 1, 0, 1) == ((mx / 10) + 1) &&
               dec_rescale_status(mn / 10, 0, 1) == 0 &&
               dec_rescale_status((mn / 10) - 1, 0, 1) == -2 &&
               dec_rescale_value((mn / 10) - 1, 0, 1) == ((mn / 10) - 1) &&
               dec_rescale_status(10, 0, 18) == -2 &&
               dec_rescale_status(0 - 10, 0, 18) == -2 &&
               dec_rescale_status(0, 0, 18) == 0) ? 1 : 0 in
  let b_inex = (dec_rescale_status(12345, 2, 0) == -3 &&
                dec_rescale_value(12345, 2, 0) == 12345 &&
                dec_rescale_status(0 - 1, 1, 0) == -3 &&
                dec_rescale_status(mx, 1, 0) == -3 &&
                dec_rescale_status(mn, 1, 0) == -3) ? 1 : 0 in
  let b_rt = (check_roundtrip(1, 0, 18) == 1 &&
              check_roundtrip(0 - 1, 0, 18) == 1 &&
              check_roundtrip(9, 0, 18) == 1 &&
              check_roundtrip(0 - 9, 0, 18) == 1 &&
              check_roundtrip(1234567, 2, 10) == 1 &&
              check_roundtrip(0 - 1234567, 3, 12) == 1 &&
              check_roundtrip(0, 18, 0) == 1) ? 1 : 0 in
  let b_cmp = (check_compose(42, 0, 6, 12) == 1 &&
               check_compose(0 - 42, 1, 5, 17) == 1 &&
               check_compose(42000000, 9, 6, 3) == 1 &&
               check_compose(7, 0, 18, 0) == 1) ? 1 : 0 in
  b_bad == 0 ? 11 :
  b_same == 0 ? 12 :
  b_ovf == 0 ? 13 :
  b_inex == 0 ? 14 :
  b_rt == 0 ? 15 :
  b_cmp == 0 ? 16 : 0;
