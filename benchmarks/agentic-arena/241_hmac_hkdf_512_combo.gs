import std/hmac_sha512
import std/hkdf_sha512

// Cross-module: HMAC-SHA512 + HKDF-SHA512 block/hash consistency.
fn solve(blen:int, hlen:int) -> int =
  let pos = std_hmac_sha512_block_len() == blen && std_hmac_sha512_digest_len() == hlen && std_hkdf_sha512_hash_len() == hlen in
  (pos) ? (blen + hlen + std_hkdf_sha512_blocks_needed(blen)) : -1;
