import std/igmp_hdr

// RFC 2236/3376 IGMPv2/v3 header positive + fail-closed short-frame guard.
fn solve(msg_type:int, avail:int) -> int =
  let pos = igmp_validate(msg_type, 0, avail) in
  let neg = igmp_validate(msg_type, 0, 8) in
  (pos == 0 && neg == -1) ? (msg_type + avail) : -1;
