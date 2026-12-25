import std/service_descriptor
import std/sha512

// Pillar 5 Zero-MD: GSD4 service descriptor + SHA-512 block/digest geometry.
fn solve(max_bytes:int, blk:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_sha512_block_len() == blk in
  let neg = std_sha512_blocks_for_len(0 - 1) == -1 in
  (pos && neg) ? (max_bytes + blk + std_sha512_digest_len()) : -1;
