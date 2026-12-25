import std/bindgen_emit_ipc
import std/validate

// Arena v2 expansion (807_bemit_ipc_pos_int_head_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_ipc_magic() == 1229996849 && std_val_is_pos_int_head(a, b) == 1 in
  let neg = std_val_is_pos_int_head(48, 2) == 0 && std_val_is_pos_int_head(49, 0) == 0 in
  (pos && neg) ? (a + b + 6) : -1;
