import std/base32_crockford
import std/base58

// Arena v2 expansion (901_b32c_b58_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  b32c_char_val(a) + b32c_encoded_len(b) + b58_forbidden_char(48) + b58_len_ok(b);
