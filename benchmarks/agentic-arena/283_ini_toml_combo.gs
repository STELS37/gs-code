import std/ini
import std/toml_lite

// Cross-module: INI comment/key classifier + TOML bare-key/ctrl rejection guard.
fn solve(cmt:int, key_ch:int) -> int =
  let pos = std_ini_is_comment(cmt) == 1 && std_ini_is_key_char(key_ch) == 1 && std_toml_is_bare_key_char(key_ch) == 1 in
  let neg = std_ini_is_ctrl(1) == 1 && std_toml_is_ctrl(1) == 1 in
  (pos && neg) ? (cmt + key_ch) : -1;
