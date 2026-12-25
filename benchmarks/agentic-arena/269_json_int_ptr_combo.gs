import std/json-integer
import std/json_pointer

// Cross-module: JSON i64 digit-length boundary + RFC 6901 Pointer escape witness.
fn solve(digits:int, max_t:int) -> int =
  let pos = std_jint_fits_i64(digits) == 1 && std_jint_status_ok() == 1 && std_json_pointer_max_tokens() == max_t && std_json_pointer_valid_escape(48) == 1 in
  let neg = std_jint_fits_i64(20) == 0 && std_json_pointer_valid_escape(50) == 0 in
  (pos && neg) ? (digits + std_jint_status_ok() + max_t + 48) : -1;
