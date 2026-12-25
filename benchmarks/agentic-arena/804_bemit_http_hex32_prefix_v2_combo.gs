import std/bindgen_emit_http
import std/validate

// Arena v2 expansion (804_bemit_http_hex32_prefix_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_http_magic() == 1213486160 && std_val_is_hex32_prefix_len(a) == b in
  let neg = std_val_is_hex32_prefix_len(31) == 0 && std_val_is_hex32_prefix_len(0) == 0 && std_val_is_hex32_prefix_len(65) == 1 in
  (pos && neg) ? (a + b + 6) : -1;
