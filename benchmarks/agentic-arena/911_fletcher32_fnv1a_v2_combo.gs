import std/fletcher32
import std/fnv1a

// Arena v2 expansion (911_fletcher32_fnv1a_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  fletcher32_len_ok(a) + fletcher32_mod() + fnv1a_len_ok(b) + a + b;
