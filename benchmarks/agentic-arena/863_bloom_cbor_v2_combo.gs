import std/bloom
import std/cbor

// Arena v2 expansion (863_bloom_cbor_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let bk = std_bloom_params_ok(a, b) == 1 && std_bloom_params_ok(7, b) == 0 && std_bloom_byte_size(a) == 32 && std_bloom_probe_index(10, 5, 2, a) == 20 in
  let ck = std_cbor_major(245) == 7 && std_cbor_ai(245) == 21 && std_cbor_true() == 245 && std_cbor_false() == 244 && std_cbor_null() == 246 in
  (bk && ck) ? (std_bloom_byte_size(a) + std_bloom_probe_index(10, 5, 2, a) + b + std_cbor_major(245)) : -1;
