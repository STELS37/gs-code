import std/csv
import std/ini

// Parser: RFC 4180 CSV quote/EOL + INI comment/ctrl rejection.
fn solve(q:int, cmt:int) -> int =
  let pos = std_csv_is_quote(q) == 1 && std_csv_is_eol(10) == 1 && std_ini_is_comment(cmt) == 1 && std_ini_err_ok() == 0 in
  let neg = std_csv_err_overflow() == 3 && std_ini_is_ctrl(1) == 1 in
  (pos && neg) ? (q + 10 + cmt) : -1;
