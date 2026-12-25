import std/uuid
import std/ini

// ID/Parser: RFC 4122/9562 UUID version/variant + INI comment/ctrl rejection.
fn solve(ver:int, cmt:int) -> int =
  let pos = std_uuid_version_valid(ver) == 1 && std_ini_is_comment(cmt) == 1 && std_ini_err_ok() == 0 in
  let neg = std_uuid_version_valid(9) == 0 && std_ini_is_ctrl(1) == 1 in
  (pos && neg) ? (std_uuid_str_len() + ver + cmt) : -1;
