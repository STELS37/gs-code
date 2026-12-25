import std/path

// Path separator + even-odd ray crossing topology toggle.
fn solve(sep:int, inside:int) -> int =
  let pos = std_path_is_sep(sep) == 1 && std_path_crossing_sign(0, 10, 5) == 1 in
  let neg = std_path_is_sep(65) == 0 && std_path_even_crossing(inside, 1) == 0 in
  (pos && neg) ? (sep + inside) : -1;
