import std/bloom
import std/datetime

// Arena v2 expansion (868_bloom_dt_leap_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = std_bloom_byte_size(a) == 64 && std_dt_is_leap_year(b) == 1 && std_dt_is_leap_year(2026) == 0 in
  ok ? (std_bloom_byte_size(a) + b + std_dt_seconds_per_day()) : -1;
