import std/uri
import std/http-response

// Cross-module: URI safety allowlist + HTTP status 2xx/404 classification guard.
fn solve(max_uri:int, ok_st:int) -> int =
  let pos = std_uri_max_len() == max_uri && std_uri_byte_safe(65) == 1 && std_http_resp_is_success(ok_st) == 1 in
  let neg = std_uri_byte_safe(92) == 0 && std_http_resp_is_success(404) == 0 in
  (pos && neg) ? (max_uri + ok_st) : -1;
