import std/base32_crockford
import std/blake2b

// Arena v2 expansion (906_b32c_blake2b_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  b32c_char_val(a) + b32c_encoded_len(b) + blake2b_out_len_ok(b) + blake2b_rounds();
