import std/tar
import std/compression

// Cross-module: USTAR tar safe typeflag allowlist + compression workspace bounds.
fn solve(tflag:int, have:int) -> int =
  let pos = std_tar_is_safe_typeflag(tflag) == 1 && std_tar_block_size() == 512 && std_compression_fits(have) == 1 && std_compression_status_ok() == 1 in
  let neg = std_tar_is_safe_typeflag(50) == 0 && std_compression_fits(2047) == 0 && std_compression_status_oom() == 3 in
  (pos && neg) ? (tflag + 512 + have + 1) : -1;
