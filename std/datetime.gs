// Canonical GS Standard Library: std/datetime (ABI v1)
// Scalar contract facade matching src/stdlib/datetime.gs (no duplicated engine).
import std/math

fn std_dt_seconds_per_day() -> int = 86400;
fn std_dt_seconds_per_hour() -> int = 3600;
fn std_dt_seconds_per_min() -> int = 60;

fn std_dt_is_leap_year(year:int) -> int =
  ((year % 4 == 0 && year % 100 != 0) || (year % 400 == 0)) ? 1 : 0;
