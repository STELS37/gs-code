import std/json-query

fn solve(a:int, b:int) -> int =
  let valid = (a >= 0 && a <= std_jquery_max_depth()) ? std_jquery_status_found() : std_jquery_status_missing() in
  valid * 100 + std_min(std_max(0, b), std_jquery_max_depth());
