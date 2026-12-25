import std/crc8
import std/datetime

// Arena v2 milestone (999_crc8_dt_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  crc8_poly() + std_dt_seconds_per_day() + a + b;
