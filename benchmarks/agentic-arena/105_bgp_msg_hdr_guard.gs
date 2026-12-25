import std/bgp_msg_hdr

// RFC 4271 BGP-4 19-byte header positive + fail-closed KEEPALIVE-length guard.
fn solve(msg_len:int, avail:int) -> int =
  let pos = bgp_validate(1, msg_len, 4, avail) in
  let neg = bgp_validate(1, 20, 4, avail) in
  (pos == 0 && neg == -2) ? (bgp_hdr_len() + avail) : -1;
