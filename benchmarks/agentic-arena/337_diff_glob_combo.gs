import std/diff
import std/glob

// Algorithmic: Myers diff LCS edit distance + glob metachar/range check.
fn solve(lines:int, meta:int) -> int =
  let pos = std_diff_bounds_ok(lines, lines) == 1 && std_diff_is_identical(lines, lines, lines) == 1 && std_glob_is_meta(meta) == 1 in
  let neg = std_diff_bounds_ok(300, lines) == 0 && std_glob_is_meta(65) == 0 in
  (pos && neg) ? (std_diff_edit_distance_from_lcs(lines, lines, 6) + meta + 65) : -1;
