import std/base32_crockford
import std/bits

// Arena v2 milestone (982_b32c_bits_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  b32c_max_in() + std_bit_get(a, b) + a + b;
