import std/bindgen_emit_ipc
import std/validate

// Arena v2 expansion (809_bemit_ipc_u64_step_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_ipc_magic() == 1229996849 && std_val_u64_step_ok(a, b, 18, 5) == 1 in
  let neg = std_val_u64_step_ok(18, 6, 18, 5) == 0 && std_val_u64_step_ok(19, 0, 18, 5) == 0 in
  (pos && neg) ? (a + b + 6) : -1;
