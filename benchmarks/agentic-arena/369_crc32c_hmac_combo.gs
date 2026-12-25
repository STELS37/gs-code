import std/crc32c
import std/hmac

// Crypto/Checksum: CRC-32C Castagnoli KAT + HMAC-SHA256 RFC 2104 constants.
fn solve(crc:int, bs:int) -> int =
  let pos = std_crc32c_kat_123456789() == 3808858755 && std_hmac_sha256_block_size() == bs && std_hmac_opad_byte() == 92 in
  pos ? (std_crc32c_step_bit(crc) + 1 + bs + std_hmac_sha256_digest_size()) : -1;
