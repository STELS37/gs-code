import std/idl_emitter
import std/time

// Pillar 5 Zero-MD: IDL target mask allowlist + Gregorian leap-year Feb days.
fn solve(full_mask:int, year:int) -> int =
  let pos = idl_target_mask_all() == full_mask && idl_target_mask_ok(1) == 1 && std_time_is_valid_date(year, 2, 29) == 1 && std_time_is_valid_hms(23, 59, 59) == 1 in
  let neg = idl_target_mask_ok(0) == 0 && std_time_is_valid_hms(24, 0, 0) == 0 in
  (pos && neg) ? (full_mask + std_time_days_in_month(year, 2)) : -1;
