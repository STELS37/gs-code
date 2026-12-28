// Consolidated pure-GS domain module: std/csv_codec.gs
// Members: std/csv.gs, std/csv_field_scan.gs

// === begin std/csv.gs ===
// Canonical GS Standard Library: std/csv (ABI v1)
// Zero-alloc RFC 4180 CSV field scanner contracts (quoted fields, escaped "", CRLF/LF).
import "std/hdr_status.gs"
import "std/math.gs"

/// Return 1 for ASCII LF (10) or CR (13), otherwise 0.
/// This byte predicate alone does not determine a record boundary, quote context, or CRLF pairing.
fn std_csv_is_eol(b:int) -> int = (b == 10 || b == 13) ? 1 : 0;
/// Return 1 if b equals delim as signed integers, else 0. This equality alone performs no byte-range or CSV-context validation.
fn std_csv_is_delim(b:int, delim:int) -> int = b == delim ? 1 : 0;
/// Return 1 for ASCII double quote (34), else 0. This byte predicate does not classify escaped quotes or any field context.
fn std_csv_is_quote(b:int) -> int = b == 34 ? 1 : 0;
/// Return 1 if the caller-supplied field-length count is in 0..65536 inclusive; otherwise return 0.
/// This checks only the count; it does not measure field bytes or Unicode scalars, inspect content, or validate quoting.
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
// 48 receipts from the last nonnegative feed or successful finish; 56 bytes
// consumed by that feed, or zero after successful finish. Failed finish does
// not replace prior receipt metadata.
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
/// Failed EOF retains last receipt metadata; it writes no output or invalid row.
effect(mmap) fn std_csv_stream_finish(c:int,out:int)->int =
  c==0 ? -4 :
  let status=buf_u64(c,40) in status<0 ? status :
  let state=buf_u64(c,0) in let n=buf_u64(c,8) in
  (state&7)==2 || (state&7)==4 ? (csvs_stream_store(c,40,-1)&0)-1 :
  n>0 && out==0 ? -4 :
  let a=csvs_stream_store(c,48,0) in let b=csvs_stream_store(a,56,0) in
  let d=n>0 ? csvs_stream_emit(b,out,state,n,buf_u64(b,32)) : b in
  let e=csvs_stream_store(d,40,1) in buf_u64(e,48);

// CSV field views ABI v1. The same csvs_scan_octet grammar drives framing
// and decoding. Context 128 bytes: offsets 0..56 match stream parser;
// +64 decoded length, +72 mode, +80 temporary borrowed pointer,
// +88 raw field start, +96 row index, +104 field scratch ptr, +112 field
// scratch capacity, +120 owned arena bytes from the last nonnegative feed or successful finish.
// Output spec 32 bytes: view pointer, view capacity, arena pointer, arena cap.
// Each 64-byte view: decoded pointer/length, ownership (0 borrowed,1 owned),
// row index, column index, raw start, raw length, 1 if last field of the row.
// A borrowed pointer is valid only while the input chunk remains untouched;
// owned view data resides in the caller's output arena until it is reused.
// Empty fields have ptr=0, len=0, ownership=0. Scratch is never exposed.
// Input, context, field scratch, output spec, descriptors, arena must not
// overlap. Caller supplies readable/writable aligned buffers of stated sizes.
// Status: 0 active,1 finalized; -1 syntax,-2 columns,-3 byte bound,-5 field
// decoded-byte bound. -4 is API argument/backpressure error, no state change.

/// Size of persistent field decoder context.
fn std_csv_fields_context_size()->int = 128;
/// Size of field output geometry.
fn std_csv_fields_output_size()->int = 32;
/// Size of one typed field descriptor.
fn std_csv_field_view_size()->int = 64;

/// Set output geometry with capacity arithmetic checked before any write.
effect(mmap) fn std_csv_fields_output_init(o:int,views:int,vcap:int,arena:int,acap:int)->int =
  o==0 || vcap<0 || vcap>144115188075855871 || acap<0 ||
    (vcap>0 && views==0) || (acap>0 && arena==0) ? -4 :
  let a=csvs_stream_store(o,0,views) in let b=csvs_stream_store(a,8,vcap) in
  let d=csvs_stream_store(b,16,arena) in csvs_stream_store(d,24,acap)&0;

/// Initialize decoder with the record, column, and decoded-field byte budgets.
effect(mmap) fn std_csv_fields_init(c:int,max_record:int,max_cols:int,scratch:int,field_cap:int)->int =
  c==0 || field_cap<0 || field_cap>1152921504606846974 ||
    (field_cap>0 && scratch==0) ? -4 :
  let rc=std_csv_stream_init(c,max_record,max_cols) in rc!=0 ? rc :
  let a=csvs_stream_store(c+(rc&0),64,0) in let b=csvs_stream_store(a,72,0) in
  let d=csvs_stream_store(b,80,0) in let e=csvs_stream_store(d,88,0) in
  let f=csvs_stream_store(e,96,0) in let g=csvs_stream_store(f,104,scratch) in
  let h=csvs_stream_store(g,112,field_cap) in csvs_stream_store(h,120,0)&0;

/// Return stream status, including first sticky parse error.
effect(mmap) fn std_csv_fields_status(c:int)->int = std_csv_stream_status(c);
/// Return successfully consumed byte offset (offending byte excluded).
effect(mmap) fn std_csv_fields_offset(c:int)->int = std_csv_stream_offset(c);
/// Return descriptors produced by the last nonnegative feed or successful finish.
effect(mmap) fn std_csv_fields_last_views(c:int)->int = std_csv_stream_last_rows(c);
/// Return owned arena bytes from the last nonnegative feed or successful finish.
effect(mmap) fn std_csv_fields_last_owned_bytes(c:int)->int =
  c==0 ? -4 : buf_u64(c,120);

/// Convert a temporary same-chunk borrow into persistent caller scratch.
effect(mmap) fn csvf_materialize(c:int)->int =
  let n=buf_u64(c,64) in let mode=buf_u64(c,72) in
  mode==1 || n==0 ? c :
  let copied=buf_copy(buf_u64(c,104),buf_u64(c,80),n) in
  let a=csvs_stream_store(c+(copied&0),72,1) in csvs_stream_store(a,80,0);

/// Append one decoded byte, borrowing until an escape or a discontinuity forces ownership.
effect(mmap) fn csvf_append(c:int,addr:int,b:int,escaped:bool)->int =
  let len=buf_u64(c,64) in let mode=buf_u64(c,72) in
  let origin=buf_u64(c,80) in
  escaped==false && mode==0 && (len==0 || addr==origin+len) ?
    let a=len==0 ? csvs_stream_store(c,80,addr) : c in csvs_stream_store(a,64,len+1) :
  let a=csvf_materialize(c) in
  let wr=buf_set_byte(buf_u64(a,104),len,b) in
  let d=csvs_stream_store(a+(wr&0),72,1) in
  let e=csvs_stream_store(d,80,0) in csvs_stream_store(e,64,len+1);


/// Write typed descriptor metadata, excluding ownership-lifetime management.
effect(mmap) fn csvf_view_store(c:int,v:int,ptr:int,n:int,raw_end:int,last:bool)->int =
  let a=csvs_stream_store(v,0,ptr) in let b=csvs_stream_store(a,8,n) in
  let d=csvs_stream_store(b,16,n==0 ? 0 : buf_u64(c,72)) in
  let e=csvs_stream_store(d,24,buf_u64(c,96)) in
  let f=csvs_stream_store(e,32,(buf_u64(c,0)>>3)-1) in
  let start=buf_u64(c,88) in let g=csvs_stream_store(f,40,start) in
  let h=csvs_stream_store(g,48,raw_end-start) in csvs_stream_store(h,56,last ? 1 : 0);

/// Clear pending field state after a complete field receipt.
effect(mmap) fn csvf_reset(c:int)->int =
  let a=csvs_stream_store(c,64,0) in let b=csvs_stream_store(a,72,0) in
  let d=csvs_stream_store(b,80,0) in csvs_stream_store(d,88,buf_u64(d,32));

/// Emit one typed view into the output geometry and copy only owned values.
effect(mmap) fn csvf_emit(c:int,o:int,raw_end:int,last:bool)->int =
  let n=buf_u64(c,64) in let mode=n==0 ? 0 : buf_u64(c,72) in
  let idx=buf_u64(c,48) in let used=buf_u64(c,120) in
  let vd=buf_u64(o,0)+idx*64 in
  let ptr=n==0 ? 0 : mode==1 ? buf_u64(o,16)+used : buf_u64(c,80) in
  let cp=mode==1 ? buf_copy(ptr,buf_u64(c,104),n) : 0 in
  let wr=csvf_view_store(c,vd+(cp&0),ptr,n,raw_end,last) in
  let a=csvs_stream_store(c+(wr&0),48,idx+1) in
  let b=csvs_stream_store(a,120,used+(mode==1 ? n : 0)) in csvf_reset(b);

/// Consume one byte under the canonical grammar and update decoded field ownership.
effect(mmap) fn csvf_step(c:int,i:int,p:int,o:int)->int =
  buf_u64(c,40)!=0 ? c :
  let rec=buf_u64(c,8) in let pos=buf_u64(c,32) in
  rec>=buf_u64(c,16) || pos>=9223372036854775807 ? csvs_stream_store(c,40,-3) :
  let state=buf_u64(c,0) in let phase=state&7 in
  let next=csvs_scan_octet(state,i,p,buf_u64(c,24)) in
  next<0 ? csvs_stream_store(c,40,next) :
  let b=buf_byte(p,i)&255 in let np=next&7 in
  let escaped=phase==3 && b==34 in
  let data=(phase==2 && b!=34) || escaped || np==1 in
  data && buf_u64(c,64)>=buf_u64(c,112) ? csvs_stream_store(c,40,-5) :
  let a=data ? csvf_append(c,p+i,b,escaped) : c in
  let d=csvs_stream_store(a,32,pos+1) in let e=csvs_stream_store(d,56,i+1) in
  let last=np==5 in let end_field=last || (phase!=2 && b==44) in
  let done=end_field ? csvf_emit(e,o,phase==4 ? pos-1 : pos,last) : e in
  let f=csvs_stream_store(done,0,last ? 8 : next) in
  let g=csvs_stream_store(f,8,last ? 0 : rec+1) in
  last ? csvs_stream_store(g,96,buf_u64(g,96)+1) : g;

/// Return conservative safe input prefix for a valid output spec, or -4.
/// Each byte completes at most one field, and owned bytes are at most pending+prefix.
effect(mmap) fn csvf_window(c:int,n:int,o:int)->int =
  o==0 ? -4 :
  let vc=buf_u64(o,8) in let ac=buf_u64(o,24) in
  vc<1 || vc>144115188075855871 || ac<0 || buf_u64(o,0)==0 ||
    (ac>0 && buf_u64(o,16)==0) ? -4 :
  let steps=n<vc ? n : vc in
  steps>ac || buf_u64(c,64)>ac-steps ? -4 : steps;

/// Consume a bounded prefix of a chunk; view and owned arena capacities are explicit.
/// Nonnegative result is bytes consumed; inspect status for first parse failure.
/// Rejected capacity/argument calls return -4 without disturbing pending state.
/// Pending values are materialized before returning, so no input pointer is retained.
effect(mmap) fn std_csv_fields_feed(c:int,p:int,n:int,o:int)->int =
  c==0 || n<0 || (n>0 && p==0) ? -4 :
  let st=buf_u64(c,40) in st==1 ? -4 : st<0 ? st :
  let steps=n==0 ? 0 : csvf_window(c,n,o) in steps<0 ? steps :
  let a=csvs_stream_store(c,48,0) in let b=csvs_stream_store(a,56,0) in
  let d=csvs_stream_store(b,120,0) in
  let e=steps==0 ? d : iterate(csvf_step,steps,d,p,o) in
  let f=buf_u64(e,40)==0 ? csvf_materialize(e) : csvs_stream_store(e,80,0) in
  buf_u64(f,56);

/// At EOF, emit one pending field (even empty after a comma), or none for a terminated record.
/// A previously finalized stream returns zero; malformed EOF returns sticky -1.
/// Output is owned unless empty; no previous input chunk is needed by finish.
/// Failed EOF retains last receipt metadata, not a new field; prior buffer lifetimes still apply.
effect(mmap) fn std_csv_fields_finish(c:int,o:int)->int =
  c==0 ? -4 :
  let st=buf_u64(c,40) in st<0 ? st :
  let state=buf_u64(c,0) in let rec=buf_u64(c,8) in let n=buf_u64(c,64) in
  ((state&7)==2 || (state&7)==4) ? (csvs_stream_store(c,40,-1)&0)-1 :
  rec>0 && (o==0 || buf_u64(o,8)<1 || buf_u64(o,0)==0 ||
    buf_u64(o,24)<n || (n>0 && buf_u64(o,16)==0)) ? -4 :
  let a=csvs_stream_store(c,48,0) in let b=csvs_stream_store(a,56,0) in
  let d=csvs_stream_store(b,120,0) in
  let e=rec==0 ? d : csvf_emit(d,o,buf_u64(d,32),true) in
  let f=csvs_stream_store(e,0,8) in let g=csvs_stream_store(f,8,0) in
  let h=rec==0 ? g : csvs_stream_store(g,96,buf_u64(g,96)+1) in
  let j=csvs_stream_store(h,40,1) in buf_u64(j,48);
