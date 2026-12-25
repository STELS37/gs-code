import std/net-address

fn solve(a:int, b:int) -> int =
  let ok = std_net_is_ipv4_octet(a) == 1 && std_net_is_port(b) == 1 ? 1 : 0 in
  ok == 1 ? a * 65536 + b : 0;
