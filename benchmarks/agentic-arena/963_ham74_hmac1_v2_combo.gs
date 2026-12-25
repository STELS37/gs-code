import std/hamming74
import std/hmac_sha1

// Arena v2 expansion (963_ham74_hmac1_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  hamming74_max_nibble() + std_hmac_sha1_block_size() + a + b;
