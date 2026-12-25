import std/csv
import std/toml_lite

// Cross-module: RFC 4180 CSV quote/EOL + TOML bare-key/ctrl rejection guard.
fn solve(q:int, key_ch:int) -> int =
  let pos = std_csv_is_quote(q) == 1 && std_csv_is_eol(10) == 1 && std_toml_is_bare_key_char(key_ch) == 1 in
  let neg = std_csv_err_overflow() == 3 && std_toml_is_ctrl(1) == 1 in
  (pos && neg) ? (q + key_ch + 10) : -1;
