import "std/unicode_text.gs"

// Strict byte-boundary <-> LSP UTF-16 coordinate projection.
// Map is caller-owned (n+1)*8 bytes; scratch is 128 bytes; input <=65536.
// Map entries are packed line*131072+UTF16-column, or -1 for invalid boundaries.
// Uses the canonical std UTF-8 scalar receipt stream, not a second decoder.

/// Initialize one map entry to the invalid-boundary sentinel.
fn lsm_clear_step(acc:int,i:int,map:int)->int = acc+(buf_set_u64(map,i*8,-1)&0);
/// Store one validated scalar receipt and update UTF16 coordinate state.
fn lsm_scalar(map:int,s:int)->int =
  let cp=buf_u64(s,64),off=buf_u64(s,72),line=buf_u64(s,96),col=buf_u64(s,104),cr=buf_u64(s,112) in
  let w=cr!=0 && cp==10 ? 0 : buf_set_u64(map,off*8,line*131072+col) in
  let newline=cp==13 || (cp==10 && cr==0) in
  let a=buf_set_u64(s,96,line+(newline ? 1 : 0)) in
  let b=buf_set_u64(s,104,cp==13 || cp==10 ? 0 : col+(cp>=65536 ? 2 : 1)) in
  let c=buf_set_u64(s,112,cp==13 ? 1 : 0) in 1+((w+a+b+c)&0);
/// Feed one exact raw byte through the canonical stream decoder.
effect(mmap) fn lsm_feed_step(ok:int,i:int,src:int,map:int,s:int)->int =
  ok==0 ? 0 :
  let n=std_utf8_stream_feed(s,src+i,1,s+64,1) in
  n!=1 || std_utf8_stream_status(s)!=0 ? 0 :
  std_utf8_stream_last_scalars(s)==1 ? lsm_scalar(map,s) : 1;
/// Build every valid source boundary, rejecting incomplete or malformed UTF8.
effect(mmap) fn lsm_build(map:int,src:int,n:int,s:int)->int =
  map<=0 || src<=0 || s<=0 || n<0 || n>65536 ? 0 :
  let a=iterate(lsm_clear_step,n+1,0,map) in
  let init=std_utf8_stream_init(s) in
  let z=buf_set_u64(s,96,0)+buf_set_u64(s,104,0)+buf_set_u64(s,112,0) in
  let ok=iterate(lsm_feed_step,n,1+((a+z+init)&0),src,map,s) in
  let end=std_utf8_stream_finish(s) in
  ok!=1 || end!=0 || std_utf8_stream_status(s)!=1 || std_utf8_stream_offset(s)!=n ?
    (iterate(lsm_clear_step,n+1,0,map)&0) :
  1+(buf_set_u64(map,n*8,buf_u64(s,96)*131072+buf_u64(s,104))&0);
/// Return packed coordinate for a strict scalar/line-break boundary.
fn lsm_at(map:int,n:int,byte:int)->int =
  map<=0 || n<0 || n>65536 || byte<0 || byte>n ? -1 : buf_u64(map,byte*8);
/// Locate one exact packed coordinate with no clamping or surrogate splitting.
fn lsm_inverse_step(found:int,i:int,map:int,wanted:int)->int =
  found>=0 ? found : buf_u64(map,i*8)==wanted ? i : -1;
/// Inverse LSP mapping; rejects stale/out-of-line/mid-surrogate positions.
fn lsm_offset(map:int,n:int,line:int,ch:int)->int =
  map<=0 || n<0 || n>65536 || line<0 || line>65536 || ch<0 || ch>65536 ? -1 :
  iterate(lsm_inverse_step,n+1,-1,map,line*131072+ch);
/// Resolve a half-open byte span to four exact LSP UTF16 fields.
fn lsm_range(map:int,n:int,lo:int,hi:int,out:int)->int =
  lo<0 || hi<lo || hi>n || out<=0 ? 0 :
  let a=lsm_at(map,n,lo),b=lsm_at(map,n,hi) in a<0 || b<0 ? 0 :
  let w=buf_set_u64(out,0,a/131072)+buf_set_u64(out,8,a%131072)+buf_set_u64(out,16,b/131072)+buf_set_u64(out,24,b%131072) in
  1+(w&0);
/// Validate raw UTF8 chunks without constructing a coordinate map.
effect(mmap) fn lsm_validate_step(ok:int,i:int,src:int,s:int)->int =
  ok==0 ? 0 : std_utf8_stream_feed(s,src+i,1,s+64,1)==1 && std_utf8_stream_status(s)==0 ? 1 : 0;
/// Require complete scalar sequences for URI and replacement text.
effect(mmap) fn lsm_validate_utf8(src:int,n:int,s:int)->int =
  src<=0 || s<=0 || n<0 || n>65536 ? 0 :
  let init=std_utf8_stream_init(s) in
  let ok=iterate(lsm_validate_step,n,1+(init&0),src,s) in
  let end=std_utf8_stream_finish(s) in ok==1 && end==0 && std_utf8_stream_status(s)==1 ? 1 : 0;
