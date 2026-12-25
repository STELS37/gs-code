import std/cidr_v6_match

// IPv6 CIDR hi/lo prefix match positive + fail-closed prefix>128 guard.
fn solve(net_hi:int, plen:int) -> int =
  let pos = cidr6_contains_u64(net_hi, 0, net_hi, 1, plen) in
  let neg = cidr6_validate_prefix(129) in
  (pos == 1 && neg == -1) ? (net_hi + plen) : -1;
