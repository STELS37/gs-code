import std/adler32
import std/sha512

// Crypto/Checksum: Adler-32 RFC 1950 modulus + SHA-512 block geometry.
fn solve(mod_val:int, blk:int) -> int =
  let pos = std_adler32_mod() == mod_val && std_adler32_init() == 1 && std_sha512_block_len() == blk in
  let neg = std_sha512_blocks_for_len(0 - 1) == -1 in
  (pos && neg) ? (mod_val + std_adler32_init() + blk + std_sha512_digest_len()) : -1;
