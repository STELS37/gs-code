import std/idl_emitter
import std/sha512

// Pillar 5 Zero-MD: IDL target mask allowlist + SHA-512 block/digest geometry.
fn solve(full_mask:int, blk:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_sha512_block_len() == blk in
  let neg = idl_target_mask_ok(0) == 0 && std_sha512_blocks_for_len(0 - 1) == -1 in
  (pos && neg) ? (full_mask + blk + std_sha512_digest_len()) : -1;
