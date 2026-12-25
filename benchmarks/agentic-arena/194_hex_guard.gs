import std/hex

// Hex even-length encoding + nibble decode boundary witness.
fn solve(n:int, ch:int) -> int =
  let pos = std_hex_is_even(n) == 1 && std_hex_nibble_val(ch) == 0 && std_hex_dec_len(n) == 8 in
  let neg = std_hex_dec_len(3) == -1 && std_hex_nibble_val(122) == -1 in
  (pos && neg) ? std_hex_enc_len(n) : -1;
