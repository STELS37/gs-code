import std/sha512
import std/keccak

// Crypto: FIPS 180-4 SHA-512 block/digest + Keccak-f[1600] state topology.
fn solve(blk:int, words:int) -> int =
  let pos = std_sha512_block_len() == blk && std_sha512_blocks_for_len(0) == 1 && std_keccak_state_words() == words && std_keccak_rounds() == 24 in
  let neg = std_sha512_blocks_for_len(0 - 1) == -1 && std_keccak_row_start(7) == 5 in
  (pos && neg) ? (blk + std_sha512_digest_len() + words + std_keccak_rounds()) : -1;
