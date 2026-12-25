import std/base64
import std/fmt

// Codec: RFC 4648 base64 encoding length + hex nibble formatter check.
fn solve(n64:int, nib:int) -> int =
  let pos = std_base64_sextet_std(65) == 0 && std_fmt_hex_nibble(nib) == 97 in
  let neg = std_base64_dec_max_len(0) == 0 && std_fmt_hex_nibble(16) == -1 in
  (pos && neg) ? (std_base64_enc_len(n64, 1) + std_fmt_hex_nibble(nib)) : -1;
