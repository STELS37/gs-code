import std/url
import std/ip

// Network: URL max port & CRLF rejection + IPv4 CIDR prefix/octet check.
fn solve(max_p:int, prefix:int) -> int =
  let pos = std_url_max_port() == max_p && std_ip_cidr_prefix_ok(prefix) == 1 && std_ip_valid_v4(127, 0, 0, 1) == 1 in
  let neg = std_url_is_ctrl_or_crlf(13) == 1 && std_ip_cidr_prefix_ok(33) == 0 in
  (pos && neg) ? (max_p + prefix + 1) : -1;
