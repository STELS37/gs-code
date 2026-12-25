// Canonical GS Standard Library: std/csv (ABI v1)
// Zero-alloc RFC 4180 CSV field scanner contracts (quoted fields, escaped "", CRLF/LF).
import std/math

fn std_csv_err_ok() -> int = 0;
fn std_csv_err_unclosed_quote() -> int = 1;
fn std_csv_err_bad_quote() -> int = 2;
fn std_csv_err_overflow() -> int = 3;

fn std_csv_is_eol(b:int) -> int = (b == 10 || b == 13) ? 1 : 0;
fn std_csv_is_delim(b:int, delim:int) -> int = b == delim ? 1 : 0;
fn std_csv_is_quote(b:int) -> int = b == 34 ? 1 : 0;
fn std_csv_max_field_len() -> int = 65536;
fn std_csv_field_len_ok(n:int) -> int = (n >= 0 && n <= 65536) ? 1 : 0;
