import std/csv
import std/kv

// Cross-module: RFC 4180 CSV quote/EOL + KV key-head/ctrl FSM guard.
fn solve(q:int, head:int) -> int =
  let pos = std_csv_is_quote(q) == 1 && std_csv_is_eol(10) == 1 && std_kv_is_key_head(head) == 1 in
  let neg = std_csv_err_overflow() == 3 && std_kv_is_key_head(48) == 0 && std_kv_is_ctrl(1) == 1 in
  (pos && neg) ? (q + head + 10) : -1;
