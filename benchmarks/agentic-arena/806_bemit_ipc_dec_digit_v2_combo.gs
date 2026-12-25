import std/bindgen_emit_ipc
import std/validate

// Arena v2 expansion (806_bemit_ipc_dec_digit_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_ipc_magic() == 1229996849 && std_val_is_dec_digit(a) == 1 && std_val_is_dec_digit(b) == 1 in
  let neg = std_val_is_dec_digit(47) == 0 && std_val_is_dec_digit(58) == 0 in
  (pos && neg) ? (a + b + 6) : -1;
