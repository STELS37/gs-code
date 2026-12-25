import std/hex
import std/base64

// Cross-module: Hex even-length + Base64 URL/std encoding budget invariant.
fn solve(hbytes:int, bbytes:int) -> int =
  let pos = std_hex_is_even(hbytes) == 1 && std_hex_dec_len(hbytes) == 8 && std_base64_sextet_url(65) == 0 in
  let neg = std_hex_dec_len(3) == -1 && std_hex_nibble_val(122) == -1 in
  (pos && neg) ? (std_hex_enc_len(hbytes) + std_base64_enc_len(bbytes, 1)) : -1;
