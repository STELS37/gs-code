import std/diff
import std/path

// Algorithmic: Myers diff LCS edit distance + path separator/ray-crossing guard.
fn solve(lines:int, sep:int) -> int =
  let pos = std_diff_bounds_ok(lines, lines) == 1 && std_path_is_sep(sep) == 1 && std_path_crossing_sign(0, 10, 5) == 1 in
  let neg = std_diff_bounds_ok(300, lines) == 0 && std_path_is_sep(65) == 0 in
  (pos && neg) ? (std_diff_edit_distance_from_lcs(lines, lines, 6) + sep + 1) : -1;
