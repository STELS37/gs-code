import std/hex
import std/base64

// Codec: hex even-length encoding guard + RFC 4648 base64 length guard.
fn solve(hbytes:int, n64:int) -> int =
  let pos = std_hex_is_even(hbytes) == 1 && std_hex_dec_len(hbytes) == 8 && std_base64_sextet_std(65) == 0 in
  let neg = std_hex_dec_len(3) == -1 && std_base64_dec_max_len(0) == 0 in
  (pos && neg) ? (std_hex_enc_len(hbytes) + std_base64_enc_len(n64, 1)) : -1;
