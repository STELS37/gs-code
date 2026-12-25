import std/base32
import std/ini

// Codec/Parser: RFC 4648 base32 encoding length + INI comment/ctrl rejection.
fn solve(n32:int, cmt:int) -> int =
  let pos = std_base32_pad_count_valid(3) == 1 && std_ini_is_comment(cmt) == 1 && std_ini_err_ok() == 0 in
  let neg = std_base32_pad_count_valid(2) == 0 && std_ini_is_ctrl(1) == 1 in
  (pos && neg) ? (std_base32_enc_len(n32) + cmt) : -1;
