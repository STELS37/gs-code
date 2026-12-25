import std/unicode

// Unicode scalar/ASCII/BMP bounds + out-of-range reject witness.
fn solve(ch:int, max_cp:int) -> int =
  let pos = std_unicode_is_ascii(ch) == 1 && std_unicode_is_bmp(ch) == 1 && std_unicode_max_scalar() == max_cp in
  let neg = std_unicode_is_ascii(200) == 0 in
  (pos && neg) ? (ch + max_cp) : -1;
