import std/bencode_scan
import std/cidr_v6_match

// Arena v2 expansion (877_bencode_cidr6_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = cidr6_contains_u64(42, 7, 42, 7, a) == 1 && cidr6_contains_u64(42, 7, 42, 8, a) == 0 && bcs_validate_depth(b) == 0 in
  ok ? (a + b) : -1;
