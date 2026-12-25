import std/url
import std/http1

// Cross-module: URL port/CRLF rejection + HTTP/1.1 request-line/header limits.
fn solve(max_p:int, max_rl:int) -> int =
  let pos = std_url_max_port() == max_p && std_http1_version_minor() == 1 && std_http1_max_request_line() == max_rl in
  let neg = std_url_is_ctrl_or_crlf(13) == 1 && std_url_is_ctrl_or_crlf(10) == 1 in
  (pos && neg) ? (max_p + max_rl + std_http1_max_headers()) : -1;
