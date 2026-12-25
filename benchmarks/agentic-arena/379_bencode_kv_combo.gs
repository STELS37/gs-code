import std/bencode
import std/kv

// Parser: Bencode nesting depth guard + KV key-head/ctrl rejection.
fn solve(depth:int, head:int) -> int =
  let pos = std_bencode_depth_ok(depth) == 1 && std_kv_is_key_head(head) == 1 && std_kv_err_ok() == 0 in
  let neg = std_bencode_depth_ok(depth + 1) == 0 && std_kv_is_ctrl(1) == 1 in
  (pos && neg) ? (depth + 1 + head) : -1;
