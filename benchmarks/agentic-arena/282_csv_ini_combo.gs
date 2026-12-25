import std/csv
import std/ini

// Cross-module: RFC 4180 CSV quote/EOL + INI comment/ctrl rejection guard.
fn solve(q:int, cmt:int) -> int =
  let pos = std_csv_is_quote(q) == 1 && std_csv_is_eol(10) == 1 && std_ini_is_comment(cmt) == 1 && std_ini_err_ok() == 0 in
  let neg = std_csv_err_unclosed_quote() == 1 && std_ini_is_ctrl(1) == 1 in
  (pos && neg) ? (q + cmt + 10) : -1;
