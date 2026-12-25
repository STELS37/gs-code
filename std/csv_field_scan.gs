import std/hdr_status
import std/csv
// std/csv_field_scan.gs — RFC 4180 Bounded CSV Record & Field Contract (Pure-GS)
// Enforces quote balance, max field count, max record length, and header/row column parity.

fn csvs_validate_record(rec_len: int, max_rec_len: int, col_count: int,
                        expected_cols: int, in_quote_eof: bool) -> int =
  rec_len < 0 || rec_len > max_rec_len ? gs_hdr_err3() :
  (in_quote_eof ? gs_hdr_err1() :
  (col_count < 1 || (expected_cols > 0 && col_count != expected_cols) ? gs_hdr_err2() : gs_hdr_ok()));
