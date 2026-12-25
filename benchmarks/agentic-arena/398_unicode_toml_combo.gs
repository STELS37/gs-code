import std/unicode
import std/toml_lite

// Parser: Unicode ASCII/BMP scalar bound + TOML bare-key/ctrl rejection.
fn solve(ch:int, key_ch:int) -> int =
  let pos = std_unicode_is_ascii(ch) == 1 && std_unicode_is_bmp(ch) == 1 && std_toml_is_bare_key_char(key_ch) == 1 in
  let neg = std_unicode_is_ascii(200) == 0 && std_toml_is_ctrl(1) == 1 in
  (pos && neg) ? (ch + key_ch) : -1;
