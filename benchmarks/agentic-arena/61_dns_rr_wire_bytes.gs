import std/math

// RFC 1035 DNS resource record wire bytes: name_len + fixed(10: type+class+ttl+rdlen) + rdlen.
fn solve(name_len:int, rdlen:int) -> int =
  std_max(0, name_len) + 10 + std_max(0, rdlen);
