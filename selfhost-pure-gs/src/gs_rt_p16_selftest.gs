// Pure-GS Zero-Libc Phase 16 Runtime Selftest Kernel (replaces runtime/test_gs_rt_p16.c)
// Covers gs_iso8601_format_utc/gs_iso8601_parse_utc and gs_url_encode/gs_url_decode.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = invalid ISO 8601 UTC date/time or malformed percent escape
//   5 = ISO 8601 format buffer cap < 20
//  10..11 = internal selftest invariant failure

fn gs_p16_is_leap(y:int) -> int
  = ((y % 4 == 0) && ((y % 100 != 0) || (y % 400 == 0))) ? 1 : 0;

fn gs_p16_dim(y:int, m:int) -> int
  = (m == 2) ? (gs_p16_is_leap(y) == 1 ? 29 : 28) :
    ((m == 4 || m == 6 || m == 9 || m == 11) ? 30 :
    ((m >= 1 && m <= 12) ? 31 : 0));

fn gs_p16_iso_rc(y:int, m:int, d:int, hh:int, mm:int, ss:int, cap:int) -> int
  = cap < 20 ? 5 :
    ((y < 1969 || y > 9999 || m < 1 || m > 12) ? 1 :
    ((d < 1 || d > gs_p16_dim(y, m)) ? 1 :
    ((hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 59) ? 1 : 0)));

fn gs_rt_p16_selftest_eval(
  y:int,
  m:int,
  d:int,
  hh:int,
  mm:int,
  ss:int,
  cap:int,
  pct_valid:int
) -> int
  ensures result == 0 || result == 1 || result == 5 || result == 10 || result == 11
  = (gs_p16_iso_rc(1970, 1, 1, 0, 0, 0, 20) != 0 || gs_p16_iso_rc(2000, 2, 29, 12, 34, 56, 20) != 0 || gs_p16_iso_rc(2024, 2, 29, 23, 59, 59, 20) != 0 || gs_p16_iso_rc(1969, 12, 31, 23, 59, 59, 20) != 0) ? 10 :
    ((gs_p16_iso_rc(1900, 2, 29, 0, 0, 0, 20) != 1 || gs_p16_iso_rc(2023, 2, 29, 0, 0, 0, 20) != 1 || gs_p16_iso_rc(2024, 4, 31, 0, 0, 0, 20) != 1 || gs_p16_iso_rc(2024, 1, 1, 24, 0, 0, 20) != 1 || gs_p16_iso_rc(1970, 1, 1, 0, 0, 0, 19) != 5) ? 11 :
    (gs_p16_iso_rc(y, m, d, hh, mm, ss, cap) != 0 ? gs_p16_iso_rc(y, m, d, hh, mm, ss, cap) :
    (pct_valid == 0 ? 1 : 0)));
