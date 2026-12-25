import std/chacha20
import std/sha512

// Crypto: RFC 8439 ChaCha20 param guard + FIPS 180-4 SHA-512 invariants.
fn solve(klen:int, blk:int) -> int =
  let pos = std_chacha20_params_ok(klen, 12, 0) == 1 && std_sha512_block_len() == blk && std_sha512_blocks_for_len(0) == 1 in
  let neg = std_chacha20_params_ok(16, 12, 0) == 0 && std_sha512_blocks_for_len(0 - 1) == -1 in
  (pos && neg) ? (klen + 12 + std_chacha20_rounds() + blk + std_sha512_digest_len()) : -1;
