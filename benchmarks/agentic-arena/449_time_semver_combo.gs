import std/time
import std/semver

// Time/Version: Gregorian leap-year Feb days + SemVer 2.0.0 comparison symmetry.
fn solve(year:int, maj1:int) -> int =
  let pos = std_time_is_valid_date(year, 2, 29) == 1 && std_semver_cmp_core(maj1, 0, 0, 1, 9, 9) == 1 in
  let neg = std_time_is_valid_hms(24, 0, 0) == 0 && std_semver_cmp_core(1, 0, 0, maj1, 0, 0) == -1 in
  (pos && neg) ? (std_time_days_in_month(year, 2) + maj1 * 10 + 1) : -1;
