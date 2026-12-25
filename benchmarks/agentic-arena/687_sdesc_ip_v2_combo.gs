import std/service_descriptor
import std/ip

// Pillar 5 Zero-MD: GSD4 service descriptor + IPv4 CIDR prefix/octet check.
fn solve(max_bytes:int, prefix:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_ip_cidr_prefix_ok(prefix) == 1 && std_ip_valid_v4(127, 0, 0, 1) == 1 in
  let neg = std_ip_cidr_prefix_ok(33) == 0 in
  (pos && neg) ? (max_bytes + prefix + 1) : -1;
