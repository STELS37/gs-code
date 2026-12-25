import std/uri
import std/url

// Cross-module: URI byte safety + URL max port/length and CRLF injection guard.
fn solve(max_uri:int, max_port:int) -> int =
  let pos = std_uri_max_len() == max_uri && std_uri_byte_safe(65) == 1 && std_url_max_port() == max_port in
  let neg = std_uri_byte_safe(92) == 0 && std_url_is_ctrl_or_crlf(13) == 1 && std_url_is_ctrl_or_crlf(10) == 1 in
  (pos && neg) ? (max_uri + max_port) : -1;
