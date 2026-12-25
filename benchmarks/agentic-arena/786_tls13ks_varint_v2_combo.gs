import std/tls13_key_schedule
import std/varint

// Pillar 5 ABI v2 (786_tls13ks_varint_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = std_varint_max_bytes_u64() == a && std_varint_zigzag_encode_i32(b) == 10 && tls13ks_prefix_len() == 6 in
  let neg = std_varint_is_cont(127) == 0 && std_varint_err_truncated() != 0 in
  (pos && neg) ? (a + std_varint_zigzag_encode_i32(b) + std_varint_payload7(200) + tls13ks_prefix_len()) : -1;
