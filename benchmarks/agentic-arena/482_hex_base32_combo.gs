import std/hex
import std/base32

// Codec: hex even-length encoding guard + RFC 4648 base32 length guard.
fn solve(hbytes:int, n32:int) -> int =
  let pos = std_hex_is_even(hbytes) == 1 && std_hex_dec_len(hbytes) == 8 && std_base32_pad_count_valid(3) == 1 in
  let neg = std_hex_dec_len(3) == -1 && std_base32_pad_count_valid(2) == 0 in
  (pos && neg) ? (std_hex_enc_len(hbytes) + std_base32_enc_len(n32)) : -1;
