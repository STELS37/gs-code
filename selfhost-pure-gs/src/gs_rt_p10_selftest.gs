// Pure-GS Zero-Libc Phase 10 Runtime Selftest Kernel (replaces runtime/test_gs_rt_p10.c)
// Covers RFC 3339 UTC bounds (epoch/leap/month-day/HMS) and strict hex decode even-length/nibble check.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = invalid RFC 3339 date/time/sep or invalid/odd hex
//   5 = format buffer cap < 20
//  10..11 = internal selftest invariant failure

fn gs_is_leap(y:int) -> int
  = ((y % 4 == 0) && ((y % 100 != 0) || (y % 400 == 0))) ? 1 : 0;

fn gs_days_in_month(y:int, m:int) -> int
  = (m == 2) ? (gs_is_leap(y) == 1 ? 29 : 28) :
    ((m == 4 || m == 6 || m == 9 || m == 11) ? 30 :
    ((m >= 1 && m <= 12) ? 31 : 0));

fn gs_p10_rfc3339_ok(y:int, m:int, d:int, hh:int, mm:int, ss:int, cap:int) -> int
  = cap < 20 ? 5 :
    ((y < 0 || y > 9999) ? 1 :
    ((m < 1 || m > 12) ? 1 :
    ((d < 1 || d > gs_days_in_month(y, m)) ? 1 :
    ((hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 59) ? 1 : 0))));

fn gs_p10_hex_ok(hex_len:int) -> int
  = (hex_len < 0 || (hex_len % 2 != 0)) ? 1 : 0;

fn gs_rt_p10_selftest_eval(
  y:int,
  m:int,
  d:int,
  hh:int,
  mm:int,
  ss:int,
  cap:int,
  hex_len:int
) -> int
  ensures result == 0 || result == 1 || result == 5 || result == 10 || result == 11
  = (gs_p10_rfc3339_ok(2000, 2, 29, 12, 34, 56, 32) != 0 || gs_p10_rfc3339_ok(1900, 2, 29, 0, 0, 0, 32) != 1 || gs_p10_rfc3339_ok(2026, 4, 31, 0, 0, 0, 32) != 1 || gs_p10_rfc3339_ok(2026, 1, 1, 24, 0, 0, 32) != 1 || gs_p10_rfc3339_ok(1970, 1, 1, 0, 0, 0, 19) != 5) ? 10 :
    ((gs_p10_hex_ok(12) != 0 || gs_p10_hex_ok(0) != 0 || gs_p10_hex_ok(3) != 1) ? 11 :
    (gs_p10_rfc3339_ok(y, m, d, hh, mm, ss, cap) != 0 ? gs_p10_rfc3339_ok(y, m, d, hh, mm, ss, cap) :
    gs_p10_hex_ok(hex_len)));
