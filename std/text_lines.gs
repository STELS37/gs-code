// Canonical GS Standard Library: std/text-hard-line-tokenizer (ABI v1).
// Strict LF/CRLF hard lines over local borrowed byte spans; bare CR is rejected.
// Caller supplies disjoint fully backed input (n bytes) and output
// (24*capacity bytes) for 0<=n,capacity<=2^31-1. No ownership transfer.
// One record has three little-endian i64 words: byte start, content byte
// length, separator width (0 final unterminated, 1 LF, 2 CRLF).
// Empty input has no records; consecutive separators yield empty records;
// a terminal separator does not add a phantom trailing record.
// NUL and arbitrary high bytes are content, not decoded Unicode.
// Nonnegative return is record count; -1 capacity, -2 bare CR, -3 geometry.
// These APIs perform no file, stream, or text-decoding operation.

/// Maximum admitted byte-span length and record capacity for the v1 tokenizer.
fn std_text_hard_line_span_max_v1()->int = 2147483647;
/// Return the byte stride of one v1 hard-line record (start, content length, separator width).
fn std_text_hard_line_record_size_v1()->int = 24;

/// Count LF ends while rejecting a CR not immediately followed by LF.
effect(mmap) fn text_hl_count_step_v1(acc:int,i:int,p:int,n:int)->int =
  acc<0 ? acc :
  let b=buf_byte(p,i)&255 in
  b==13 ? (i+1>=n ? -2 : (buf_byte(p,i+1)&255)==10 ? acc : -2) :
  b==10 ? acc+1 : acc;

/// Count strict LF/CRLF records of a fully backed byte span; -2 bare CR, -3 invalid length, empty input 0.
effect(mmap) fn std_text_hard_line_count_v1(p:int,n:int)->int =
  n<0 || n>std_text_hard_line_span_max_v1() ? -3 :
  n==0 ? 0 :
  let count=iterate(text_hl_count_step_v1,n,0,p,n) in
  count<0 ? count : count+((buf_byte(p,n-1)&255)==10 ? 0 : 1);

/// Write one admitted record at its caller-owned 24-byte output slot.
effect(mmap) fn text_hl_write_v1(out:int,index:int,start:int,length:int,separator:int)->int =
  let row=out+index*24 in
  let a=buf_set_u64(row,0,start) in
  let b=buf_set_u64(row+(a&0),8,length) in
  buf_set_u64(row+((a+b)&0),16,separator)&0;

// The validated emission pass holds record index and line start in one
// nonnegative scalar: state=index*2^31+start. Both components are <=2^31-1,
// so the packed state is <=2^62-1 and all record offsets fit signed int.
/// Emit one record at a validated LF end, using width 2 when preceded by CR.
effect(mmap) fn text_hl_emit_step_v1(state:int,i:int,p:int,out:int)->int =
  (buf_byte(p,i)&255)!=10 ? state :
  let index=state/2147483648 in let start=state%2147483648 in
  let width=i==0 ? 1 : (buf_byte(p,i-1)&255)==13 ? 2 : 1 in
  let w=text_hl_write_v1(out,index,start,i+1-width-start,width) in
  (index+1)*2147483648+i+1+(w&0);

/// Validate/count first, then emit exact records into disjoint fully backed output; no writes on any negative return.
/// Returns -3 for invalid scalar bounds, then -2 for bare CR, then -1 if record capacity is insufficient.
effect(mmap) fn std_text_hard_line_tokenize_v1(p:int,n:int,out:int,capacity:int)->int =
  capacity<0 || capacity>std_text_hard_line_span_max_v1() ? -3 :
  let count=std_text_hard_line_count_v1(p,n) in
  count<0 ? count : count>capacity ? -1 : count==0 ? 0 :
  let state=iterate(text_hl_emit_step_v1,n,0,p,out) in
  let index=state/2147483648 in let start=state%2147483648 in
  let last=start<n ? text_hl_write_v1(out,index,start,n-start,0) : 0 in count+(last&0);
