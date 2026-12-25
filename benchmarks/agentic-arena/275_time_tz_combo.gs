import std/time
import std/timezone

// Cross-module: Gregorian leap-year date validation + timezone metadata status guard.
fn solve(year:int, month:int) -> int =
  let pos = std_time_is_valid_date(year, month, 29) == 1 && std_time_is_valid_hms(23, 59, 59) == 1 && std_tz_status_err() == 4 in
  let neg = std_time_is_valid_hms(24, 0, 0) == 0 && std_tz_meta_words() > 0 in
  (pos && neg) ? std_time_days_in_month(year, month) : -1;
