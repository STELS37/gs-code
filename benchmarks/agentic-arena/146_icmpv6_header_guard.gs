import std/icmpv6_header

// RFC 4443/4861 ICMPv6 NDP header positive + fail-closed hop_limit!=255 guard.
fn solve(itype:int, mtu:int) -> int =
  let pos = icmp6_validate_header(itype, 0, 64, 255, mtu) in
  let neg = icmp6_validate_header(itype, 0, 64, 64, mtu) in
  (pos == 0 && neg == -3) ? (mtu + itype) : -1;
