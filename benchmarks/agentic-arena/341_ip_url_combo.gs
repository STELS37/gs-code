import std/ip
import std/url

// Parsing: IPv4 CIDR prefix/octet check + URL max port & CRLF rejection.
fn solve(prefix:int, max_p:int) -> int =
  let pos = std_ip_cidr_prefix_ok(prefix) == 1 && std_ip_valid_v4(127, 0, 0, 1) == 1 && std_url_max_port() == max_p in
  let neg = std_ip_cidr_prefix_ok(33) == 0 && std_url_is_ctrl_or_crlf(13) == 1 && std_url_is_ctrl_or_crlf(10) == 1 in
  (pos && neg) ? (prefix + 1 + max_p) : -1;
