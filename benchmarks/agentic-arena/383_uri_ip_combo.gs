import std/uri
import std/ip

// Network: URI byte safety bound + IPv4 CIDR prefix/octet check.
fn solve(max_uri:int, prefix:int) -> int =
  let pos = std_uri_max_len() == max_uri && std_uri_byte_safe(65) == 1 && std_ip_cidr_prefix_ok(prefix) == 1 && std_ip_valid_v4(127, 0, 0, 1) == 1 in
  let neg = std_uri_byte_safe(92) == 0 && std_ip_cidr_prefix_ok(33) == 0 in
  (pos && neg) ? (max_uri + prefix + 1) : -1;
