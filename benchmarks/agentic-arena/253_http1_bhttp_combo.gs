import std/http1
import std/bindgen_http_json

// Cross-module: HTTP/1.1 limits + HTTP/JSON binding method/content-len guard.
fn solve(max_rl:int, req_len:int) -> int =
  let pos = std_http1_max_request_line() == max_rl && bhttp_method_ok(1) == 1 && bhttp_content_len_ok(1024) == 1 in
  let neg = bhttp_method_ok(9) == 0 && bhttp_content_len_ok(999999) == 0 in
  let wb = bhttp_json_budget_bytes(req_len, 8) in
  (pos && neg && wb > 0) ? (max_rl + bhttp_status_code(0)) : -1;
