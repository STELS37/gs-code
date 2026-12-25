import std/time
import std/kv

// Time/Parser: Gregorian leap-year Feb days + KV key-head/ctrl rejection.
fn solve(year:int, head:int) -> int =
  let pos = std_time_is_valid_date(year, 2, 29) == 1 && std_time_is_valid_hms(23, 59, 59) == 1 && std_kv_is_key_head(head) == 1 && std_kv_err_ok() == 0 in
  let neg = std_time_is_valid_hms(24, 0, 0) == 0 && std_kv_is_ctrl(1) == 1 in
  (pos && neg) ? (std_time_days_in_month(year, 2) + head) : -1;
