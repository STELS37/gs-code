import std/url_query
import std/xxhash64

// Arena v2 expansion (923_urlq_xxh64_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  urlq_is_hex(a) + urlq_hex_val(a) + urlq_len_ok(b) + xxh64_len_ok(b) + xxh64_stripe_bytes() + a + b;
