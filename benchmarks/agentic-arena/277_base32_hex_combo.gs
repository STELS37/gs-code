import std/base32
import std/hex

// Cross-module: RFC 4648 base32 padding guard + hex even-length encoding budget.
fn solve(n32:int, hbytes:int) -> int =
  let pos = std_base32_val(65) == 0 && std_base32_pad_count_valid(3) == 1 && std_hex_is_even(hbytes) == 1 in
  let neg = std_base32_pad_count_valid(2) == 0 && std_hex_dec_len(3) == -1 in
  (pos && neg) ? (std_base32_enc_len(n32) + std_hex_enc_len(hbytes)) : -1;
