import std/tcp_hdr
import std/dccp_hdr

// Arena v2 expansion (836_tcp_flags_dccp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = tcp_validate_hdr(a, 50000, 5, 16, b) == 0 && dccp_validate(a, 50000, 3, 9, b) == 0 in
  let neg = tcp_validate_hdr(a, 50000, 5, 6, b) == -3 && dccp_validate(a, 50000, 3, 10, b) == -3 in
  (pos && neg) ? (a + b + 6) : -1;
