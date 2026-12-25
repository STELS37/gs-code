import std/frame-abi
import std/path

// Pillar 5 ABI v2: Frame ABI v1 header + path separator/crossing guard.
fn solve(hdr_words:int, sep:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_path_is_sep(sep) == 1 && std_path_crossing_sign(0, 10, 5) == 1 in
  let neg = fabi_err_bad_version() == 2 && std_path_is_sep(65) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + sep + 1) : -1;
