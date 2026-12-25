import std/glob

// Glob wildcard metachar + range boundary witness.
fn solve(meta:int, ch:int) -> int =
  let pos = std_glob_is_meta(meta) == 1 && std_glob_in_range(ch, 65, 90) == 1 in
  let neg = std_glob_is_meta(ch) == 0 && std_glob_err_unclosed_class() == 1 in
  (pos && neg) ? (meta + ch) : -1;
