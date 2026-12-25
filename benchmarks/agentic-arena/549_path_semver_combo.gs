import std/path
import std/semver

// Path/Version: path separator/crossing guard + SemVer 2.0.0 comparison symmetry.
fn solve(sep:int, maj1:int) -> int =
  let pos = std_path_is_sep(sep) == 1 && std_path_crossing_sign(0, 10, 5) == 1 && std_semver_cmp_core(maj1, 0, 0, 1, 9, 9) == 1 in
  let neg = std_path_is_sep(65) == 0 && std_semver_cmp_core(1, 0, 0, maj1, 0, 0) == -1 in
  (pos && neg) ? (sep + 1 + maj1 * 10 + 1) : -1;
