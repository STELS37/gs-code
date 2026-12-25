import std/bindgen_unix_sock
import std/websocket_frame

// Pillar 5 ABI v2 (765_busock_wsf_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = busock_path_len_ok(a) == 1 && wsf_ok() == 0 && wsf_err_rsv() == -1 && wsf_err_mask() == -4 in
  let neg = busock_flags_safe(0) == 0 && wsf_err_opcode() != 0 in
  (pos && neg) ? (a + b + busock_frame_prefix_bytes() - wsf_err_ctrl()) : -1;
