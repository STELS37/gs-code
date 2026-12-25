import std/base32_crockford
import std/blake2b

// Arena v2 milestone (997_b32c_bl2b_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  b32c_max_in() + blake2b_block_bytes() + a + b;
