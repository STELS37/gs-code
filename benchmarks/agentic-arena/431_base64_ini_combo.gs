import std/base64
import std/ini

// Codec/Parser: RFC 4648 base64 encoding length + INI comment/ctrl rejection.
fn solve(n64:int, cmt:int) -> int =
  let pos = std_base64_sextet_std(65) == 0 && std_ini_is_comment(cmt) == 1 && std_ini_err_ok() == 0 in
  let neg = std_base64_dec_max_len(0) == 0 && std_ini_is_ctrl(1) == 1 in
  (pos && neg) ? (std_base64_enc_len(n64, 1) + cmt) : -1;
