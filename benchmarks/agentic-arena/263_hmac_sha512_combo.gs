import std/hmac
import std/sha512

// Cross-module: HMAC-SHA256 RFC 2104 ipad/opad + FIPS 180-4 SHA-512 invariants.
fn solve(h256_blk:int, s512_blk:int) -> int =
  let pos = std_hmac_sha256_block_size() == h256_blk && std_hmac_ipad_byte() == 54 && std_hmac_opad_byte() == 92 && std_sha512_block_len() == s512_blk in
  let neg = std_sha512_blocks_for_len(0 - 1) == -1 in
  (pos && neg) ? (h256_blk + std_hmac_sha256_digest_size() + s512_blk + std_sha512_digest_len()) : -1;
