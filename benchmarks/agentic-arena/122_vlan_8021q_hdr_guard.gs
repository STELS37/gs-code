import std/vlan_8021q_hdr

// IEEE 802.1Q VLAN tag positive + fail-closed reserved-VID-0 guard.
fn solve(tpid:int, tci:int) -> int =
  let pos = vlan_validate_tag(tpid, tci) in
  let neg = vlan_validate_tag(tpid, 0) in
  (pos == 0 && neg == -2) ? (vlan_vid(tci) + 1) : -1;
