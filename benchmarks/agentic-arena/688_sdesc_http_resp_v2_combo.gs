import std/service_descriptor
import std/http-response

// Pillar 5 Zero-MD: GSD4 service descriptor + HTTP status 2xx/404 guard.
fn solve(max_bytes:int, ok_st:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_http_resp_is_success(ok_st) == 1 in
  let neg = std_http_resp_is_success(404) == 0 in
  (pos && neg) ? (max_bytes + ok_st) : -1;
