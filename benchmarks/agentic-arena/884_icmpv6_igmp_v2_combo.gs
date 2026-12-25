import std/icmpv6_header
import std/igmp_hdr

// Arena v2 expansion (884_icmpv6_igmp_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  icmp6_min_ipv6_mtu() + (icmp6_is_ndp(a) ? 1 : 0) + icmp6_validate_header(a, 0, b, 255, 1280) + igmp_type_valid(34) + igmp_validate(34, 0, b) + b;
