import std/validate
import std/semver

// Validation: decimal/u64 head validator + SemVer 2.0.0 core comparison symmetry.
fn solve(len:int, maj1:int) -> int =
  let pos = std_val_is_u64_len_ok(len) == 1 && std_semver_cmp_core(maj1, 0, 0, 1, 9, 9) == 1 && std_semver_is_ident_char(65) == 1 in
  let neg = std_val_is_u64_len_ok(21) == 0 && std_semver_cmp_core(1, 0, 0, maj1, 0, 0) == -1 in
  (pos && neg) ? (len + 53 + maj1 * 10 + 1) : -1;
