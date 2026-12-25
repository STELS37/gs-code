import std/datetime
import std/dns

// Arena v2 expansion (864_datetime_dns_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let dk = std_dt_is_leap_year(a) == 1 && std_dt_is_leap_year(1900) == 0 && std_dt_is_leap_year(2000) == 1 in
  let nk = std_dns_scratch_words(b) == 176 in
  (dk && nk) ? (std_dt_seconds_per_hour() + std_dt_seconds_per_min() + std_dns_scratch_words(b) + std_dns_status_capacity()) : -1;
