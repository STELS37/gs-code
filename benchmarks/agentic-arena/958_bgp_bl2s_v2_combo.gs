import std/bgp_msg_hdr
import std/blake2s

// Arena v2 expansion (958_bgp_bl2s_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  bgp_hdr_len() + blake2s_block_bytes() + a + b;
