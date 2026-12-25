import std/pbkdf2
import std/varint

// Pillar 5 ABI v2 (788_pbkdf2_varint_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = std_pbkdf2_params_ok(a, 32) == 1 && std_varint_zigzag_encode_i32(b) == 6 && std_varint_is_cont(128) == 1 in
  let neg = std_pbkdf2_params_ok(a, 0) == 0 && std_varint_is_cont(64) == 0 in
  (pos && neg) ? (a + std_varint_zigzag_encode_i32(b) + std_varint_max_bytes_u64() + std_pbkdf2_sha256_hash_len()) : -1;
