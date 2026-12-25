import std/frame-abi
import std/sha512

// Pillar 5 ABI v2: Frame ABI v1 header + SHA-512 block/digest geometry.
fn solve(hdr_words:int, blk:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_sha512_block_len() == blk in
  let neg = fabi_err_bad_magic() == 1 && std_sha512_blocks_for_len(0 - 1) == -1 in
  (pos && neg) ? (hdr_words * 10 + 1 + blk + std_sha512_digest_len()) : -1;
