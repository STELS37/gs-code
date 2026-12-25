import std/crc64
import std/hmac

// Crypto/Checksum: CRC-64 width/len guard + HMAC-SHA256 RFC 2104 constants.
fn solve(msg_len:int, bs:int) -> int =
  let pos = std_crc64_width_bits() == 64 && std_crc64_len_ok(msg_len) == 1 && std_hmac_sha256_block_size() == bs && std_hmac_ipad_byte() == 54 in
  let neg = std_crc64_len_ok(0 - 1) == 0 in
  (pos && neg) ? (64 + msg_len + bs + std_hmac_sha256_digest_size()) : -1;
