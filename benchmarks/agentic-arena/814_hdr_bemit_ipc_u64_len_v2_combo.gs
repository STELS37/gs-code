import std/hdr_status
import std/bindgen_emit_ipc
import std/validate

// Arena v2 expansion (814_hdr_bemit_ipc_u64_len_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_ipc_magic() == 1229996849 && gs_c_20() == a && std_val_is_u64_len_ok(a) == b in
  let neg = std_val_is_u64_len_ok(0) == 0 && std_val_is_u64_len_ok(21) == 0 in
  (pos && neg) ? (a + b + 6) : -1;
