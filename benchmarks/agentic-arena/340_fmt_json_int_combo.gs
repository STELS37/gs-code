import std/fmt
import std/json-integer

// Parsing: hex nibble formatter + JSON i64 digit-length overflow guard.
fn solve(n:int, digits:int) -> int =
  let pos = std_fmt_hex_nibble(n) == 97 && std_jint_fits_i64(digits) == 1 && std_jint_status_ok() == 1 in
  let neg = std_fmt_hex_nibble(16) == -1 && std_jint_fits_i64(20) == 0 && std_jint_status_overflow() == 2 in
  (pos && neg) ? (std_fmt_hex_nibble(n) + digits + std_jint_status_ok()) : -1;
