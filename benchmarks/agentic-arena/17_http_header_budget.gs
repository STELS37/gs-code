import std/http

fn solve(a:int, b:int) -> int =
  let cap = std_http_descriptor_capacity(a) in
  let lo = std_http_lower(b) in
  let vc = std_http_value_char(b) in
  vc == 1 ? cap * 100 + lo : 0;
