import std/tar
import std/glob

// Archive/Path: USTAR tar safe typeflag allowlist + glob metachar/range guard.
fn solve(tflag:int, meta:int) -> int =
  let pos = std_tar_is_safe_typeflag(tflag) == 1 && std_tar_block_size() == 512 && std_glob_is_meta(meta) == 1 in
  let neg = std_tar_is_safe_typeflag(50) == 0 && std_glob_is_meta(65) == 0 in
  (pos && neg) ? (tflag + 512 + meta + 65) : -1;
