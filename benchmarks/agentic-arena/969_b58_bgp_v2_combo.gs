import std/base58
import std/bgp_msg_hdr

// Arena v2 expansion (969_b58_bgp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  b58_max_in() + bgp_hdr_len() + a + b;
