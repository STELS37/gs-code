import std/crc32c
import std/chacha20

// Crypto/Checksum: CRC-32C Castagnoli KAT + RFC 8439 ChaCha20 param guard.
fn solve(crc:int, klen:int) -> int =
  let pos = std_crc32c_kat_123456789() == 3808858755 && std_chacha20_params_ok(klen, 12, 0) == 1 in
  let neg = std_chacha20_params_ok(16, 12, 0) == 0 in
  (pos && neg) ? (std_crc32c_step_bit(crc) + 1 + klen + std_chacha20_rounds()) : -1;
