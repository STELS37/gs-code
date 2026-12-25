import std/hdr_status
import std/validate

// Arena v2 expansion (819_hdr_validate_dec_and_hex_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = gs_hdr_ok() == 0 && std_val_is_dec_digit(a) == 1 && std_val_is_hex_any(b) == 1 in
  let neg = std_val_is_dec_digit(b) == 0 && std_val_is_hex_any(71) == 0 in
  (pos && neg) ? (a + b + 6) : -1;
