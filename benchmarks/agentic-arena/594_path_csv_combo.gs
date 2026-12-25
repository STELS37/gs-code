import std/path
import std/csv

// Path/Parser: path separator/crossing guard + RFC 4180 CSV quote/EOL.
fn solve(sep:int, q:int) -> int =
  let pos = std_path_is_sep(sep) == 1 && std_path_crossing_sign(0, 10, 5) == 1 && std_csv_is_quote(q) == 1 && std_csv_is_eol(10) == 1 in
  let neg = std_path_is_sep(65) == 0 && std_csv_err_overflow() == 3 in
  (pos && neg) ? (sep + 1 + q + 10) : -1;
