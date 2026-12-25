import std/http2_frame
import std/http-response

// Network: HTTP/2 9-byte frame header + HTTP status 2xx/404 guard.
fn solve(h2_len:int, ok_st:int) -> int =
  let pos = h2f_validate_header(h2_len, 0, 0, 1, 16384) == 0 && std_http_resp_is_success(ok_st) == 1 in
  let neg = h2f_validate_header(20000, 0, 0, 1, 16384) == -1 && std_http_resp_is_success(404) == 0 in
  (pos && neg) ? (h2_len + h2f_header_len() + ok_st) : -1;
