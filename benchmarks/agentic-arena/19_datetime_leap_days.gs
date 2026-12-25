import std/datetime

fn solve(a:int, b:int) -> int =
  let days = 365 + std_dt_is_leap_year(a) + std_max(0, b) in
  days * std_dt_seconds_per_day();
