import std/hamming74
import std/luhn

// Arena v2 expansion (912_hamming_luhn_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  hamming74_nibble_ok(a) + hamming74_code_ok(a) + luhn_is_digit(b) + luhn_len_ok(a) + a + b;
