import std/csv
// std/csv_field_scan.gs — RFC 4180 Bounded CSV Record & Field Contract (Pure-GS)
// Enforces quote balance, max field count, max record length, and header/row column parity.

fn csvs_ok() -> int = 0;
fn csvs_err_quote() -> int = -1;
fn csvs_err_cols() -> int = -2;
fn csvs_err_len() -> int = -3;

fn csvs_validate_record(rec_len: int, max_rec_len: int, col_count: int,
                        expected_cols: int, in_quote_eof: bool) -> int =
  rec_len < 0 || rec_len > max_rec_len ? csvs_err_len() :
  (in_quote_eof ? csvs_err_quote() :
  (col_count < 1 || (expected_cols > 0 && col_count != expected_cols) ? csvs_err_cols() : csvs_ok()));
