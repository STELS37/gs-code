import std/gzip_hdr_parse
import std/ikev2_hdr
import std/icmpv6_header

// Arena v2 expansion (888_gzip_ikev2_icmp6_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  gzip_hdr_min_len() + ikev2_hdr_len() + ikev2_validate(32, a, 28, b) + icmp6_validate_header(2, 0, b, 64, 1500) + b;
