/// Opt-in exact checked fixed decimal signed-i64 coefficient rescale with no implicit rounding.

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
