import std/base64
import std/url

// Codec/Network: RFC 4648 base64 encoding length + URL max port/CRLF guard.
fn solve(n64:int, max_p:int) -> int =
  let pos = std_base64_sextet_std(65) == 0 && std_url_max_port() == max_p in
  let neg = std_base64_dec_max_len(0) == 0 && std_url_is_ctrl_or_crlf(13) == 1 in
  (pos && neg) ? (std_base64_enc_len(n64, 1) + max_p) : -1;
