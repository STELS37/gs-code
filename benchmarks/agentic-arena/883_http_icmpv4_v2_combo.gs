import std/http
import std/icmpv4_hdr

// Arena v2 expansion (883_http_icmpv4_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_http_lower(a) + std_http_ows(32) + std_http_descriptor_capacity(b) + icmp4_validate_hdr(8, 0, b, 1500);
