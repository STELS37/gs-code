import std/sha512

// FIPS 180-4 SHA-512 block/digest invariants + negative length guard.
fn solve(block_len:int, digest_len:int) -> int =
  let pos = std_sha512_block_len() == block_len && std_sha512_digest_len() == digest_len && std_sha512_blocks_for_len(0) == 1 in
  let neg = std_sha512_blocks_for_len(0 - 1) == -1 in
  (pos && neg) ? (block_len + digest_len) : -1;
