import std/path
import std/ini

// Path/Parser: path separator/crossing guard + INI comment/ctrl guard.
fn solve(sep:int, cmt:int) -> int =
  let pos = std_path_is_sep(sep) == 1 && std_path_crossing_sign(0, 10, 5) == 1 && std_ini_is_comment(cmt) == 1 && std_ini_err_ok() == 0 in
  let neg = std_path_is_sep(65) == 0 && std_ini_is_ctrl(1) == 1 in
  (pos && neg) ? (sep + 1 + cmt) : -1;
