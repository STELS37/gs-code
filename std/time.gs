// Canonical GS Standard Library: std/time (ABI v1)
// RFC 3339 civil/epoch integer math contracts (leap-year aware, zero libc).
import std/datetime

fn std_time_days_in_month(year:int, month:int) -> int =
  month == 2 ? (std_dt_is_leap_year(year) == 1 ? 29 : 28) :
  ((month == 4 || month == 6 || month == 9 || month == 11) ? 30 :
  ((month >= 1 && month <= 12) ? 31 : 0));

fn std_time_is_valid_date(year:int, month:int, day:int) -> int =
  (year >= 1 && year <= 9999 && month >= 1 && month <= 12 &&
   day >= 1 && day <= std_time_days_in_month(year, month)) ? 1 : 0;

fn std_time_is_valid_hms(hour:int, min:int, sec:int) -> int =
  (hour >= 0 && hour <= 23 && min >= 0 && min <= 59 && sec >= 0 && sec <= 59) ? 1 : 0;

fn std_time_is_valid_offset(sign:int, oh:int, om:int) -> int =
  ((sign == 1 || sign == -1) && oh >= 0 && oh <= 23 && om >= 0 && om <= 59) ? 1 : 0;
