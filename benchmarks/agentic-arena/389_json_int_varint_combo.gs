import std/json-integer
import std/varint

// Codec/Parser: JSON i64 digit-length boundary + base-128 varint guard.
fn solve(digits:int, cont_byte:int) -> int =
  let pos = std_jint_fits_i64(digits) == 1 && std_jint_status_ok() == 1 && std_varint_is_cont(cont_byte) == 1 in
  let neg = std_jint_fits_i64(20) == 0 && std_varint_is_cont(5) == 0 in
  (pos && neg) ? (digits + std_jint_status_ok() + std_varint_max_bytes_u64() + std_varint_payload7(cont_byte)) : -1;
