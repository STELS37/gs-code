import std/bencode
import std/csv

// Parser: Bencode nesting depth guard + RFC 4180 CSV quote/EOL classifier.
fn solve(depth:int, q:int) -> int =
  let pos = std_bencode_depth_ok(depth) == 1 && std_csv_is_quote(q) == 1 && std_csv_is_eol(10) == 1 in
  let neg = std_bencode_depth_ok(depth + 1) == 0 && std_csv_err_overflow() == 3 in
  (pos && neg) ? (depth + 1 + q + 10) : -1;
