// Canonical GS Standard Library: std/diff (ABI v1)
// Deterministic bounded line-diff / LCS edit-distance contracts for zero-libc CI & manifest auditing.
import std/math

fn std_diff_max_lines() -> int = 256;

fn std_diff_bounds_ok(a_lines:int, b_lines:int) -> int =
  (a_lines >= 0 && b_lines >= 0 && a_lines <= 256 && b_lines <= 256) ? 1 : 0;

fn std_diff_edit_distance_from_lcs(a_lines:int, b_lines:int, lcs_len:int) -> int =
  (a_lines >= lcs_len && b_lines >= lcs_len && lcs_len >= 0) ? ((a_lines - lcs_len) + (b_lines - lcs_len)) : -1;

fn std_diff_is_identical(a_lines:int, b_lines:int, lcs_len:int) -> int =
  (a_lines == b_lines && lcs_len == a_lines && a_lines >= 0) ? 1 : 0;
