import std/ini
import std/kv

// Parser: INI comment/ctrl rejection + KV key-head/ctrl rejection.
fn solve(cmt:int, head:int) -> int =
  let pos = std_ini_is_comment(cmt) == 1 && std_ini_err_ok() == 0 && std_kv_is_key_head(head) == 1 && std_kv_err_ok() == 0 in
  let neg = std_ini_is_ctrl(1) == 1 && std_kv_is_ctrl(1) == 1 in
  (pos && neg) ? (cmt + head) : -1;
