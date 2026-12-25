import std/ext4_superblock

// ext4 superblock geometry positive + fail-closed non-pow2 inode-size guard.
fn solve(inode_size:int, blocks_count:int) -> int =
  let pos = ext4_validate_sb(ext4_magic(), 2, inode_size, blocks_count, 512) in
  let neg = ext4_validate_sb(ext4_magic(), 2, 300, blocks_count, 512) in
  (pos == 0 && neg == -3) ? (blocks_count + inode_size) : -1;
