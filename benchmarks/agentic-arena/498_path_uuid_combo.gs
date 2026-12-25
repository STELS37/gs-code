import std/path
import std/uuid

// Path/ID: path separator/crossing guard + RFC 4122/9562 UUID guard.
fn solve(sep:int, ver:int) -> int =
  let pos = std_path_is_sep(sep) == 1 && std_path_crossing_sign(0, 10, 5) == 1 && std_uuid_version_valid(ver) == 1 in
  let neg = std_path_is_sep(65) == 0 && std_uuid_version_valid(9) == 0 in
  (pos && neg) ? (sep + 1 + std_uuid_str_len() + ver) : -1;
