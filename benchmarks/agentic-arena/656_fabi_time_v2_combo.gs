import std/frame-abi
import std/time

// Pillar 5 ABI v2: Frame ABI v1 header + Gregorian leap-year Feb days.
fn solve(hdr_words:int, year:int) -> int =
  let pos = fabi_hdr_words() == hdr_words && fabi_version() == 1 && std_time_is_valid_date(year, 2, 29) == 1 && std_time_is_valid_hms(23, 59, 59) == 1 in
  let neg = fabi_err_bad_magic() == 1 && std_time_is_valid_hms(24, 0, 0) == 0 in
  (pos && neg) ? (hdr_words * 10 + 1 + std_time_days_in_month(year, 2)) : -1;
