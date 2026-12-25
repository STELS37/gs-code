import std/websocket_frame
import std/tar

// Pillar 5 ABI v2 (795_wsf_tar_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = wsf_ok() == 0 && std_tar_is_safe_typeflag(a) == 1 && std_tar_block_size() == b in
  let neg = wsf_err_rsv() != 0 && std_tar_is_safe_typeflag(50) == 0 in
  (pos && neg) ? (a + b - wsf_err_opcode() - wsf_err_ctrl()) : -1;
