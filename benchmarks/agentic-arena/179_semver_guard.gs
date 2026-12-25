import std/semver

// SemVer 2.0.0 core comparison symmetry + identifier char guard.
fn solve(maj1:int, maj2:int) -> int =
  let pos = std_semver_cmp_core(maj1, 0, 0, maj2, 9, 9) == 1 && std_semver_is_ident_char(65) == 1 in
  let neg = std_semver_cmp_core(maj2, 0, 0, maj1, 0, 0) == -1 && std_semver_err_overflow() == 3 in
  (pos && neg) ? (maj1 * 10 + maj2) : -1;
