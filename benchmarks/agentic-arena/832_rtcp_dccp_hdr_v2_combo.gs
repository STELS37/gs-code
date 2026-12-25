import std/rtcp_hdr
import std/dccp_hdr

// Arena v2 expansion (832_rtcp_dccp_hdr_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = rtcp_validate(128, a, 2, b) == 0 && dccp_validate(1024, 5000, 3, 0, b) == 0 in
  let neg = rtcp_validate(64, 200, 2, 12) == -1 && dccp_validate(1024, 5000, 2, 0, 12) == -2 in
  (pos && neg) ? (a + b + 6) : -1;
