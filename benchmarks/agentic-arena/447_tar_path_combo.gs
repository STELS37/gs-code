import std/tar
import std/path

// Archive/Path: USTAR tar safe typeflag allowlist + path separator/crossing guard.
fn solve(tflag:int, sep:int) -> int =
  let pos = std_tar_is_safe_typeflag(tflag) == 1 && std_tar_block_size() == 512 && std_path_is_sep(sep) == 1 && std_path_crossing_sign(0, 10, 5) == 1 in
  let neg = std_tar_is_safe_typeflag(50) == 0 && std_path_is_sep(65) == 0 in
  (pos && neg) ? (tflag + 512 + sep + 1) : -1;
