import std/btrfs_sb_hdr
import std/ext4_superblock

// Arena v2 expansion (827_btrfs_pow2_ext4_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = btrfs_is_pow2(a) == 1 && btrfs_is_pow2(b) == 1 && ext4_block_size(4) == b && ext4_magic() == 61267 in
  let neg = btrfs_is_pow2(3000) == 0 && ext4_block_size(-1) == -1 in
  (pos && neg) ? (a + b + 6) : -1;
