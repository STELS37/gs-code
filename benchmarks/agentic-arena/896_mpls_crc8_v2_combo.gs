import std/mpls_label
import std/crc8

// Arena v2 expansion (896_mpls_crc8_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  mpls_label(a) + mpls_ttl(a) + mpls_validate_shim(a) + crc8_len_ok(b);
