import std/crc64
import std/sha512

// Crypto/Checksum: CRC-64 width/len guard + FIPS 180-4 SHA-512 block geometry.
fn solve(msg_len:int, blk:int) -> int =
  let pos = std_crc64_width_bits() == 64 && std_crc64_len_ok(msg_len) == 1 && std_sha512_block_len() == blk in
  let neg = std_crc64_len_ok(0 - 1) == 0 && std_sha512_blocks_for_len(0 - 1) == -1 in
  (pos && neg) ? (64 + msg_len + blk + std_sha512_digest_len()) : -1;
