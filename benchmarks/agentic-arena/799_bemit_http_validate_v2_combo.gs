import std/bindgen_emit_http
import std/validate

// Pillar 5 ABI v2 (799_bemit_http_validate_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_http_magic() == 1213486160 && std_val_is_dec_digit(a) == 1 && std_val_is_u64_len_ok(b) == 1 in
  let neg = std_val_is_dec_digit(97) == 0 && std_val_is_u64_len_ok(0) == 0 in
  (pos && neg) ? (a + b + 20) : -1;
