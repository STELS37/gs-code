// Strict UTF-8 <-> UTF-16 transport for GS source and application I/O.
// One owned workspace, one borrowed input. The header is shared by both
// directions: status, start word, output count, pending, scalar, minimum.
// Status 1: complete; 2: malformed Unicode; 3: insufficient workspace.
// A failed conversion publishes no output (count=0). BOM and NUL are data.
/// Computes utf8 header.
fn utf8_header()->int ensures result==6 = 6;
/// Updates state for utf8 mark error status.
fn utf8_fail(s:ints,status:int)->ints =
  ints_set(ints_set(ints_set(s,0,status),2,0),3,0);
/// Updates state for utf8 initialize.
fn utf8_init(s:ints)->ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,0,1),1,6),2,0),3,0),4,0),5,0);
/// Computes updated state for utf8 push.
fn utf8_push(s:ints,c:int)->ints =
  let n=arena_get(s,2) in
  let start=ints_get(s,1,6) in
  arena_get_d3(s,0)!=1 ? s :
    n>=ints_len(s)-start ? utf8_fail(s,3) : ints_set(ints_set(s,start+n,c),2,n+1);
/// Updates state for utf8 begin.
fn utf8_begin(s:ints,p:int,c:int,m:int)->ints =
  ints_set(ints_set(ints_set(s,3,p),4,c),5,m);
/// Returns whether utf8 valid scalar.
fn utf8_valid_scalar(c:int)->bool =
  c>=0 && c<=1114111 && (c<55296 || c>57343);
/// Computes updated state for utf8 emit utf16.
fn utf8_emit_utf16(s:ints,c:int)->ints =
  c<65536 ? utf8_push(s,c) :
    let q=c-65536 in
      utf8_push(utf8_push(s,55296+u32_shr(q,10)),56320+u32_and(q,1023));
/// Computes updated state for utf8 decode lead.
fn utf8_decode_lead(s:ints,c:int)->ints =
  c<0 || c>255 ? utf8_fail(s,2) :
  c<128 ? utf8_push(s,c) :
  c>=194 && c<=223 ? utf8_begin(s,1,c-192,128) :
  c>=224 && c<=239 ? utf8_begin(s,2,c-224,2048) :
  c>=240 && c<=244 ? utf8_begin(s,3,c-240,65536) : utf8_fail(s,2);
/// Computes updated state for utf8 decode tail.
fn utf8_decode_tail(s:ints,c:int)->ints =
  c<128 || c>191 ? utf8_fail(s,2) :
    let p=arena_get(s,3)-1 in
    let q=64*arena_get(s,4)+c-128 in
    let m=ints_get(s,5,0) in
    p>0 ? utf8_begin(s,p,q,m) :
    q<m || !utf8_valid_scalar(q) ? utf8_fail(s,2) :
    utf8_emit_utf16(utf8_begin(s,0,0,0),q);
/// Computes updated state for utf8 decode step.
fn utf8_decode_step(s:ints,i:int,input:ints)->ints =
  arena_get_d3(s,0)!=1 ? s :
    let c=ints_get(input,i,-1) in
    arena_get(s,3)==0 ? utf8_decode_lead(s,c) : utf8_decode_tail(s,c);
/// Computes updated state for utf8 finalize.
fn utf8_finish(s:ints)->ints =
  arena_get_d3(s,0)==1 && arena_get(s,3)!=0 ? utf8_fail(s,2) : s;
/// Computes updated state for utf8 decode.
fn utf8_decode(s:ints,input:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<6 ? utf8_fail(s,3) :
    utf8_finish(iterate(utf8_decode_step,ints_len(input),utf8_init(s),input));
/// Computes utf8 tail.
fn utf8_tail(c:int)->int = 128+u32_and(c,63);
/// Computes updated state for utf8 emit utf8.
fn utf8_emit_utf8(s:ints,c:int)->ints =
  c<128 ? utf8_push(s,c) :
  c<2048 ? utf8_push(utf8_push(s,192+u32_shr(c,6)),utf8_tail(c)) :
  c<65536 ? utf8_push(utf8_push(utf8_push(s,224+u32_shr(c,12)),utf8_tail(u32_shr(c,6))),utf8_tail(c)) :
  utf8_push(utf8_push(utf8_push(utf8_push(s,240+u32_shr(c,18)),utf8_tail(u32_shr(c,12))),
    utf8_tail(u32_shr(c,6))),utf8_tail(c));
/// Computes updated state for utf8 encode unit.
fn utf8_encode_unit(s:ints,c:int)->ints =
  c<0 || c>65535 ? utf8_fail(s,2) :
  arena_get(s,3)!=0 ?
    (c<56320 || c>57343 ? utf8_fail(s,2) :
      utf8_emit_utf8(utf8_begin(s,0,0,0),65536+1024*arena_get(s,4)+c-56320)) :
  c>=55296 && c<=56319 ? utf8_begin(s,1,c-55296,0) :
  c>=56320 && c<=57343 ? utf8_fail(s,2) : utf8_emit_utf8(s,c);
/// Computes updated state for utf8 encode step.
fn utf8_encode_step(s:ints,i:int,input:ints)->ints =
  arena_get_d3(s,0)!=1 ? s : utf8_encode_unit(s,ints_get(input,i,-1));
/// Computes updated state for utf8 encode.
fn utf8_encode(s:ints,input:ints)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<6 ? utf8_fail(s,3) :
    utf8_finish(iterate(utf8_encode_step,ints_len(input),utf8_init(s),input));

// The native source compiler receives little-endian u32 UTF-16 units.
// Borrow UTF-8 file bytes as packed little-endian words; no per-byte host
// expansion or string runtime is required. Four leading words form its
// u64 unit count and u64 declaration ordinal. The output span is in bytes.
/// Computes updated state for utf8 packed step.
fn utf8_packed_step(s:ints,i:int,input:ints)->ints =
  arena_get_d3(s,0)!=1 ? s :
    let c=arena_packed_byte(input,i) in
    arena_get(s,3)==0 ? utf8_decode_lead(s,c) : utf8_decode_tail(s,c);
/// Computes updated state for utf8 frame finalize.
fn utf8_frame_finish(s:ints,ordinal:int)->ints =
  arena_get_d3(s,0)!=1 ? s :
  let count=arena_get(s,2) in
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s,6,count),7,0),8,ordinal),9,0),1,24),2,16+4*count);
/// Computes updated state for utf8 frame start.
fn utf8_frame_start(s:ints,input:ints,n:int,ordinal:int)->ints =
  n<0 || n>4294967295 || n>4*ints_len(input) || ordinal<0 || ordinal>4294967295 ? utf8_fail(s,2) :
  utf8_frame_finish(utf8_finish(iterate(utf8_packed_step,n,s,input)),ordinal);
/// Computes updated state for utf8 source frame.
fn utf8_source_frame(s:ints,input:ints,n:int,ordinal:int)->ints
  ensures ints_len(result)==ints_len(s)
  = ints_len(s)<10 ? utf8_fail(s,3) :
    utf8_frame_start(ints_set(utf8_init(s),1,10),input,n,ordinal);
