import std/diff

// Myers diff LCS edit-distance + identical-document invariant.
fn solve(lines:int, lcs:int) -> int =
  let pos = std_diff_bounds_ok(lines, lines) == 1 && std_diff_is_identical(lines, lines, lines) == 1 in
  let neg = std_diff_bounds_ok(300, lines) == 0 in
  (pos && neg) ? std_diff_edit_distance_from_lcs(lines, lines, lcs) : -1;
