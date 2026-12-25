import std/http-server

fn solve(a:int, b:int) -> int =
  let ok = std_http_srv_valid_route_id(a) in
  let cl = std_min(std_max(0, b), std_http_srv_backlog()) in
  ok == 1 ? (a + 1) * 1000 + cl : 0;
