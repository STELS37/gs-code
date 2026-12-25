import std/bindgen_emit_http
import std/validate

// Arena v2 expansion (803_bemit_http_hex_any_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_http_magic() == 1213486160 && std_val_is_hex_any(a) == 1 && std_val_is_hex_any(b) == 1 in
  let neg = std_val_is_hex_any(71) == 0 && std_val_is_hex_any(122) == 0 in
  (pos && neg) ? (a + b + 6) : -1;
