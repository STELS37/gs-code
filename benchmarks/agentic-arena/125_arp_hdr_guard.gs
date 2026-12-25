import std/arp_hdr

// RFC 826 ARP 28-byte packet positive + fail-closed invalid-oper guard.
fn solve(oper:int, avail:int) -> int =
  let pos = arp_validate(1, 2048, 6, 4, oper, avail) in
  let neg = arp_validate(1, 2048, 6, 4, 9, avail) in
  (pos == 0 && neg == -4) ? (avail + oper) : -1;
