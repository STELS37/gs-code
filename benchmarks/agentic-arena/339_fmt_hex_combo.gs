import std/fmt
import std/hex

// Codec: hex nibble formatter + even-length hex encoding/decoding guard.
fn solve(n:int, hbytes:int) -> int =
  let pos = std_fmt_hex_nibble(n) == 97 && std_fmt_hex_nibble_upper(n) == 65 && std_hex_is_even(hbytes) == 1 && std_hex_dec_len(hbytes) == 8 in
  let neg = std_fmt_hex_nibble(16) == -1 && std_hex_dec_len(3) == -1 in
  (pos && neg) ? (std_fmt_hex_nibble(n) + std_hex_enc_len(hbytes)) : -1;
