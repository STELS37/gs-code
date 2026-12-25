import std/compression
import std/crc32_ieee

// Arena v2 milestone (998_comp_crc32_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_compression_workspace_words() + (crc32_ieee_poly() & 255) + a + b;
