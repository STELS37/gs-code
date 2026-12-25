import std/ip
import std/http1

// Parsing: IPv4 CIDR prefix/octet check + HTTP/1.1 request-line/header limits.
fn solve(prefix:int, max_rl:int) -> int =
  let pos = std_ip_cidr_prefix_ok(prefix) == 1 && std_ip_valid_v4(127, 0, 0, 1) == 1 && std_http1_max_request_line() == max_rl in
  let neg = std_ip_cidr_prefix_ok(33) == 0 && std_ip_valid_v4(300, 0, 0, 1) == 0 in
  (pos && neg) ? (prefix + 1 + max_rl + std_http1_max_headers()) : -1;
