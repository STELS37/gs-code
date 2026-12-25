import std/frame-abi
import std/ini

// Pillar 5 ABI v2: Frame ABI v1 header + INI comment/ctrl rejection.
fn solve(hdr_words:int, cmt:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_ini_is_comment(cmt) == 1 && std_ini_err_ok() == 0 in
  let neg = fabi_err_bad_version() == 2 && std_ini_is_ctrl(1) == 1 in
  (pos && neg) ? (hdr_words * 10 + 1 + cmt) : -1;
