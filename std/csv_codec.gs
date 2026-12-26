// Consolidated pure-GS domain module: std/csv_codec.gs
// Members: std/csv.gs, std/csv_field_scan.gs

// === begin std/csv.gs ===
// Canonical GS Standard Library: std/csv (ABI v1)
// Zero-alloc RFC 4180 CSV field scanner contracts (quoted fields, escaped "", CRLF/LF).
import std/hdr_status
import std/math

fn std_csv_is_eol(b:int) -> int = (b == 10 || b == 13) ? 1 : 0;
fn std_csv_is_delim(b:int, delim:int) -> int = b == delim ? 1 : 0;
fn std_csv_is_quote(b:int) -> int = b == 34 ? 1 : 0;
fn std_csv_field_len_ok(n:int) -> int = (n >= 0 && n <= 65536) ? 1 : 0;
// === end std/csv.gs ===

// === begin std/csv_field_scan.gs ===
import std/hdr_status
import std/csv
// std/csv_field_scan.gs — RFC 4180 Bounded CSV Record & Field Contract (Pure-GS)
// Enforces quote balance, max field count, max record length, and header/row column parity.

fn csvs_validate_record(rec_len: int, max_rec_len: int, col_count: int,
                        expected_cols: int, in_quote_eof: bool) -> int =
  rec_len < 0 || rec_len > max_rec_len ? gs_hdr_err3() :
  (in_quote_eof ? gs_hdr_err1() :
  (col_count < 1 || (expected_cols > 0 && col_count != expected_cols) ? gs_hdr_err2() : gs_hdr_ok()));
// === end std/csv_field_scan.gs ===
