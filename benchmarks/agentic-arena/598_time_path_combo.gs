import std/time
import std/path

// Time/Path: Gregorian leap-year Feb days + path separator/crossing guard.
fn solve(year:int, sep:int) -> int =
  let pos = std_time_is_valid_date(year, 2, 29) == 1 && std_time_is_valid_hms(23, 59, 59) == 1 && std_path_is_sep(sep) == 1 && std_path_crossing_sign(0, 10, 5) == 1 in
  let neg = std_time_is_valid_hms(24, 0, 0) == 0 && std_path_is_sep(65) == 0 in
  (pos && neg) ? (std_time_days_in_month(year, 2) + sep + 1) : -1;
