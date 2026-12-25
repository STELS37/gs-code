import std/crc16_ccitt
import std/dns_rr_parse

// Arena v2 expansion (897_crc16_dns_rr_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  crc16_ccitt_len_ok(a) + dnsrr_validate(28, 1, 600, b, a) + a + b;
