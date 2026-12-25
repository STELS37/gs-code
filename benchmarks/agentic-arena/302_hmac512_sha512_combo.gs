import std/hmac_sha512
import std/sha512

// Cross-module: HMAC-SHA512 RFC 4868 constants + FIPS 180-4 SHA-512 block geometry.
fn solve(bs:int, ds:int) -> int =
  let pos = std_hmac_sha512_block_len() == bs && std_hmac_sha512_digest_len() == ds && std_sha512_block_len() == bs && std_sha512_digest_len() == ds in
  let neg = std_sha512_blocks_for_len(0 - 1) == -1 && std_hmac_sha512_ipad() == 54 && std_hmac_sha512_opad() == 92 in
  (pos && neg) ? (bs + ds + bs + ds) : -1;
