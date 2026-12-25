import std/siphash24
import std/xxhash64

// Arena v2 expansion (927_siphash_xxh64_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  siphash_key_ok(a) + siphash_out_bytes() + siphash_msg_len_ok(b) + xxh64_len_ok(b) + xxh64_stripe_bytes() + a + b;
