import std/time

// Gregorian leap-year Feb days + valid date/HMS boundary witness.
fn solve(year:int, month:int) -> int =
  let pos = std_time_is_valid_date(year, month, 29) == 1 && std_time_is_valid_hms(23, 59, 59) == 1 in
  let neg = std_time_is_valid_hms(24, 0, 0) == 0 in
  (pos && neg) ? std_time_days_in_month(year, month) : -1;
