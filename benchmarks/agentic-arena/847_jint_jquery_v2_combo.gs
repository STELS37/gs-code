import std/json-integer
import std/json-query

// Arena v2 expansion (847_jint_jquery_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = std_jint_fits_i64(a) == 1 && std_jint_fits_i64(20) == 0 && std_jint_fits_i64(0) == 0 in
  let dk = std_jquery_valid_depth(b) == 1 && std_jquery_valid_depth(33) == 0 && std_jquery_valid_depth(-1) == 0 in
  (ok && dk) ? (a + b + std_jint_max_digits() + std_jquery_max_depth() + std_jint_status_ok() + std_jquery_status_found()) : -1;
