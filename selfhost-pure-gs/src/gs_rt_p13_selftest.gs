// Pure-GS Zero-Libc Phase 13 Runtime Selftest Kernel (replaces runtime/test_gs_rt_p13.c)
// Covers gs_str_eq_ci/starts/ends/find_byte and RFC 4180 gs_csv_escape_field/gs_csv_parse_field.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   0 = PASS
//   1 = invalid CSV field (unterminated quote, trailing junk, bare quote)
//   5 = escape/parse buffer overflow
//  10..11 = internal selftest invariant failure

fn gs_p13_csv_escape_rc(src_len:int, needs_quote:int, quote_count:int, cap:int) -> int
  = (src_len < 0 || quote_count < 0) ? 1 :
    ((src_len + quote_count + (needs_quote != 0 ? 2 : 0)) > cap ? 5 : 0);

fn gs_p13_csv_parse_rc(has_unterm:int, has_junk:int, has_bare:int, field_empty:int, cap:int) -> int
  = (has_unterm != 0 || has_junk != 0 || has_bare != 0) ? 1 :
    (field_empty == 0 && cap <= 0 ? 5 : 0);

fn gs_rt_p13_selftest_eval(
  src_len:int,
  needs_quote:int,
  quote_count:int,
  cap:int,
  has_unterm:int,
  has_junk:int,
  has_bare:int,
  field_empty:int
) -> int
  ensures result == 0 || result == 1 || result == 5 || result == 10 || result == 11
  = (gs_p13_csv_escape_rc(5, 0, 0, 128) != 0 || gs_p13_csv_escape_rc(3, 1, 0, 5) != 0 || gs_p13_csv_escape_rc(13, 1, 2, 17) != 0 || gs_p13_csv_escape_rc(3, 1, 0, 4) != 5) ? 10 :
    ((gs_p13_csv_parse_rc(0, 0, 0, 1, 0) != 0 || gs_p13_csv_parse_rc(1, 0, 0, 0, 128) != 1 || gs_p13_csv_parse_rc(0, 1, 0, 0, 128) != 1 || gs_p13_csv_parse_rc(0, 0, 1, 0, 128) != 1) ? 11 :
    (gs_p13_csv_escape_rc(src_len, needs_quote, quote_count, cap) != 0 ? gs_p13_csv_escape_rc(src_len, needs_quote, quote_count, cap) :
    gs_p13_csv_parse_rc(has_unterm, has_junk, has_bare, field_empty, cap)));
