import std/service_descriptor
import std/validate

// Pillar 5 Zero-MD: GSD4 service descriptor + u64 decimal head validator.
fn solve(max_bytes:int, len:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_val_is_dec_digit(53) == 1 && std_val_is_u64_len_ok(len) == 1 in
  let neg = std_val_is_u64_len_ok(21) == 0 in
  (pos && neg) ? (max_bytes + len + 53) : -1;
