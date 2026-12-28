import "tools/gs-lsp/lsp_stream_sync_barrier.gs"

// Inert local stream fixture conformance. No live stdio server/editor/network.
// Rows pin reader transitions, consumed bytes, cache identity and authority.

/// Read one bounded fixture stream chunk.
effect(read,mmap) fn lsg_read_step(pos:int,i:int,s:int)->int =
  buf_u64(s,16)!=0 ? pos : pos>=65537 ? pos+(buf_set_u64(s,16,2)&0) :
  let fd=buf_u64(s,0),b=buf_u64(s,8),rem=65537-pos in
  let want=rem<4096 ? rem : 4096 in let n=sys_read(fd,b+pos,want) in
  n<0 || n>want ? pos+(buf_set_u64(s,16,2)&0) : n==0 ? pos+(buf_set_u64(s,16,1)&0) : pos+n;
/// Advance through a bounded fixture field until exact delimiter.
fn lsg_find_step(p:int,i:int,b:int,hi:int,d:int)->int =
  p<hi && (buf_byte(b,p)&255)!=d ? p+1 : p;
/// Return exact delimiter or exclusive end.
fn lsg_find(b:int,lo:int,hi:int,d:int)->int = lo<0 || lo>hi ? hi : iterate(lsg_find_step,hi-lo,lo,b,hi,d);
/// Store one exact field start/end pair; require twenty-five columns.
fn lsg_fields_step(pos:int,i:int,b:int,hi:int,t:int)->int =
  pos<0 ? -1 :
  let end=lsg_find(b,pos,hi,9) in
  (i<24 && end>=hi) || (i==24 && end!=hi) ? -1 :
  let a=buf_set_u64(t,i*16,pos)+buf_set_u64(t,i*16+8,end) in end+1+(a&0);
/// Decode one hexadecimal witness byte.
fn lsg_hex_step(ok:int,i:int,b:int,out:int)->int =
  ok==0 ? 0 : let a=ldt_hex(buf_byte(b,i*2)&255),z=ldt_hex(buf_byte(b,i*2+1)&255) in
  a<0 || z<0 ? 0 : 1+(buf_set_byte(out,i,a*16+z)&0);
/// Decode bounded hex or exact empty fixture sentinel.
fn lsg_hex(b:int,lo:int,hi:int,out:int,cap:int)->int =
  hi-lo==7 && buf_byte(b,lo)==64 && buf_byte(b,lo+1)==69 &&
  buf_byte(b,lo+2)==77 && buf_byte(b,lo+3)==80 && buf_byte(b,lo+4)==84 &&
  buf_byte(b,lo+5)==89 && buf_byte(b,lo+6)==64 ? 0 :
  hi<lo || hi-lo>cap*2 || (hi-lo)%2!=0 ? -1 :
  let n=(hi-lo)/2 in iterate(lsg_hex_step,n,1,b+lo,out)==1 ? n : -1;
/// Decode one exact signed fixture integer magnitude digit.
fn lsg_num_step(v:int,i:int,b:int)->int =
  v<0 ? -1 : let x=buf_byte(b,i)&255 in x<48 || x>57 ? -1 : v*10+x-48;
/// Parse one numeric field without implicit coercion.
fn lsg_num(b:int,t:int,i:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8),neg=buf_byte(b,lo)==45 in
  let p=lo+(neg ? 1 : 0) in hi<=p || hi-p>10 ? 9223372036854775807 :
  let v=iterate(lsg_num_step,hi-p,0,b+p) in v<0 ? 9223372036854775807 : neg ? 0-v : v;
/// Decode indexed fixture field into explicit bounded output.
fn lsg_field_hex(b:int,t:int,i:int,out:int,cap:int)->int =
  lsg_hex(b,buf_u64(t,i*16),buf_u64(t,i*16+8),out,cap);
/// Fetch local probe context pointer.
fn lsg_ctx(c:int,i:int)->int = buf_u64(c,i*8);
/// Replay a fixed chunk partition retaining any unconsumed tail after a ready frame.
effect(mmap) fn lsg_feed_step(pos:int,i:int,ctx:int,input:int,n:int,chunk:int,mode:int)->int =
  let r=lsg_ctx(ctx,0),b=lsg_ctx(ctx,2),cache=lsg_ctx(ctx,3),work=lsg_ctx(ctx,4),p=lsg_ctx(ctx,5),f=lsg_ctx(ctx,6) in
  pos>=n || lsr_get(r,1)>=3 || lsb_get(b,2)!=0 || lsg_ctx(ctx,10)!=0 ? pos :
  let rem=chunk-pos%chunk,want=n-pos<rem ? n-pos : rem in
  let used=lsb_feed(b,r,input+pos,want) in
  used<0 || used>want ? pos+(buf_set_u64(ctx,80,1)&0) :
  let ready=lsr_get(r,1)==2 in
  let mutation=ready && mode==5 ? buf_set_byte(lsg_ctx(ctx,1),0,88) : 0 in
  let dispatched=ready ? lsb_dispatch(b+(mutation&0),r,p,f,cache,work) : 1 in
  dispatched!=1 && lsb_get(b,2)==0 || used==0 && lsb_get(b,2)==0 && lsr_get(r,1)<3 ?
    pos+(buf_set_u64(ctx,80,1)&0) : pos+used;
/// Execute one inert fixture operation: reset, feed, verify only, finish or ready mutation.
effect(mmap) fn lsg_operation(ctx:int,b:int,t:int)->int =
  let r=lsg_ctx(ctx,0),bar=lsg_ctx(ctx,2),cache=lsg_ctx(ctx,3),input=lsg_ctx(ctx,8) in
  let mode=lsg_num(b,t,2),session=lsg_num(b,t,3),chunk=lsg_num(b,t,4),cons=lsg_num(b,t,6),finish=lsg_num(b,t,7) in
  let n=lsg_field_hex(b,t,5,input,65536) in n<0 ? 0 :
  mode==3 ?
    (n!=0 || cons!=0 || finish!= -1 ? 0 :
     let a=lsc_init(cache,session) in let x=lsr_init(r,lsg_ctx(ctx,1)) in let y=lsb_init(bar,cache,session) in
     a+x+y==0 ? 1 : 0) :
  mode==1 ? (n==0 && cons==0 && finish== -1 ? 1 : 0) :
  mode==6 ? (n==0 && cons==0 && finish== -1 && lsb_init(bar,cache,session)==1 ? 1 : 0) :
  mode==2 ? (n==0 && cons==0 && lsb_finish(bar,r)==finish ? 1 : 0) :
  (mode!=0 && mode!=5) || n<=0 || chunk<=0 || chunk>65536 || finish!= -1 ? 0 :
  let z=buf_set_u64(ctx,80,0) in let used=iterate(lsg_feed_step,n+2,0,ctx+(z&0),input,n,chunk,mode) in
  used==cons && lsg_ctx(ctx,10)==0 ? 1 : 0;
/// Verify exact reader progression and barrier outcomes, independently of cache.
fn lsg_reader_check(ctx:int,b:int,t:int)->int =
  let r=lsg_ctx(ctx,0),bar=lsg_ctx(ctx,2),cache=lsg_ctx(ctx,3) in
  lsc_get(cache,2)==lsg_num(b,t,3) && lsb_get(bar,0)==lsg_num(b,t,3) &&
    lsr_get(r,1)==lsg_num(b,t,8) && lsr_get(r,5)==lsg_num(b,t,9) &&
    lsr_get(r,6)==lsg_num(b,t,10) && lsr_get(r,7)==lsg_num(b,t,11) &&
    lsb_get(bar,1)==lsg_num(b,t,12) && lsb_get(bar,2)==lsg_num(b,t,13) &&
    lsb_get(bar,4)==lsg_num(b,t,14) && lsb_get(bar,5)==lsg_num(b,t,15) &&
    lsb_get(bar,6)==lsg_num(b,t,16) ? 1 : 0;
/// Verify raw preserved cache bytes and exact authority ticket (never trust raw state alone).
effect(mmap) fn lsg_snapshot(ctx:int,b:int,t:int)->int =
  let cache=lsg_ctx(ctx,3),bar=lsg_ctx(ctx,2),uri=t+512,digest=t+2048,actual=t+2080 in
  let u=lsg_field_hex(b,t,17,uri,1024),hn=lsg_field_hex(b,t,24,digest,32) in
  let state=lsg_num(b,t,18),auth=lsg_num(b,t,19),v=lsg_num(b,t,20),obs=lsg_num(b,t,21),epoch=lsg_num(b,t,22),n=lsg_num(b,t,23) in
  u<=0 ? 0 : let idx=lsc_find(cache,uri,u) in
  state==0 ? (idx<0 && auth==0 && hn==0 && v== -1 && obs== -1 && epoch== -1 && n== -1 && lsb_authorized(bar,cache,uri,u)==0 ? 1 : 0) :
  idx<0 || hn!=32 || n<0 || n>65536 || (state!=1 && state!=2) ? 0 :
  let slot=lsc_slot(cache,idx) in
  lsc_get(slot,0)!=state || lsc_get(slot,2)!=v || lsc_get(slot,3)!=obs || lsc_get(slot,4)!=epoch ||
    lsc_get(slot,5)!=n || lsc_equal(slot+64,digest,32)!=1 || s256f_digest_buf(slot+2048,n,actual)!=0 ||
    lsc_equal(actual,digest,32)!=1 ? 0 :
  let session=lsc_get(cache,2),generation=lsb_get(bar,1) in
  (lsb_authorized(bar,cache,uri,u)>0 ? 1 : 0)==auth &&
    lsb_ticket_matches(bar,cache,uri,u,v,epoch,session,generation,digest)==auth &&
    lsb_ticket_matches(bar,cache,uri,u,v,epoch,session+1,generation,digest)==0 &&
    lsb_ticket_matches(bar,cache,uri,u,v,epoch,session,generation-1,digest)==0 ? 1 : 0;
/// Check one exact fixture row through operation, reader metadata and snapshot authority.
effect(mmap) fn lsg_row(ctx:int,b:int,lo:int,hi:int,id:int)->int =
  let t=lsg_ctx(ctx,7) in let end=iterate(lsg_fields_step,25,lo,b,hi,t) in
  end!=hi+1 || lsg_num(b,t,0)!=id ? 0 :
  lsg_operation(ctx,b,t)!=1 || lsg_reader_check(ctx,b,t)!=1 ? 0 : lsg_snapshot(ctx,b,t);
/// Replay all ordered fixture rows and save first failure index.
effect(mmap) fn lsg_rows_step(pos:int,i:int,b:int,n:int,ctx:int)->int =
  let t=lsg_ctx(ctx,7) in
  pos>=n || buf_u64(t,2304)!=0 ? pos :
  let hi=lsg_find(b,pos,n,10) in hi==pos || buf_byte(b,pos)==35 ? hi+1 :
  let id=buf_u64(t,2296) in id>=42 ? pos+(buf_set_u64(t,2304,id+1)&0) :
  let ok=lsg_row(ctx,b,pos,hi,id) in
  let z=buf_set_u64(t,2296,id+1)+buf_set_u64(t,2304,ok==1 ? 0 : id+1) in hi+1+(z&0);


/// Construct two exact inert frames for all fixed chunk sizes and every two-way split.
fn lsg_partition_bytes(b:int)->int = let z=buf_set_u64(b,0,3275364211029339971)+buf_set_u64(b,8,2322283407023695180)+buf_set_u64(b,16,4863178455728655666)+buf_set_u64(b,24,5489171538331856495)+buf_set_u64(b,32,3756066309530938981)+buf_set_u64(b,40,7812748569056446989) in 48+(z&0);
/// Replay one exact reader chunk and verify every ready frame before acknowledging.
effect(mmap) fn lsg_partition_step(pos:int,i:int,r:int,input:int,n:int,chunk:int,split:int,s:int)->int =
  pos>=n || buf_u64(s,0)!=0 ? pos :
  let rem=split>0 ? (pos<split ? split-pos : n-pos) : chunk-pos%chunk in
  let want=n-pos<rem ? n-pos : rem in
  let used=lsr_feed(r,input+pos,want) in
  used<=0 || used>want || lsr_get(r,1)==3 ? pos+(buf_set_u64(s,0,1)&0) :
  lsr_get(r,1)!=2 ? pos+used :
  let idx=lsr_get(r,6),off=idx==0 ? 0 : 23,expected=idx==0 ? 23 : 25 in
  idx>1 || lsr_get(r,8)!=expected || lsr_ready_valid(r)!=1 ||
    iterate(lsr_eq_step,expected,1,input+off,lsr_get(r,0))!=1 || lsr_finish(r)!=34 ?
      pos+(buf_set_u64(s,0,1)&0) :
  let ack=lsr_ack(r) in ack!=0 ? pos+(buf_set_u64(s,0,1)&0) : pos+used;
/// Replay a chosen segmentation, proving exact prefix/tail and clean EOF.
effect(mmap) fn lsg_partition_replay(r:int,out:int,input:int,chunk:int,split:int,s:int)->int =
  let init=lsr_init(r,out) in let clear=buf_set_u64(s,0,0) in
  let n=iterate(lsg_partition_step,50,0,r+((init+clear)&0),input,48,chunk,split,s) in
  n==48 && buf_u64(s,0)==0 && lsr_get(r,6)==2 && lsr_get(r,7)==48 &&
    lsr_get(r,1)==0 && lsr_finish(r)==0 && lsr_get(r,1)==4 ? 1 : 0;
/// Exercise every fixed chunk length one through the complete stream length.
effect(mmap) fn lsg_fixed_step(ok:int,i:int,r:int,out:int,input:int,s:int)->int =
  ok!=0 && lsg_partition_replay(r,out,input,i+1,0,s)==1 ? 1 : 0;
/// Exercise every possible nonempty two-chunk split point.
effect(mmap) fn lsg_split_step(ok:int,i:int,r:int,out:int,input:int,s:int)->int =
  ok!=0 && lsg_partition_replay(r,out,input,48,i+1,s)==1 ? 1 : 0;
/// Verify all 95 deterministic partition witnesses across headers, bodies and tails.
effect(mmap) fn lsg_partitions(r:int,out:int,input:int,s:int)->int =
  let n=lsg_partition_bytes(input) in
  n==48 && iterate(lsg_fixed_step,48,1,r,out,input,s)==1 &&
    iterate(lsg_split_step,47,1,r,out,input,s)==1 ? 1 : 0;
/// Fill exact inert capacity witness bytes.
fn lsg_fill_step(acc:int,i:int,b:int,v:int)->int = acc+(buf_set_byte(b,i,v)&0);
/// Build a header of exactly requested length, with valid decimal and OWS padding.
fn lsg_header_limit(b:int,h:int)->int =
  let p=buf_set_u64(b,0,3275364211029339971)+buf_set_u64(b,8,2322283407023695180)+buf_set_u64(b,16,50) in
  let fill=iterate(lsg_fill_step,h-21,0,b+17,32) in
  let z=buf_set_byte(b,h-4,13)+buf_set_byte(b,h-3,10)+buf_set_byte(b,h-2,13)+buf_set_byte(b,h-1,10)+
    buf_set_byte(b,h,123)+buf_set_byte(b,h+1,125) in h+2+((p+fill+z)&0);
/// Construct maximum declared body header and its inert one-MiB content.
fn lsg_max_body(b:int)->int =
  let p=buf_set_u64(b,0,3275364211029339971)+buf_set_u64(b,8,2322283407023695180)+buf_set_u64(b,16,952009072951177265)+buf_set_u64(b,24,658698) in let z=iterate(lsg_fill_step,1048576,0,b+27,120) in 1048603+((p+z)&0);
/// Store independent complete-frame SHA256 for the exact one-MiB witness.
fn lsg_max_digest(b:int)->int = buf_set_u64(b,0,3360213147965190625)+buf_set_u64(b,8,7055791167092115805)+buf_set_u64(b,16,9198802273590082968)+buf_set_u64(b,24,6500442771610052357);
/// Consume maximum-size inert body chunks without retaining any external input pointer.
effect(mmap) fn lsg_bulk_step(pos:int,i:int,r:int,input:int,n:int)->int =
  pos>=n || lsr_get(r,1)>=2 ? pos : let want=n-pos<65536 ? n-pos : 65536 in
  let used=lsr_feed(r,input+pos,want) in used<0 ? pos : pos+used;
/// Verify exact header/body capacity, overbound terminal behavior and invalid chunk API.
effect(mmap) fn lsg_capacity(r:int,out:int,s:int)->int =
  let input=sys_mmap_rw(1049600) in input<=0 ? 0 :
  let init=lsr_init(r,out) in let invalid=lsr_feed(r+(init&0),input,65537) in
  invalid!= -1 || lsr_get(r,1)!=0 || lsr_get(r,7)!=0 ? 0 :
  let n=lsg_header_limit(input,1024) in let a=lsr_feed(r,input,n) in
  a!=n || lsr_get(r,1)!=2 || lsr_get(r,2)!=1024 || lsr_get(r,8)!=1026 || lsr_ready_valid(r)!=1 ||
    lsr_ack(r)!=0 || lsr_finish(r)!=0 ? 0 :
  let reset=lsr_init(r,out) in let h=lsg_header_limit(input+(reset&0),1025) in let b=lsr_feed(r,input,h) in
  b!=1024 || lsr_get(r,1)!=3 || lsr_get(r,5)!=33 || lsr_feed(r,input,1)!=0 ? 0 :
  let next=lsr_init(r,out) in let big=lsg_max_body(input+(next&0)) in
  let used=iterate(lsg_bulk_step,32,0,r,input,big) in let d=lsg_max_digest(s) in
  used!=big || lsr_get(r,1)!=2 || lsr_get(r,8)!=big || lsr_ready_valid(r)!=1 ||
    iterate(lsr_eq_step,32,1,r+128,s+(d&0))!=1 || lsr_ack(r)!=0 || lsr_finish(r)!=0 ? 0 :
  let clear=lsr_init(r,out) in let z=buf_set_u64(input,0,3275364211029339971)+buf_set_u64(input,8,2322283407023695180)+buf_set_u64(input,16,952290547927887921)+buf_set_u64(input,24,658698) in
  let last=lsr_feed(r+(clear&0),input,27+(z&0)) in
  last==27 && lsr_get(r,1)==3 && lsr_get(r,5)==33 && lsr_feed(r,input,1)==0 ? 1 : 0;
/// Run exact inert stream fixtures, partition replay and reader capacity witnesses.
effect(openat,read,close,mmap,write,exit_group) fn main()->int =
  cli_argc()!=2 ? sys_exit(201) :
  let r=sys_mmap_rw(4096),out=sys_mmap_rw(1049600),bar=sys_mmap_rw(4096),c=sys_mmap_rw(lsc_cache_bytes()),w=sys_mmap_rw(lsc_work_bytes()) in
  let p=sys_mmap_rw(98304),f=sys_mmap_rw(4096),tmp=sys_mmap_rw(4096),chunk=sys_mmap_rw(65536),ctx=sys_mmap_rw(4096) in
  let input=sys_mmap_rw(65537),rs=sys_mmap_rw(4096),s=sys_mmap_rw(4096) in
  r<=0 || out<=0 || bar<=0 || c<=0 || w<=0 || p<=0 || f<=0 || tmp<=0 || chunk<=0 || ctx<=0 ||
    input<=0 || rs<=0 || s<=0 ? sys_exit(201) :
  let fd=sys_openat(0-100,cli_argv_ptr(1),655360,0) in fd<0 ? sys_exit(201) :
  let z=buf_set_u64(rs,0,fd)+buf_set_u64(rs,8,input)+buf_set_u64(rs,16,0) in
  let n=iterate(lsg_read_step,256,0+(z&0),rs) in let closed=sys_close(fd) in
  n>65536 || buf_u64(rs,16)!=1 || closed!=0 ? sys_exit(201) :
  let a=buf_set_u64(ctx,0,r)+buf_set_u64(ctx,8,out)+buf_set_u64(ctx,16,bar)+buf_set_u64(ctx,24,c)+
    buf_set_u64(ctx,32,w)+buf_set_u64(ctx,40,p)+buf_set_u64(ctx,48,f)+buf_set_u64(ctx,56,tmp)+buf_set_u64(ctx,64,chunk) in
  let pos=iterate(lsg_rows_step,128,0,input,n,ctx+(a&0)) in
  buf_u64(tmp,2304)!=0 ? sys_exit(20+buf_u64(tmp,2304)) :
  pos<n || buf_u64(tmp,2296)!=42 ? sys_exit(11) :
  lsg_partitions(r,out,chunk,s)!=1 ? sys_exit(12) :
  lsg_capacity(r,out,s)!=1 ? sys_exit(13) :
  let marker=sys_write(1,"GS_LSP_STREAM_TRUST=PASS_ROWS42_PARTITIONS95_BOUNDS_TERMINAL_AUTHORITY\n",71) in sys_exit(marker==71 ? 0 : 201);
