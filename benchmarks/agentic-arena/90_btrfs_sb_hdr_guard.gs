import std/btrfs_sb_hdr

// Btrfs 4096-byte superblock positive + fail-closed non-power-of-two sectorsize guard.
fn solve(ssz:int, nsz:int) -> int =
  let pos = btrfs_sb_validate(1380467295, 1298092902, ssz, nsz, 4096) in
  let neg = btrfs_sb_validate(1380467295, 1298092902, 5000, nsz, 4096) in
  (pos == 0 && neg == -3) ? (ssz + nsz) : -1;
