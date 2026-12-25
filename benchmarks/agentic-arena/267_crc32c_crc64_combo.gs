import std/crc32c
import std/crc64

// Cross-module: CRC-32C Castagnoli KAT + CRC-64 width & negative length guard.
fn solve(crc:int, msg_len:int) -> int =
  let pos = std_crc32c_kat_123456789() == 3808858755 && std_crc64_width_bits() == 64 && std_crc64_len_ok(msg_len) == 1 in
  let neg = std_crc64_len_ok(0 - 1) == 0 in
  (pos && neg) ? (std_crc32c_step_bit(crc) + 1 + 64 + msg_len) : -1;
