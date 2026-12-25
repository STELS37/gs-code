import std/fletcher32
import std/hamming74

// Arena v2 expansion (916_fletcher_hamming_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  fletcher32_len_ok(b) + hamming74_nibble_ok(a) + hamming74_code_ok(b) + a + b;
