import std/storage
import std/tar_ustar_hdr

// Arena v2 expansion (947_storage_tar_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  std_storage_remaining(a, b) + tar_block_size() + a + b;
