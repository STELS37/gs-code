import std/base32
import std/base64

// Cross-module: RFC 4648 base32 + base64 length encoding & invalid padding guard.
fn solve(n32:int, n64:int) -> int =
  let pos = std_base32_val(65) == 0 && std_base32_pad_count_valid(3) == 1 && std_base64_sextet_std(65) == 0 in
  let neg = std_base32_pad_count_valid(2) == 0 && std_base64_dec_max_len(0) == 0 in
  (pos && neg) ? (std_base32_enc_len(n32) + std_base64_enc_len(n64, 1)) : -1;
