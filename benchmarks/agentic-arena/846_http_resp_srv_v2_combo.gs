import std/http-response
import std/http-server

// Arena v2 expansion (846_http_resp_srv_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = std_http_resp_is_success(a) == 1 && std_http_resp_is_success(std_http_resp_bad_request()) == 0 && std_http_resp_is_success(std_http_resp_not_found()) == 0 in
  let rk = std_http_srv_valid_route_id(b) == 1 && std_http_srv_valid_route_id(64) == 0 && std_http_srv_valid_route_id(-1) == 0 in
  (ok && rk) ? (a + b + std_http_resp_ok() + std_http_srv_backlog()) : -1;
