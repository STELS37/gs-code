import std/hex
import std/url

// Codec/Network: hex even-length encoding guard + URL max port/CRLF guard.
fn solve(hbytes:int, max_p:int) -> int =
  let pos = std_hex_is_even(hbytes) == 1 && std_hex_dec_len(hbytes) == 8 && std_url_max_port() == max_p in
  let neg = std_hex_dec_len(3) == -1 && std_url_is_ctrl_or_crlf(13) == 1 in
  (pos && neg) ? (std_hex_enc_len(hbytes) + max_p) : -1;
