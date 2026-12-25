import std/base64
import std/ip

// Codec/Network: RFC 4648 base64 encoding length + IPv4 CIDR prefix check.
fn solve(n64:int, prefix:int) -> int =
  let pos = std_base64_sextet_std(65) == 0 && std_ip_cidr_prefix_ok(prefix) == 1 && std_ip_valid_v4(127, 0, 0, 1) == 1 in
  let neg = std_base64_dec_max_len(0) == 0 && std_ip_cidr_prefix_ok(33) == 0 in
  (pos && neg) ? (std_base64_enc_len(n64, 1) + prefix + 1) : -1;
