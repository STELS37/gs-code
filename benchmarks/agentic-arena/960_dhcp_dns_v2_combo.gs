import std/dhcpv4_hdr
import std/dns_wire

// Arena v2 expansion (960_dhcp_dns_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  dhcp_min_len() + dns_header_bytes() + a + b;
