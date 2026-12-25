import std/icmpv4_hdr

// RFC 792 ICMPv4 header positive + fail-closed echo non-zero-code guard.
fn solve(itype:int, pkt_len:int) -> int =
  let pos = icmp4_validate_hdr(itype, 0, pkt_len, 1500) in
  let neg = icmp4_validate_hdr(itype, 1, pkt_len, 1500) in
  (pos == 0 && neg == -2) ? (pkt_len + itype) : -1;
