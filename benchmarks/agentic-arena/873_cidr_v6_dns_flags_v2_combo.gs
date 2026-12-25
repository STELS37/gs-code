import std/cidr_v6_match
import std/dns_hdr_flags

// Arena v2 expansion (873_cidr_v6_dns_flags_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ck = cidr6_validate_prefix(a) == 0 && cidr6_validate_prefix(129) == -1 && cidr6_contains_u64(100, 1, 100, 9, a) == 1 && cidr6_contains_u64(100, 1, 101, 1, a) == 0 in
  let dk = dns_flags_validate(0, b) == 0 && dns_flags_validate(16, b) == -3 && dns_flags_validate(0, 11) == -1 in
  (ck && dk) ? (a + b) : -1;
