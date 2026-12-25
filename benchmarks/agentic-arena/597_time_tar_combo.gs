import std/time
import std/tar

// Time/Archive: Gregorian leap-year Feb days + USTAR tar safe typeflag.
fn solve(year:int, tflag:int) -> int =
  let pos = std_time_is_valid_date(year, 2, 29) == 1 && std_time_is_valid_hms(23, 59, 59) == 1 && std_tar_is_safe_typeflag(tflag) == 1 && std_tar_block_size() == 512 in
  let neg = std_time_is_valid_hms(24, 0, 0) == 0 && std_tar_is_safe_typeflag(50) == 0 in
  (pos && neg) ? (std_time_days_in_month(year, 2) + tflag + 512) : -1;
