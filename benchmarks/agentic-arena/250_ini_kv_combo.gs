import std/ini
import std/kv

// Cross-module: INI comment/key classifier + KV key-head/ctrl FSM guard.
fn solve(cmt:int, head:int) -> int =
  let pos = std_ini_is_comment(cmt) == 1 && std_ini_is_key_char(head) == 1 && std_kv_is_key_head(head) == 1 in
  let neg = std_ini_is_ctrl(1) == 1 && std_kv_is_key_head(48) == 0 && std_kv_is_ctrl(1) == 1 in
  (pos && neg) ? (cmt + head + 48) : -1;
