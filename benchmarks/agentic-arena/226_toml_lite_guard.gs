import std/toml_lite

// TOML bare-key classifier + control char reject witness.
fn solve(ch:int, ctrl:int) -> int =
  let pos = std_toml_is_bare_key_char(ch) == 1 && std_toml_is_ctrl(ch) == 0 && std_toml_err_ok() == 0 in
  let neg = std_toml_is_ctrl(ctrl) == 1 in
  (pos && neg) ? (ch + ctrl) : -1;
