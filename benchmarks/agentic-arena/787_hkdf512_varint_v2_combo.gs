import std/hkdf_sha512
import std/varint

// Pillar 5 ABI v2 (787_hkdf512_varint_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = std_hkdf_sha512_okm_len_ok(a) == 1 && std_varint_zigzag_encode_i32(b) == 14 && std_varint_err_ok() == 0 in
  let neg = std_varint_is_cont(0) == 0 && std_hkdf_sha512_okm_len_ok(16321) == 0 in
  (pos && neg) ? (a + std_varint_zigzag_encode_i32(b) + std_hkdf_sha512_blocks_needed(a) + std_varint_max_bytes_u64()) : -1;
