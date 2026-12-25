import std/bencode_scan
import std/csv_field_scan

// Arena v2 expansion (872_bencode_csv_scan_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let bk = bcs_validate_depth(a) == 0 && bcs_validate_depth(33) == -1 && bcs_validate_int_repr(true, 48, 1) == -2 && bcs_validate_int_repr(false, 49, 2) == 0 && bcs_validate_dict_order(true) == 0 in
  let ck = csvs_validate_record(b, 4096, 4, 4, false) == 0 && csvs_validate_record(b, 4096, 4, 4, true) == -1 in
  (bk && ck) ? (a + b) : -1;
