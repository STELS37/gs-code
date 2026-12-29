// Small reading-entry reducer: duplicates are counted as entries, distinct days separately.
import "examples/pure-gs/local_reading_log_parse.gs"
import "examples/pure-gs/local_app_bounded_stats.gs"

/// Reset the bounded summary: entries,total,earliest,latest,max,distinct,offset,version,flags.
effect(mmap) fn rl_init(s:int)->int =
  let a=buf_set_u64(s,0,0) in let b=buf_set_u64(s,8,0) in let c=buf_set_u64(s,16,0) in
  let d=buf_set_u64(s,24,0) in let e=buf_set_u64(s,32,0) in let f=buf_set_u64(s,40,0) in
  let g=buf_set_u64(s,48,0) in let h=buf_set_u64(s,56,0) in let j=buf_set_u64(s,64,0) in
  (a+b+c+d+e+f+g+h+j)&0;

/// Scan an initialized prefix of day-key storage; retain 1 after the first exact match.
effect(mmap) fn rl_seen_step(found:int,i:int,keys:int,key:int)->int =
  found==1 || buf_u64(keys,i*8)==key ? 1 : 0;

/// Add a validated row to the caller-owned bounded state, storing each distinct civil day once.
effect(mmap) fn rl_accept(s:int,keys:int,key:int,minutes:int,consumed:int)->int =
  let count=buf_u64(s,0) in let total=buf_u64(s,8) in
  let earliest=buf_u64(s,16) in let latest=buf_u64(s,24) in
  let largest=buf_u64(s,32) in let distinct=buf_u64(s,40) in let off=buf_u64(s,48) in
  (count>=64 || distinct>count) ? 4 :
  let ncount=lab_bounded_add(count,1,64) in let nsum=lab_bounded_add(total,minutes,92160) in
  let have=iterate(rl_seen_step,distinct,0,keys,key) in
  let nd=lab_bounded_add(distinct,have==1 ? 0 : 1,64) in
  (ncount<0 || nsum<0 || nd<0) ? 8 :
  let w=have==1 ? 0 : buf_set_u64(keys,distinct*8,key) in
  let a=buf_set_u64(s+(w&0),0,ncount) in let b=buf_set_u64(s,8,nsum) in
  let c=buf_set_u64(s,16,count==0 || key<earliest ? key : earliest) in
  let d=buf_set_u64(s,24,lab_max(latest,key)) in let e=buf_set_u64(s,32,lab_max(largest,minutes)) in
  let f=buf_set_u64(s,40,nd) in let g=buf_set_u64(s,48,off+consumed) in
  (a+b+c+d+e+f+g)&0;

/// Advance the next bounded row, preserving first error and row cap precedence.
effect(mmap) fn rl_row_step(status:int,i:int,p:int,n:int)->int =
  status!=0 ? status :
  let s=p+2176 in let off=buf_u64(s,48) in off>=n ? 0 :
  buf_u64(s,0)>=64 ? 4 :
  let span=rl_row_span(p+off,n-off) in span<0 ? 2 :
  let width=span/32 in let consumed=span%32 in
  (consumed<1 || consumed>n-off || width>consumed) ? 8 :
  let row=rl_parse_row(p+off,width) in row==-2 ? 2 : row==-4 ? 4 : row<0 ? 8 :
  rl_accept(s,p+2304,row/2048,row%2048,consumed);

/// Analyze complete bounded input; never publish partial rows or summary.
effect(mmap) fn rl_analyze(p:int,n:int)->int =
  n<0 || n>2048 ? 8 :
  let s=p+2176 in let z=rl_init(s) in
  let result=iterate(rl_row_step,65,0,p+(z&0),n) in
  result!=0 ? result : buf_u64(s,48)==n ? 0 : 8;
