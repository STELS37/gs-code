import std/path
import std/kv

// Path/Parser: path separator/crossing guard + KV key-head/ctrl guard.
fn solve(sep:int, head:int) -> int =
  let pos = std_path_is_sep(sep) == 1 && std_path_crossing_sign(0, 10, 5) == 1 && std_kv_is_key_head(head) == 1 && std_kv_err_ok() == 0 in
  let neg = std_path_is_sep(65) == 0 && std_kv_is_ctrl(1) == 1 in
  (pos && neg) ? (sep + 1 + head) : -1;
