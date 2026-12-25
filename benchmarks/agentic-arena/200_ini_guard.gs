import std/ini

// INI comment/key-char classifier + control char reject witness.
fn solve(cmt:int, kch:int) -> int =
  let pos = std_ini_is_comment(cmt) == 1 && std_ini_is_key_char(kch) == 1 && std_ini_err_ok() == 0 in
  let neg = std_ini_is_ctrl(1) == 1 && std_ini_is_ctrl(kch) == 0 in
  (pos && neg) ? (cmt + kch) : -1;
