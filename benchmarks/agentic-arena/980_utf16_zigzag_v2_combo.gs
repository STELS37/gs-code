import std/utf16
import std/zigzag

// Arena v2 milestone (980_utf16_zigzag_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  (utf16_max_cp() & 255) + zigzag_bijective_tag() + a + b;
