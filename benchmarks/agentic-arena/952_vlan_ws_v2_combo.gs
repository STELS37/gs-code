import std/vlan_8021q_hdr
import std/websocket

// Arena v2 expansion (952_vlan_ws_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  vlan_tpid_dot1q() + std_ws_event_text() + a + b;
