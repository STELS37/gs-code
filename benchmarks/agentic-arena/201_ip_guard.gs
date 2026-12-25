import std/ip

// IPv4 CIDR prefix + octet validation positive/negative witness.
fn solve(prefix:int, last_oct:int) -> int =
  let pos = std_ip_cidr_prefix_ok(prefix) == 1 && std_ip_valid_v4(127, 0, 0, last_oct) == 1 in
  let neg = std_ip_cidr_prefix_ok(33) == 0 && std_ip_valid_v4(300, 0, 0, last_oct) == 0 in
  (pos && neg) ? (prefix + last_oct) : -1;
