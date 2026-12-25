import std/crc32c
import std/poly1305

// Crypto/Checksum: CRC-32C Castagnoli KAT + RFC 8439 Poly1305 tag guard.
fn solve(crc:int, klen:int) -> int =
  let pos = std_crc32c_kat_123456789() == 3808858755 && std_poly1305_params_ok(klen, 16) == 1 in
  let neg = std_poly1305_params_ok(klen, 8) == 0 in
  (pos && neg) ? (std_crc32c_step_bit(crc) + 1 + klen + 16) : -1;
