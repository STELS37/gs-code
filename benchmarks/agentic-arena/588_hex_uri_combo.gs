import std/hex
import std/uri

// Codec/Network: hex even-length encoding guard + URI byte safety bound.
fn solve(hbytes:int, max_uri:int) -> int =
  let pos = std_hex_is_even(hbytes) == 1 && std_hex_dec_len(hbytes) == 8 && std_uri_max_len() == max_uri && std_uri_byte_safe(65) == 1 in
  let neg = std_hex_dec_len(3) == -1 && std_uri_byte_safe(92) == 0 in
  (pos && neg) ? (std_hex_enc_len(hbytes) + max_uri) : -1;
