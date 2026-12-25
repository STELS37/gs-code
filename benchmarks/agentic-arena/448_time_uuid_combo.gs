import std/time
import std/uuid

// Time/ID: Gregorian leap-year Feb days + RFC 4122/9562 UUID version/variant.
fn solve(year:int, ver:int) -> int =
  let pos = std_time_is_valid_date(year, 2, 29) == 1 && std_time_is_valid_hms(23, 59, 59) == 1 && std_uuid_version_valid(ver) == 1 in
  let neg = std_time_is_valid_hms(24, 0, 0) == 0 && std_uuid_version_valid(9) == 0 in
  (pos && neg) ? (std_time_days_in_month(year, 2) + std_uuid_str_len() + ver) : -1;
