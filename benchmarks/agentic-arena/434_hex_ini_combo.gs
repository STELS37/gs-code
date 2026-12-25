import std/hex
import std/ini

// Codec/Parser: hex even-length encoding guard + INI comment/ctrl rejection.
fn solve(hbytes:int, cmt:int) -> int =
  let pos = std_hex_is_even(hbytes) == 1 && std_hex_dec_len(hbytes) == 8 && std_ini_is_comment(cmt) == 1 && std_ini_err_ok() == 0 in
  let neg = std_hex_dec_len(3) == -1 && std_ini_is_ctrl(1) == 1 in
  (pos && neg) ? (std_hex_enc_len(hbytes) + cmt) : -1;
