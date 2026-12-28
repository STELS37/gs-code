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

// CSV streaming ABI v1. Caller supplies aligned, initialized 64-byte context,
// readable non-overlapping input chunks and writable non-overlapping receipts.
// Context offsets (i64): 0 phase/columns, 8 pending bytes, 16 record byte limit,
// 24 column limit, 32 absolute successfully consumed bytes, 40 status,
// 48 receipts written by last operation, 56 bytes consumed by last feed.
// Each 24-byte receipt is (columns, zero-based start, byte length incl. EOL).
// Status: 0 accepting, 1 finalized, -1 syntax, -2 column bound, -3 byte bound.
// API errors -4 leave a valid context untouched. First parse error is sticky.
// Output and input storage are caller-owned: no allocation or hidden buffering.

/// Return required stream context size in bytes.
fn std_csv_stream_context_size()->int = 64;

/// Return row receipt stride in bytes.
fn std_csv_stream_row_size()->int = 24;

/// Store a stream context or receipt word, returning its address for sequencing.
effect(mmap) fn csvs_stream_store(p:int,o:int,v:int)->int =
  let w=buf_set_u64(p,o,v) in p+(w&0);

/// Initialize a new stream. Zero-length streams contain zero records.
effect(mmap) fn std_csv_stream_init(c:int,max_record_bytes:int,max_cols:int)->int =
  c==0 || max_record_bytes<0 || max_record_bytes>1152921504606846974 || max_cols<1 ? -4 :
  let a=csvs_stream_store(c,0,8) in
  let b=csvs_stream_store(a,8,0) in
  let d=csvs_stream_store(b,16,max_record_bytes) in
  let e=csvs_stream_store(d,24,max_cols) in
  let f=csvs_stream_store(e,32,0) in
  let g=csvs_stream_store(f,40,0) in
  let h=csvs_stream_store(g,48,0) in
  csvs_stream_store(h,56,0)&0;

/// Return status; negative means the first terminal parse error.
effect(mmap) fn std_csv_stream_status(c:int)->int =
  c==0 ? -4 : buf_u64(c,40);

/// Return absolute successfully consumed bytes, excluding an offending byte.
effect(mmap) fn std_csv_stream_offset(c:int)->int =
  c==0 ? -4 : buf_u64(c,32);

/// Return current unfinished record's successfully consumed bytes.
effect(mmap) fn std_csv_stream_pending_bytes(c:int)->int =
  c==0 ? -4 : buf_u64(c,8);

/// Return complete receipt count from the last nonnegative feed or successful finish.
effect(mmap) fn std_csv_stream_last_rows(c:int)->int =
  c==0 ? -4 : buf_u64(c,48);

/// Write a complete row from its shared grammar state, then reset pending state.
effect(mmap) fn csvs_stream_emit(c:int,out:int,state:int,n:int,end:int)->int =
  let nr=buf_u64(c,48) in
  let row=out+nr*24 in
  let a=csvs_stream_store(row,0,state>>3) in
  let b=csvs_stream_store(a,8,end-n) in
  let d=csvs_stream_store(b,16,n) in
  let e=csvs_stream_store(c+(d&0),48,nr+1) in
  let f=csvs_stream_store(e,0,8) in
  csvs_stream_store(f,8,0);

/// Consume one byte unless a previous step failed; reuse the single-record grammar.
effect(mmap) fn csvs_stream_step(c:int,i:int,p:int,out:int)->int =
  buf_u64(c,40)!=0 ? c :
  let len=buf_u64(c,8) in let pos=buf_u64(c,32) in
  (len>=buf_u64(c,16) || pos>=9223372036854775807) ? csvs_stream_store(c,40,-3) :
  let state=csvs_scan_octet(buf_u64(c,0),i,p,buf_u64(c,24)) in
  state<0 ? csvs_stream_store(c,40,state) :
  let a=csvs_stream_store(c,32,pos+1) in
  let b=csvs_stream_store(a,56,i+1) in
  (state&7)==5 ? csvs_stream_emit(b,out,state,len+1,pos+1) :
  let d=csvs_stream_store(b,0,state) in csvs_stream_store(d,8,len+1);

/// Feed a readable slice; consume at most min(n, row_capacity) bytes.
/// This conservative bound ensures receipts always fit, even for one-byte rows.
/// On parse error, return successfully consumed prefix and inspect sticky status.
/// A negative direct return means rejected API call or pre-existing parse error.
/// Nonzero capacity is required for nonempty input; empty chunks do not mean EOF.
effect(mmap) fn std_csv_stream_feed(c:int,p:int,n:int,out:int,row_capacity:int)->int =
  c==0 || n<0 || row_capacity<0 || row_capacity>384307168202282325 ||
    (n>0 && (p==0 || out==0 || row_capacity==0)) ? -4 :
  let status=buf_u64(c,40) in
  status==1 ? -4 : status<0 ? status :
  let a=csvs_stream_store(c,48,0) in let b=csvs_stream_store(a,56,0) in
  let steps=n<row_capacity ? n : row_capacity in
  let d=steps>0 ? iterate(csvs_stream_step,steps,b,p,out) : b in
  buf_u64(d,56);

/// Finish at EOF; write at most one valid final record, returning 0 or 1.
/// Empty stream and a previously terminated final row emit nothing.
/// A malformed pending record returns sticky -1 at the EOF offset.
/// Repeated successful finish emits nothing; missing output for a record is -4.
effect(mmap) fn std_csv_stream_finish(c:int,out:int)->int =
  c==0 ? -4 :
  let status=buf_u64(c,40) in status<0 ? status :
  let state=buf_u64(c,0) in let n=buf_u64(c,8) in
  (state&7)==2 || (state&7)==4 ?
    let a=csvs_stream_store(c,48,0) in
    let b=csvs_stream_store(a,56,0) in
    (csvs_stream_store(b,40,-1)&0)-1 :
  n>0 && out==0 ? -4 :
  let a=csvs_stream_store(c,48,0) in let b=csvs_stream_store(a,56,0) in
  let d=n>0 ? csvs_stream_emit(b,out,state,n,buf_u64(b,32)) : b in
  let e=csvs_stream_store(d,40,1) in buf_u64(e,48);
