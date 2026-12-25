import std/bencode
import std/toml_lite

// Cross-module: Bencode nesting depth guard + TOML bare-key/ctrl rejection witness.
fn solve(depth:int, key_ch:int) -> int =
  let pos = std_bencode_depth_ok(depth) == 1 && std_bencode_is_int_tag(105) == 1 && std_toml_is_bare_key_char(key_ch) == 1 in
  let neg = std_bencode_depth_ok(depth + 1) == 0 && std_toml_is_ctrl(1) == 1 in
  (pos && neg) ? (depth + 1 + key_ch) : -1;
