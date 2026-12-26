import std/ext4_superblock

// Linux ext4 1024-byte superblock positive + fail-closed magic guard.
fn solve(log_bs:int, avail:int) -> int =
  let pos = ext4_sb_validate(61267, log_bs, avail) in
  let neg = ext4_sb_validate(0, log_bs, avail) in
  (pos == 0 && neg == -2) ? (ext4_block_size(log_bs) + avail) : -1;
