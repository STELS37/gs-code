import std/crc32_ieee
import std/crc8

// Arena v2 milestone (984_crc32_crc8_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  (crc32_ieee_poly() & 255) + crc8_poly() + a + b;
