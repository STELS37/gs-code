import std/udp_hdr
import std/wireguard_msg_hdr

// Arena v2 milestone (990_udp_wg_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  udp_validate_hdr(53, 1234, a, 64) + wg_min_len(b) + a + b;
