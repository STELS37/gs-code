import std/bindgen_emit_http
import std/validate

// Arena v2 expansion (805_bemit_http_slug_char_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_http_magic() == 1213486160 && std_val_is_slug_char(a) == 1 && std_val_is_slug_char(b) == 1 in
  let neg = std_val_is_slug_char(32) == 0 && std_val_is_slug_char(47) == 0 in
  (pos && neg) ? (a + b + 6) : -1;
