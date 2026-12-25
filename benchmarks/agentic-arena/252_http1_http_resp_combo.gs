import std/http1
import std/http-response

// Cross-module: HTTP/1.1 request limits + status code 2xx/4xx classification guard.
fn solve(max_rl:int, ok_st:int) -> int =
  let pos = std_http1_version_minor() == 1 && std_http1_max_request_line() == max_rl && std_http_resp_is_success(ok_st) == 1 in
  let neg = std_http_resp_not_found() == 404 && std_http_resp_is_success(404) == 0 in
  (pos && neg) ? (max_rl + std_http1_max_headers() + ok_st) : -1;
