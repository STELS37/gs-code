import std/time
import std/csv

// Time/Parser: Gregorian leap-year Feb days + RFC 4180 CSV quote/EOL.
fn solve(year:int, q:int) -> int =
  let pos = std_time_is_valid_date(year, 2, 29) == 1 && std_time_is_valid_hms(23, 59, 59) == 1 && std_csv_is_quote(q) == 1 && std_csv_is_eol(10) == 1 in
  let neg = std_time_is_valid_hms(24, 0, 0) == 0 && std_csv_err_overflow() == 3 in
  (pos && neg) ? (std_time_days_in_month(year, 2) + q + 10) : -1;
