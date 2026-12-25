import std/bindgen_emit_http
import std/validate

// Arena v2 expansion (802_bemit_http_hex_lower_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_http_magic() == 1213486160 && std_val_is_hex_lower(a) == 1 && std_val_is_hex_lower(b) == 1 in
  let neg = std_val_is_hex_lower(65) == 0 && std_val_is_hex_lower(103) == 0 in
  (pos && neg) ? (a + b + 6) : -1;
