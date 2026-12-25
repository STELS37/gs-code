import std/bindgen_emit_http
import std/validate

// Arena v2 expansion (801_bemit_http_sha256_len_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_http_magic() == 1213486160 && std_val_is_sha256_len(a) == b in
  let neg = std_val_is_sha256_len(63) == 0 && std_val_is_sha256_len(65) == 0 in
  (pos && neg) ? (a + b + 6) : -1;
