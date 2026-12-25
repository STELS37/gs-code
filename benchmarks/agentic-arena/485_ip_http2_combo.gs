import std/ip
import std/http2_frame

// Network: IPv4 CIDR prefix/octet check + HTTP/2 9-byte frame header guard.
fn solve(prefix:int, h2_len:int) -> int =
  let pos = std_ip_cidr_prefix_ok(prefix) == 1 && std_ip_valid_v4(127, 0, 0, 1) == 1 && h2f_validate_header(h2_len, 0, 0, 1, 16384) == 0 in
  let neg = std_ip_cidr_prefix_ok(33) == 0 && h2f_validate_header(20000, 0, 0, 1, 16384) == -1 in
  (pos && neg) ? (prefix + 1 + h2_len + h2f_header_len()) : -1;
