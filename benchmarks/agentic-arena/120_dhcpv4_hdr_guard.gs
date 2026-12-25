import std/dhcpv4_hdr

// RFC 2131 DHCPv4 header positive + fail-closed magic-cookie guard.
fn solve(op:int, avail:int) -> int =
  let pos = dhcp_validate_hdr(op, 1, 6, dhcp_magic_cookie(), avail) in
  let neg = dhcp_validate_hdr(op, 1, 6, 0, avail) in
  (pos == 0 && neg == -4) ? (avail + op) : -1;
