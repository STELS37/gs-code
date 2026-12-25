import std/crc16_ccitt
import std/dns_wire

// Arena v2 expansion (972_crc16_dns_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  crc16_ccitt_poly() + dns_header_bytes() + a + b;
