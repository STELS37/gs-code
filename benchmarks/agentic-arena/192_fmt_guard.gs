import std/fmt

// Hex nibble formatter + pad width boundary check.
fn solve(n:int, pad:int) -> int =
  let pos = std_fmt_hex_nibble(n) == 97 && std_fmt_hex_nibble_upper(n) == 65 in
  let neg = std_fmt_hex_nibble(16) == -1 && std_fmt_pad_width(pad, 10) == 6 in
  (pos && neg) ? std_fmt_hex_nibble(n) : -1;
