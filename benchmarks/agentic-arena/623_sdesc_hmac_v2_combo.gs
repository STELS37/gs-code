import std/service_descriptor
import std/hmac

// Pillar 5 Zero-MD: GSD4 service descriptor + HMAC-SHA256 RFC 2104 constants.
fn solve(max_bytes:int, bs:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_hmac_sha256_block_size() == bs && std_hmac_ipad_byte() == 54 in
  pos ? (max_bytes + bs + std_hmac_sha256_digest_size()) : -1;
