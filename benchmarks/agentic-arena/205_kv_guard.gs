import std/kv

// KV key-head/key-char FSM + control char reject witness.
fn solve(head:int, digit:int) -> int =
  let pos = std_kv_is_key_head(head) == 1 && std_kv_is_key_char(digit) == 1 && std_kv_err_ok() == 0 in
  let neg = std_kv_is_key_head(digit) == 0 && std_kv_is_ctrl(1) == 1 in
  (pos && neg) ? (head + digit) : -1;
