import std/ntp_packet
import std/ospf_hdr

// Arena v2 expansion (914_ntp_ospf_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  ntp_min_len() + ntp_validate_header(a, 0, 4, 3, 2) + ospf_hdr_len() + ospf_validate(2, 1, b, 0, a) + a + b;
