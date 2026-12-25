import std/ip
import std/http-response

// Network: IPv4 CIDR prefix/octet check + HTTP status 2xx/404 guard.
fn solve(prefix:int, ok_st:int) -> int =
  let pos = std_ip_cidr_prefix_ok(prefix) == 1 && std_ip_valid_v4(127, 0, 0, 1) == 1 && std_http_resp_is_success(ok_st) == 1 in
  let neg = std_ip_cidr_prefix_ok(33) == 0 && std_http_resp_is_success(404) == 0 in
  (pos && neg) ? (prefix + 1 + ok_st) : -1;
