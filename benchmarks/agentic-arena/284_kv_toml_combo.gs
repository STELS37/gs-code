import std/kv
import std/toml_lite

// Cross-module: KV key-head/digit FSM + TOML bare-key/ctrl rejection guard.
fn solve(head:int, digit:int) -> int =
  let pos = std_kv_is_key_head(head) == 1 && std_kv_is_key_char(digit) == 1 && std_toml_is_bare_key_char(head) == 1 in
  let neg = std_kv_is_key_head(digit) == 0 && std_toml_is_ctrl(1) == 1 in
  (pos && neg) ? (head + digit) : -1;
