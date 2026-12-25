import std/tar
import std/semver

// Archive/Version: USTAR tar safe typeflag allowlist + SemVer 2.0.0 order.
fn solve(tflag:int, maj1:int) -> int =
  let pos = std_tar_is_safe_typeflag(tflag) == 1 && std_tar_block_size() == 512 && std_semver_cmp_core(maj1, 0, 0, 1, 9, 9) == 1 in
  let neg = std_tar_is_safe_typeflag(50) == 0 && std_semver_cmp_core(1, 0, 0, maj1, 0, 0) == -1 in
  (pos && neg) ? (tflag + 512 + maj1 * 10 + 1) : -1;
