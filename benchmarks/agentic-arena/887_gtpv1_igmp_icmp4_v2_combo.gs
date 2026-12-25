import std/gtpv1_hdr
import std/igmp_hdr
import std/icmpv4_hdr

// Arena v2 expansion (887_gtpv1_igmp_icmp4_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  gtpv1_hdr_len(a) + gtpv1_validate(a, 255, b, 32) + igmp_type_valid(17) + igmp_validate(17, 10, b) + icmp4_validate_hdr(3, 4, b, 1500) + b;
