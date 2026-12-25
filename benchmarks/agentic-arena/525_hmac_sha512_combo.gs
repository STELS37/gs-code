import std/hmac
import std/sha512

// Crypto: HMAC-SHA256 RFC 2104 constants + SHA-512 block/digest geometry.
fn solve(bs:int, blk:int) -> int =
  let pos = std_hmac_sha256_block_size() == bs && std_hmac_ipad_byte() == 54 && std_sha512_block_len() == blk in
  let neg = std_sha512_blocks_for_len(0 - 1) == -1 in
  (pos && neg) ? (bs + std_hmac_sha256_digest_size() + blk + std_sha512_digest_len()) : -1;
