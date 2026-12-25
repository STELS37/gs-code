import std/bindgen_emit_http
import std/time

// Pillar 5 ABI v2 (797_bemit_http_time_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let pos = bemit_http_magic() == 1213486160 && std_time_is_valid_date(a, b, 29) == 1 && std_time_days_in_month(a, b) == 29 in
  let neg = std_time_is_valid_date(2023, 2, 29) == 0 in
  (pos && neg) ? (a + b + std_time_days_in_month(a, b) + 4) : -1;
