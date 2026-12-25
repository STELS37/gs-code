import std/service_descriptor
import std/ini

// Pillar 5 Zero-MD: GSD4 service descriptor + INI comment/ctrl rejection.
fn solve(max_bytes:int, cmt:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_ini_is_comment(cmt) == 1 && std_ini_err_ok() == 0 in
  let neg = std_ini_is_ctrl(1) == 1 in
  (pos && neg) ? (max_bytes + cmt) : -1;
