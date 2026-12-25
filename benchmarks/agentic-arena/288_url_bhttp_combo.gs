import std/url
import std/bindgen_http_json

// Cross-module: URL CRLF rejection + HTTP/JSON binding method/content-len guard.
fn solve(max_p:int, req_len:int) -> int =
  let pos = std_url_max_port() == max_p && bhttp_method_ok(1) == 1 && bhttp_content_len_ok(1024) == 1 in
  let neg = std_url_is_ctrl_or_crlf(13) == 1 && bhttp_method_ok(9) == 0 && bhttp_content_len_ok(999999) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg && wb > 0) ? (max_p + bhttp_status_code(0)) : -1;
