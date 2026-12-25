import std/uri
import std/http1

// Cross-module: URI byte safety bound + HTTP/1.1 request-line/header limits.
fn solve(max_uri:int, max_rl:int) -> int =
  let pos = std_uri_max_len() == max_uri && std_uri_byte_safe(65) == 1 && std_http1_max_request_line() == max_rl in
  let neg = std_uri_byte_safe(92) == 0 && std_uri_byte_safe(10) == 0 in
  (pos && neg) ? (max_uri + max_rl + std_http1_max_headers()) : -1;
