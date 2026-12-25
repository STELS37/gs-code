import std/bindgen_c_ffi
import std/websocket_frame

// Pillar 5 ABI v2 (769_bcffi_wsf_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bcffi_ptr_aligned(a) == 1 && wsf_err_opcode() == -2 && wsf_err_ctrl() == -3 in
  let neg = bcffi_ptr_aligned(7) == 0 && wsf_ok() != -1 in
  (pos && neg) ? (a + b + bcffi_target_id() - wsf_err_mask()) : -1;
