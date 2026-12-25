import std/sha256-protocol
import std/timezone

// Arena v2 milestone (978_sha256p_tz_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_sha256p_region_words() + std_tz_meta_words() + a + b;
