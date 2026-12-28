// Bounded offline CSV summary: no platform-specific service or persistent data.
// Input 0..4096 bytes; each record <=256 bytes incl LF/CRLF, <=9 columns.
// Memory layout of one 4096-byte scratch region (all offsets in bytes):
// [0,64) input, [64,128) std CSV context, [128,1664) 64 row receipts,
// [1664,1704) summary (rows, fields, maxcols, received row bytes, read bytes),
// [1728,1856) formatted result. These areas never overlap.
import "std/csv_codec.gs"

/// Translate the documented stream parser status into application exit status.
fn csv_summary_error(status:int)->int =
  status == -1 ? 2 : status == -2 ? 5 : status == -3 ? 4 : 8;

/// Initialize the summary counters in caller-owned mapped memory.
effect(mmap) fn csv_summary_init(s:int)->int =
  let a=buf_set_u64(s,0,0) in let b=buf_set_u64(s,8,0) in
  let c=buf_set_u64(s,16,0) in let d=buf_set_u64(s,24,0) in
  let e=buf_set_u64(s,32,0) in (a+b+c+d+e)&0;

/// Observe one completed row receipt; bounds and contiguous offsets must match.
effect(mmap) fn csv_summary_row(status:int,i:int,out:int,s:int)->int =
  status!=0 ? status :
  let row=out+i*24 in
  let cols=buf_u64(row,0) in let start=buf_u64(row,8) in
  let len=buf_u64(row,16) in
  let received=buf_u64(s,24) in let read_bytes=buf_u64(s,32) in
  (cols<1 || cols>9 || len<1 || len>256 || start!=received ||
   received+len>read_bytes) ? 8 :
  let rows=buf_u64(s,0) in let fields=buf_u64(s,8) in
  let widest=buf_u64(s,16) in
  let a=buf_set_u64(s,0,rows+1) in
  let b=buf_set_u64(s,8,fields+cols) in
  let c=buf_set_u64(s,16,cols>widest ? cols : widest) in
  let d=buf_set_u64(s,24,received+len) in (a+b+c+d)&0;

/// Feed a complete input chunk, then aggregate only fully validated row receipts.
effect(mmap) fn csv_summary_feed(p:int,n:int)->int =
  let s=p+1664 in let c=p+64 in let out=p+128 in
  let total=buf_u64(s,32) in
  (n<1 || n>64 || total+n>4096) ? 8 :
  let a=buf_set_u64(s,32,total+n) in
  let consumed=std_csv_stream_feed(c+(a&0),p,n,out,64) in
  let status=std_csv_stream_status(c+(consumed&0)) in
  status<0 ? csv_summary_error(status) :
  let rows=std_csv_stream_last_rows(c) in
  (status!=0 || consumed!=n || rows<0 || rows>n ||
   std_csv_stream_offset(c)!=total+n) ? 8 :
  iterate(csv_summary_row,rows,0,out,s);

/// Finish at actual EOF, recheck receipt accounting, then return internal ready=1.
effect(mmap) fn csv_summary_finish(p:int)->int =
  let s=p+1664 in let c=p+64 in let out=p+128 in
  let got=std_csv_stream_finish(c,out) in
  got<0 ? csv_summary_error(got) :
  (got>1 || std_csv_stream_status(c)!=1 ||
   std_csv_stream_last_rows(c)!=got) ? 8 :
  let r=iterate(csv_summary_row,got,0,out,s) in
  r!=0 ? r :
  (buf_u64(s,24)!=buf_u64(s,32) ||
   std_csv_stream_offset(c)!=buf_u64(s,32)) ? 8 : 1;

/// Initialize the canonical CSV stream and the independent summary counters.
effect(mmap) fn csv_summary_start(p:int)->int =
  let a=csv_summary_init(p+1664) in
  let r=std_csv_stream_init(p+64+(a&0),256,9) in
  r==0 ? 0 : 8;
