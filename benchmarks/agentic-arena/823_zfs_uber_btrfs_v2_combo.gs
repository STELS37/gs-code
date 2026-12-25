import std/zfs_uber_hdr
import std/btrfs_sb_hdr

// Arena v2 expansion (823_zfs_uber_btrfs_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = zfs_uber_validate(12235020, 5000, 1, a) == 0 && btrfs_sb_validate(1380467295, 1298092902, b, 16384, b) == 0 in
  let neg = zfs_uber_validate(12235020, 5001, 1, 128) == -3 && btrfs_sb_validate(1380467295, 1298092902, 4096, 2048, 4096) == -4 in
  (pos && neg) ? (a + b + 6) : -1;
