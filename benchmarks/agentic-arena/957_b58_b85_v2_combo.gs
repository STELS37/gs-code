import std/base58
import std/base85

// Arena v2 expansion (957_b58_b85_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  b58_max_in() + b85_max_in() + a + b;
