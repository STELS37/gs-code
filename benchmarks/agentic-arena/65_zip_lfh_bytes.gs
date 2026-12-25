import std/math

// PKZIP Local File Header byte size: fixed(30) + filename_len + extra_len.
fn solve(name_len:int, extra_len:int) -> int =
  30 + std_max(0, name_len) + std_max(0, extra_len);
