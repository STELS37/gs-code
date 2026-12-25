import std/eth_hdr
import std/gre_hdr

// Arena v2 expansion (974_eth_gre_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  eth_hdr_len() + gre_hdr_len(b) + a + b;
