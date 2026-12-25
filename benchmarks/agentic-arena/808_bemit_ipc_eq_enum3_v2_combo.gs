import std/bindgen_emit_ipc
import std/validate

// Arena v2 expansion (808_bemit_ipc_eq_enum3_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_ipc_magic() == 1229996849 && std_val_eq_enum3(a, 3, b, 11) == 1 in
  let neg = std_val_eq_enum3(9, 3, 7, 11) == 0 && std_val_eq_enum3(0, 3, 7, 11) == 0 in
  (pos && neg) ? (a + b + 6) : -1;
