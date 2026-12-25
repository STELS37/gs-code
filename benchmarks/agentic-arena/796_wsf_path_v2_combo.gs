import std/websocket_frame
import std/path

// Pillar 5 ABI v2 (796_wsf_path_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = wsf_ok() == 0 && std_path_is_sep(a) == 1 && std_path_crossing_sign(0, b, 5) == 1 in
  let neg = wsf_err_mask() != 0 && std_path_is_sep(65) == 0 in
  (pos && neg) ? (a + b - wsf_err_mask() - wsf_err_rsv()) : -1;
