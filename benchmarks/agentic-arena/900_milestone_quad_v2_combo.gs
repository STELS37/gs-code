import std/crc8
import std/dns_wire
import std/dns_rr_parse
import std/lz4

// Arena v2 expansion (900_milestone_quad_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  crc8_len_ok(a) + dns_label_len_ok(32) + dns_name_len_ok(b) + dnsrr_validate(1, 1, 300, 4, a) + std_lz4_min_match() + std_lz4_offset_ok(a, b) + a + b;
