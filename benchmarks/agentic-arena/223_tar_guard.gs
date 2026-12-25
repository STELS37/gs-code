import std/tar

// USTAR tar safe typeflag allowlist + symlink/fifo reject witness.
fn solve(tflag:int, blk:int) -> int =
  let pos = std_tar_is_safe_typeflag(tflag) == 1 && std_tar_block_size() == blk && std_tar_err_ok() == 0 in
  let neg = std_tar_is_safe_typeflag(50) == 0 in
  (pos && neg) ? (tflag + blk) : -1;
