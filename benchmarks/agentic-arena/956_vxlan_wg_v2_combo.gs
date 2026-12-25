import std/vxlan_hdr
import std/wireguard_msg_hdr

// Arena v2 expansion (956_vxlan_wg_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  vxlan_validate(8, 0, 100, 0, 64) + wg_min_len(a) + a + b;
