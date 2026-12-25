import std/service_descriptor
import std/time

// Pillar 5 Zero-MD: GSD4 service descriptor + Gregorian leap-year Feb days.
fn solve(max_bytes:int, year:int) -> int =
  let pos = sdesc_validate(1, 4, 7, 32, 32, max_bytes, 255) == 0 && std_time_is_valid_date(year, 2, 29) == 1 && std_time_is_valid_hms(23, 59, 59) == 1 in
  let neg = std_time_is_valid_hms(24, 0, 0) == 0 in
  (pos && neg) ? (max_bytes + std_time_days_in_month(year, 2)) : -1;
