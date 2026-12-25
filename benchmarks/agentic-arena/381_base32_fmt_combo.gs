import std/base32
import std/fmt

// Codec: RFC 4648 base32 encoding length + hex nibble formatter check.
fn solve(n32:int, nib:int) -> int =
  let pos = std_base32_pad_count_valid(3) == 1 && std_fmt_hex_nibble(nib) == 97 in
  let neg = std_base32_pad_count_valid(2) == 0 && std_fmt_hex_nibble(16) == -1 in
  (pos && neg) ? (std_base32_enc_len(n32) + std_fmt_hex_nibble(nib)) : -1;
