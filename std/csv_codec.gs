// Consolidated pure-GS domain module: std/csv_codec.gs
// Members: std/csv.gs, std/csv_field_scan.gs

// === begin std/csv.gs ===
// Canonical GS Standard Library: std/csv (ABI v1)
// Zero-alloc RFC 4180 CSV field scanner contracts (quoted fields, escaped "", CRLF/LF).
import "std/hdr_status.gs"
import "std/math.gs"

/// [csv codec] std csv is eol. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_csv_is_eol(b:int) -> int = (b == 10 || b == 13) ? 1 : 0;
/// [csv codec] std csv is delim. Params: (b, delim). Returns: int (negative/non-zero signals contract error).
fn std_csv_is_delim(b:int, delim:int) -> int = b == delim ? 1 : 0;
/// [csv codec] std csv is quote. Params: (b). Returns: int (negative/non-zero signals contract error).
fn std_csv_is_quote(b:int) -> int = b == 34 ? 1 : 0;
/// [csv codec] std csv field len ok. Params: (n). Returns: int (negative/non-zero signals contract error).
fn std_csv_field_len_ok(n:int) -> int = (n >= 0 && n <= 65536) ? 1 : 0;
// === end std/csv.gs ===

// === begin std/csv_field_scan.gs ===
// std/csv_field_scan.gs — RFC 4180 Bounded CSV Record & Field Contract (Pure-GS)
// Enforces quote balance, max field count, max record length, and header/row column parity.

/// [csv codec] csvs validate record. Params: (rec_len, max_rec_len, col_count, expected_cols, in_quote_eof). Returns: int (negative/non-zero signals contract error).
fn csvs_validate_record(rec_len: int, max_rec_len: int, col_count: int, expected_cols: int, in_quote_eof: bool) -> int =
  rec_len < 0 || rec_len > max_rec_len ? gs_hdr_err3() :
  (in_quote_eof ? gs_hdr_err1() :
  (col_count < 1 || (expected_cols > 0 && col_count != expected_cols) ? gs_hdr_err2() : gs_hdr_ok()));
// === end std/csv_field_scan.gs ===

/// [csv codec] Restored public zero-arg const getter (Wave 2, from 4e6e0510).
fn std_csv_err_overflow() -> int = 3;

/// Restored Wave 7 (4e6e0510e): CSV unclosed quote error code.
fn std_csv_err_unclosed_quote() -> int = 1;

/// Restored Wave 8 PQC-safe std helper `std_csv_err_ok`.
fn std_csv_err_ok() -> int = 0;

// Bounded single-record CSV dialect: comma separator, doubled quotes, optional
// final LF/CRLF. All other bytes are opaque (including CR/LF inside quotes).
// Empty input is one empty field. Phase occupies 3 bits, count the upper bits.
/// Scan one byte of a single CSV record; propagate the first structural or column error.
effect(mmap) fn csvs_scan_octet(state:int,i:int,p:int,limit:int)->int =
  state<0 ? state :
  let b=buf_byte(p,i)&255 in let phase=state&7 in let cols=state>>3 in
  phase==5 ? -1 :
  phase==4 ? (b==10 ? (cols<<3)+5 : -1) :
  phase==2 ? (cols<<3)+(b==34 ? 3 : 2) :
  b==44 ? (cols>=limit ? -2 : (cols+1)<<3) :
  b==13 ? (cols<<3)+4 : b==10 ? (cols<<3)+5 :
  b==34 ? (phase==0 || phase==3 ? (cols<<3)+2 : -1) :
  phase==3 ? -1 : (cols<<3)+1;

/// Count fields in one readable byte slice, including trailing empty fields.
/// Returns -1 for syntax, -2 for the column limit, -3 for invalid byte bounds.
/// Reads no bytes unless the caller-supplied record budget and slice are valid.
effect(mmap) fn std_csv_record_columns(p:int,n:int,max_record_len:int,max_cols:int)->int =
  n<0 || n>max_record_len || n>1152921504606846974 || (p==0 && n>0) ? -3 :
  max_cols<1 ? -2 :
  let state=iterate(csvs_scan_octet,n,8,p,max_cols) in
  state<0 ? state : ((state&7)==2 || (state&7)==4) ? -1 : state>>3;
