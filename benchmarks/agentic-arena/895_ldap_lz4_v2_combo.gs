import std/ldap_ber_hdr
import std/lz4

// Arena v2 expansion (895_ldap_lz4_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  ldap_validate(a, 1, 16, b) + std_lz4_min_match() + std_lz4_offset_ok(8, b) + b;
