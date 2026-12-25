import std/csv

// RFC 4180 CSV quote/EOL classifier + error enum witness.
fn solve(q:int, eol:int) -> int =
  let pos = std_csv_is_quote(q) == 1 && std_csv_is_eol(eol) == 1 && std_csv_err_ok() == 0 in
  let neg = std_csv_err_unclosed_quote() == 1 && std_csv_err_overflow() == 3 in
  (pos && neg) ? (q + eol) : -1;
