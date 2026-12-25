import std/poly1305
import std/sha512

// Crypto: RFC 8439 Poly1305 tag guard + FIPS 180-4 SHA-512 block/digest geometry.
fn solve(klen:int, blk:int) -> int =
  let pos = std_poly1305_params_ok(klen, 16) == 1 && std_sha512_block_len() == blk && std_sha512_blocks_for_len(0) == 1 in
  let neg = std_poly1305_params_ok(klen, 8) == 0 && std_sha512_blocks_for_len(0 - 1) == -1 in
  (pos && neg) ? (klen + 16 + blk + std_sha512_digest_len()) : -1;
