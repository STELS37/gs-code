import std/base32
import std/url

// Codec/Network: RFC 4648 base32 encoding length + URL max port/CRLF guard.
fn solve(n32:int, max_p:int) -> int =
  let pos = std_base32_pad_count_valid(3) == 1 && std_url_max_port() == max_p in
  let neg = std_base32_pad_count_valid(2) == 0 && std_url_is_ctrl_or_crlf(13) == 1 in
  (pos && neg) ? (std_base32_enc_len(n32) + max_p) : -1;
