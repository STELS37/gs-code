import std/base32
import std/ip

// Codec/Network: RFC 4648 base32 encoding length + IPv4 CIDR prefix check.
fn solve(n32:int, prefix:int) -> int =
  let pos = std_base32_pad_count_valid(3) == 1 && std_ip_cidr_prefix_ok(prefix) == 1 && std_ip_valid_v4(127, 0, 0, 1) == 1 in
  let neg = std_base32_pad_count_valid(2) == 0 && std_ip_cidr_prefix_ok(33) == 0 in
  (pos && neg) ? (std_base32_enc_len(n32) + prefix + 1) : -1;
