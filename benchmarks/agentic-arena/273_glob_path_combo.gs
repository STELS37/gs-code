import std/glob
import std/path

// Cross-module: Glob metachar/range check + Path separator/crossing topology guard.
fn solve(meta:int, sep:int) -> int =
  let pos = std_glob_is_meta(meta) == 1 && std_glob_in_range(65, 65, 90) == 1 && std_path_is_sep(sep) == 1 && std_path_crossing_sign(0, 10, 5) == 1 in
  let neg = std_glob_is_meta(65) == 0 && std_path_is_sep(65) == 0 in
  (pos && neg) ? (meta + 65 + sep + 1) : -1;
