import std/service_descriptor
import std/path

// Pillar 5 Zero-MD: GSD4 service descriptor + path separator/crossing guard.
fn solve(max_bytes:int, sep:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_path_is_sep(sep) == 1 && std_path_crossing_sign(0, 10, 5) == 1 in
  let neg = std_path_is_sep(65) == 0 in
  (pos && neg) ? (max_bytes + sep + 1) : -1;
