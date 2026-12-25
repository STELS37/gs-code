import std/url
import std/http-response

// Network: URL max port & CRLF rejection + HTTP status 2xx/404 guard.
fn solve(max_p:int, ok_st:int) -> int =
  let pos = std_url_max_port() == max_p && std_http_resp_is_success(ok_st) == 1 in
  let neg = std_url_is_ctrl_or_crlf(13) == 1 && std_http_resp_is_success(404) == 0 in
  (pos && neg) ? (max_p + ok_st) : -1;
