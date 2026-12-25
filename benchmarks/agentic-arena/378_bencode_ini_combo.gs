import std/bencode
import std/ini

// Parser: Bencode nesting depth guard + INI comment/ctrl rejection.
fn solve(depth:int, cmt:int) -> int =
  let pos = std_bencode_depth_ok(depth) == 1 && std_ini_is_comment(cmt) == 1 && std_ini_err_ok() == 0 in
  let neg = std_bencode_depth_ok(depth + 1) == 0 && std_ini_is_ctrl(1) == 1 in
  (pos && neg) ? (depth + 1 + cmt) : -1;
