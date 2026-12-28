// Consolidated pure-GS domain module: std/time_core.gs
// Members: std/datetime.gs, std/time.gs, std/timezone.gs

// === begin std/datetime.gs ===
// Canonical GS Standard Library: std/datetime (ABI v1)
// Scalar contract facade matching src/stdlib/datetime.gs (no duplicated engine).
import "std/math.gs"

/// Return the nominal day length in seconds: 86400. No leap-second or clock adjustment.
fn std_dt_seconds_per_day() -> int = 86400;
/// Return the nominal hour length in seconds: 3600.
fn std_dt_seconds_per_hour() -> int = 3600;
/// Return 1 if the integer year is divisible by 4 but not by 100, or divisible by 400; otherwise return 0.
/// This Gregorian leap-year predicate does not validate the civil year range; std_time_is_valid_date checks years 0000..9999.
fn std_dt_is_leap_year(year:int) -> int =
  ((year % 4 == 0 && year % 100 != 0) || (year % 400 == 0)) ? 1 : 0;
// === end std/datetime.gs ===

// === begin std/time.gs ===
// Canonical GS Standard Library: std/time (ABI v1)
// RFC 3339 civil/epoch integer math contracts (leap-year aware, zero libc).

/// Return the number of days (28, 29, 30, or 31) in a one-based Gregorian month; February uses the leap-year predicate.
/// Return 0 for month values outside 1..12. This helper does not validate the year; std_time_is_valid_date checks the full civil date.
fn std_time_days_in_month(year:int, month:int) -> int =
  month == 2 ? (std_dt_is_leap_year(year) == 1 ? 29 : 28) :
  ((month == 4 || month == 6 || month == 9 || month == 11) ? 30 :
  ((month >= 1 && month <= 12) ? 31 : 0));

/// Return 1 for valid proleptic Gregorian dates in years 0000..9999; otherwise 0.
fn std_time_is_valid_date(year:int, month:int, day:int) -> int =
  (year >= 0 && year <= 9999 && month >= 1 && month <= 12 &&
   day >= 1 && day <= std_time_days_in_month(year, month)) ? 1 : 0;

/// Return 1 for hour 0..23 and minute/second 0..59, otherwise 0.
/// Ordinary clock fields only; leap-second label 60 is not accepted by this predicate.
fn std_time_is_valid_hms(hour:int, min:int, sec:int) -> int =
  (hour >= 0 && hour <= 23 && min >= 0 && min <= 59 && sec >= 0 && sec <= 59) ? 1 : 0;

/// Return 1 for sign exactly -1 or +1, absolute hours 0..23 and minutes 0..59, otherwise 0.
/// Both signs are accepted with zero hours and minutes; checks numeric fields only.
fn std_time_is_valid_offset(sign:int, oh:int, om:int) -> int =
  ((sign == 1 || sign == -1) && oh >= 0 && oh <= 23 && om >= 0 && om <= 59) ? 1 : 0;
// === end std/time.gs ===

// === begin std/timezone.gs ===
// Canonical GS Standard Library: std/timezone (ABI v1)
// Scalar contract facade matching src/stdlib/timezone_bundle.gs (no duplicated engine).

/// [time core] std tz width bytes. Params: (tag). Returns: int (negative/non-zero signals contract error).
fn std_tz_width_bytes(tag:int) -> int =
  tag == 4 ? 4 : 8;
// === end std/timezone.gs ===

/// [tz] Restored public zero-arg const getter (Wave 4, from dfaee189).
fn std_tz_meta_words() -> int = 64;

/// Restored Wave 7 (dfaee1897): timezone error status code.
fn std_tz_status_err() -> int = 4;

/// Return the nominal minute length in seconds: 60.
fn std_dt_seconds_per_min() -> int = 60;
/// Restored Wave 8 PQC-safe std helper `std_tz_status_ok`.
fn std_tz_status_ok() -> int = 1;
