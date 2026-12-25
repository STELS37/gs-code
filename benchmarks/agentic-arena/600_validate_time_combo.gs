import std/validate
import std/time

// Validation/Time (600-task milestone!): u64 head validator + leap-year Feb.
fn solve(len:int, year:int) -> int =
  let pos = std_val_is_dec_digit(53) == 1 && std_val_is_u64_len_ok(len) == 1 && std_time_is_valid_date(year, 2, 29) == 1 && std_time_is_valid_hms(23, 59, 59) == 1 in
  let neg = std_val_is_u64_len_ok(21) == 0 && std_time_is_valid_hms(24, 0, 0) == 0 in
  (pos && neg) ? (len + 53 + std_time_days_in_month(year, 2)) : -1;
