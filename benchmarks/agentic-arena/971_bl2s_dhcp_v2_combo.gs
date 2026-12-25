import std/blake2s
import std/dhcpv4_hdr

// Arena v2 expansion (971_bl2s_dhcp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  blake2s_block_bytes() + dhcp_min_len() + a + b;
