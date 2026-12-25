import std/crc32c
import std/sha512

// Crypto/Checksum: CRC-32C Castagnoli KAT + SHA-512 block/digest geometry.
fn solve(crc:int, blk:int) -> int =
  let pos = std_crc32c_kat_123456789() == 3808858755 && std_sha512_block_len() == blk in
  let neg = std_sha512_blocks_for_len(0 - 1) == -1 in
  (pos && neg) ? (std_crc32c_step_bit(crc) + 1 + blk + std_sha512_digest_len()) : -1;
