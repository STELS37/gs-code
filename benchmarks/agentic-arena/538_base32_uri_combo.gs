import std/base32
import std/uri

// Codec/Network: RFC 4648 base32 encoding length + URI byte safety bound.
fn solve(n32:int, max_uri:int) -> int =
  let pos = std_base32_pad_count_valid(3) == 1 && std_uri_max_len() == max_uri && std_uri_byte_safe(65) == 1 in
  let neg = std_base32_pad_count_valid(2) == 0 && std_uri_byte_safe(92) == 0 in
  (pos && neg) ? (std_base32_enc_len(n32) + max_uri) : -1;
