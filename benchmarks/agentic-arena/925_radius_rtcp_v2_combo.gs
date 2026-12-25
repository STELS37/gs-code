import std/radius_hdr
import std/rtcp_hdr

// Arena v2 expansion (925_radius_rtcp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  radius_code_ok(1) + rtcp_pkt_bytes(6) + a + b;
