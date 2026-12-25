import std/blake2b
import std/blake2s

// Arena v2 expansion (903_blake2b_blake2s_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  blake2b_contract_ok(a, b, 128) + blake2b_block_bytes() + blake2s_contract_ok(b, 16, 64) + blake2s_digest_bytes() + a + b;
