import std/radius_hdr

// RFC 2865 RADIUS 20-byte packet header positive + fail-closed code guard.
fn solve(pkt_len:int, avail:int) -> int =
  let pos = radius_validate(1, pkt_len, avail) in
  let neg = radius_validate(9, pkt_len, avail) in
  (pos == 0 && neg == -1) ? pkt_len : -1;
