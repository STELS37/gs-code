import std/vxlan_hdr

// RFC 7348 VXLAN 8-byte header positive + fail-closed I-flag guard.
fn solve(vni:int, avail:int) -> int =
  let pos = vxlan_validate(8, 0, vni, 0, avail) in
  let neg = vxlan_validate(0, 0, vni, 0, avail) in
  (pos == 0 && neg == -2) ? (vni + avail) : -1;
