import std/time
import std/ini

// Time/Parser: Gregorian leap-year Feb days + INI comment/ctrl rejection.
fn solve(year:int, cmt:int) -> int =
  let pos = std_time_is_valid_date(year, 2, 29) == 1 && std_time_is_valid_hms(23, 59, 59) == 1 && std_ini_is_comment(cmt) == 1 && std_ini_err_ok() == 0 in
  let neg = std_time_is_valid_hms(24, 0, 0) == 0 && std_ini_is_ctrl(1) == 1 in
  (pos && neg) ? (std_time_days_in_month(year, 2) + cmt) : -1;
