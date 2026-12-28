// Validate bounded UTF-8 input and aggregate scalar receipts; no I/O.
// Scratch [0,4097) input, [4160,4224) UTF8 state, [4224,5760) 64 receipts,
// [5760,5848) summary/counters, [5888,5920) binary result, [6144,6400) display.
import "examples/pure-gs/local_app_bounded_stats.gs"
import "std/unicode_text.gs"

/// Classify a valid scalar using only ASCII space, tab, LF, CR; invalid=-1.
fn tm_ascii_separator(cp:int)->int =
  cp<0 || cp>1114111 || (cp>=55296 && cp<=57343) ? -1 :
  cp==9 || cp==10 || cp==13 || cp==32 ? 1 : 0;

/// Count LF boundaries plus a final nonempty unterminated segment.
fn tm_line_count(scalars:int,lf:int,last:int)->int =
  scalars<0 || scalars>4096 || lf<0 || lf>scalars ||
  (last!=0 && last!=1) || (last==1 && lf==0) ||
  (scalars>0 && last==0 && lf==scalars) ? -1 :
  lf+(scalars>0 && last==0 ? 1 : 0);

/// Initialize summary bytes, scalars, tokens, LF, separators, max token and state.
effect(mmap) fn tm_init(s:int,n:int)->int =
  let a=buf_set_u64(s,0,n) in let b=buf_set_u64(s,8,0) in
  let c=buf_set_u64(s,16,0) in let d=buf_set_u64(s,24,0) in
  let e=buf_set_u64(s,32,0) in let f=buf_set_u64(s,40,0) in
  let g=buf_set_u64(s,48,0) in let h=buf_set_u64(s,56,0) in
  let j=buf_set_u64(s,64,0) in let k=buf_set_u64(s,72,0) in
  let l=buf_set_u64(s,80,0) in (a+b+c+d+e+f+g+h+j+k+l)&0;

/// Aggregate a complete scalar receipt after checking contiguous byte coverage.
effect(mmap) fn tm_receipt(status:int,i:int,out:int,s:int)->int =
  status!=0 ? status :
  let row=out+i*24 in let cp=buf_u64(row,0) in
  let start=buf_u64(row,8) in let width=buf_u64(row,16) in
  let counted=buf_u64(s,64) in let n=buf_u64(s,0) in
  let sep=tm_ascii_separator(cp) in
  (sep<0 || width<1 || width>4 || start!=counted || start+width>n ||
   std_utf8_scalar_len(cp)!=width) ? 8 :
  let run=buf_u64(s,48) in
  let next_run=sep==1 ? 0 : lab_bounded_add(run,1,4096) in
  let scalars=lab_bounded_add(buf_u64(s,8),1,4096) in
  let tokens=lab_bounded_add(buf_u64(s,16),sep==0 && run==0 ? 1 : 0,4096) in
  let lf=lab_bounded_add(buf_u64(s,24),cp==10 ? 1 : 0,4096) in
  let separators=lab_bounded_add(buf_u64(s,32),sep,4096) in
  let widest=lab_max(buf_u64(s,40),next_run) in
  let received=lab_bounded_add(counted,width,4096) in
  (next_run<0 || scalars<0 || tokens<0 || lf<0 || separators<0 || received<0) ? 8 :
  let a=buf_set_u64(s,8,scalars) in let b=buf_set_u64(s,16,tokens) in
  let c=buf_set_u64(s,24,lf) in let d=buf_set_u64(s,32,separators) in
  let e=buf_set_u64(s,40,widest) in let f=buf_set_u64(s,48,next_run) in
  let g=buf_set_u64(s,56,cp==10 ? 1 : 0) in let h=buf_set_u64(s,64,received) in
  (a+b+c+d+e+f+g+h)&0;

/// Process one <=64-byte chunk; parser failure rejects without a summary.
effect(mmap) fn tm_chunk(status:int,i:int,p:int,n:int)->int =
  status!=0 ? status :
  let c=p+4160 in let out=p+4224 in let start=i*64 in
  let len=n-start<64 ? n-start : 64 in
  let got=std_utf8_stream_feed(c,p+start,len,out,64) in
  let st=std_utf8_stream_status(c+(got&0)) in
  st==-1 || st==-2 ? 2 :
  let nr=std_utf8_stream_last_scalars(c) in
  (st!=0 || got!=len || nr<0 || nr>len ||
   std_utf8_stream_offset(c)!=start+len) ? 8 :
  iterate(tm_receipt,nr,0,out,p+5760);

/// Validate all bytes and terminal decoder state before publishing any result.
effect(mmap) fn tm_analyze(p:int,n:int)->int =
  n<0 || n>4096 ? 8 :
  let s=p+5760 in let a=tm_init(s,n) in
  let init=std_utf8_stream_init(p+4160+(a&0)) in
  init!=0 ? 8 :
  let r=iterate(tm_chunk,(n+63)/64,0,p,n) in
  r!=0 ? r :
  let done=std_utf8_stream_finish(p+4160) in
  done==-1 || done==-2 ? 2 :
  (done!=0 || std_utf8_stream_status(p+4160)!=1 ||
   std_utf8_stream_offset(p+4160)!=n || buf_u64(s,64)!=n) ? 8 :
  let lines=tm_line_count(buf_u64(s,8),buf_u64(s,24),buf_u64(s,56)) in
  lines<0 ? 8 : buf_set_u64(s,24,lines)&0;
