import std/csv_field_scan

// RFC 4180 CSV record positive + fail-closed unclosed-quote guard.
fn solve(rec_len:int, col_count:int) -> int =
  let pos = csvs_validate_record(rec_len, 1024, col_count, col_count, false) in
  let neg = csvs_validate_record(rec_len, 1024, col_count, col_count, true) in
  (pos == 0 && neg == -1) ? (rec_len + col_count) : -1;
