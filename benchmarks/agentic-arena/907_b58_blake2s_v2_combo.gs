import std/base58
import std/blake2s

// Arena v2 expansion (907_b58_blake2s_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  b58_forbidden_char(73) + b58_len_ok(a) + blake2s_key_len_ok(b) + blake2s_rounds() + a;
