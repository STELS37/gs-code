import std/base64
import std/uri

// Codec/Network: RFC 4648 base64 encoding length + URI byte safety bound.
fn solve(n64:int, max_uri:int) -> int =
  let pos = std_base64_sextet_std(65) == 0 && std_uri_max_len() == max_uri && std_uri_byte_safe(65) == 1 in
  let neg = std_base64_dec_max_len(0) == 0 && std_uri_byte_safe(92) == 0 in
  (pos && neg) ? (std_base64_enc_len(n64, 1) + max_uri) : -1;
