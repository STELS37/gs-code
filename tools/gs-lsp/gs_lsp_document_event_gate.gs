import "tools/gs-lsp/lsp_document_event_dispatch.gs"

// Local exact frame fixture replay; no live server/editor/network access.
// Each row contains an independent expected framing/typed/cache status and
// raw committed snapshot identity. All state changes are caller-owned memory.

/// Read the next bounded fixture stream chunk.
effect(read,mmap) fn ldg_read_step(pos:int,i:int,s:int)->int =
  buf_u64(s,16)!=0 ? pos : pos>=131073 ? pos+(buf_set_u64(s,16,2)&0) :
  let fd=buf_u64(s,0),b=buf_u64(s,8),rem=131073-pos in
  let want=rem<4096 ? rem : 4096 in let n=sys_read(fd,b+pos,want) in
  n<0 || n>want ? pos+(buf_set_u64(s,16,2)&0) : n==0 ? pos+(buf_set_u64(s,16,1)&0) : pos+n;
/// Find one exact fixture delimiter in a bounded field.
fn ldg_find_step(p:int,i:int,b:int,hi:int,d:int)->int =
  p<hi && (buf_byte(b,p)&255)!=d ? p+1 : p;
/// Return field boundary or exclusive slice end.
fn ldg_find(b:int,lo:int,hi:int,d:int)->int = lo<0 || lo>hi ? hi : iterate(ldg_find_step,hi-lo,lo,b,hi,d);
/// Save one field start/end pair; require exactly thirteen columns.
fn ldg_fields_step(pos:int,i:int,b:int,hi:int,t:int)->int =
  pos<0 ? -1 :
  let end=ldg_find(b,pos,hi,9) in
  (i<12 && end>=hi) || (i==12 && end!=hi) ? -1 :
  let a=buf_set_u64(t,i*16,pos)+buf_set_u64(t,i*16+8,end) in end+1+(a&0);
/// Decode one exact hexadecimal fixture byte.
fn ldg_hex_step(ok:int,i:int,b:int,out:int)->int =
  ok==0 ? 0 : let a=ldt_hex(buf_byte(b,i*2)&255),z=ldt_hex(buf_byte(b,i*2+1)&255) in
  a<0 || z<0 ? 0 : 1+(buf_set_byte(out,i,a*16+z)&0);
/// Decode a bounded hex fixture or explicit empty sentinel.
fn ldg_hex(b:int,lo:int,hi:int,out:int,cap:int)->int =
  hi-lo==7 && buf_byte(b,lo)==64 && buf_byte(b,lo+1)==69 &&
  buf_byte(b,lo+2)==77 && buf_byte(b,lo+3)==80 && buf_byte(b,lo+4)==84 &&
  buf_byte(b,lo+5)==89 && buf_byte(b,lo+6)==64 ? 0 :
  hi<lo || hi-lo>cap*2 || (hi-lo)%2!=0 ? -1 :
  let n=(hi-lo)/2 in iterate(ldg_hex_step,n,1,b+lo,out)==1 ? n : -1;
/// Decode exact decimal expected fixture status or identity value.
fn ldg_num_step(v:int,i:int,b:int)->int =
  v<0 ? -1 : let x=buf_byte(b,i)&255 in x<48 || x>57 ? -1 : v*10+x-48;
/// Parse a bounded signed decimal field with distinct invalid sentinel.
fn ldg_num(b:int,t:int,i:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8),neg=buf_byte(b,lo)==45 in
  let p=lo+(neg ? 1 : 0) in hi<=p || hi-p>10 ? 9223372036854775807 :
  let v=iterate(ldg_num_step,hi-p,0,b+p) in v<0 ? 9223372036854775807 : neg ? 0-v : v;
/// Decode one indexed fixture field into an explicit caller-owned buffer.
fn ldg_field_hex(b:int,t:int,i:int,out:int,cap:int)->int =
  ldg_hex(b,buf_u64(t,i*16),buf_u64(t,i*16+8),out,cap);
/// Fetch one local probe context pointer or saved metadata word.
fn ldg_ctx(c:int,i:int)->int = buf_u64(c,i*8);
/// Verify complete raw snapshot identity against independent expected SHA.
effect(mmap) fn ldg_snapshot(ctx:int,b:int,t:int,id:int)->int =
  let cache=ldg_ctx(ctx,0),uri=t+256,digest=t+2048,actual=t+2080 in
  let u=ldg_field_hex(b,t,6,uri,1024),hn=ldg_field_hex(b,t,12,digest,32) in
  let state=ldg_num(b,t,7),v=ldg_num(b,t,8),obs=ldg_num(b,t,9),epoch=ldg_num(b,t,10),n=ldg_num(b,t,11) in
  u<=0 ? 0 :
  let idx=lsc_find(cache,uri,u) in
  state==0 ?
    (idx<0 && hn==0 && v== -1 && obs== -1 && epoch== -1 && n== -1 && lsc_trusted(cache,uri,u)==0 ? 1 : 0) :
  idx<0 || hn!=32 || n<0 || n>65536 || (state!=1 && state!=2) ? 0 :
  let slot=lsc_slot(cache,idx) in
  lsc_get(slot,0)!=state || lsc_get(slot,2)!=v || lsc_get(slot,3)!=obs || lsc_get(slot,4)!=epoch ||
    lsc_get(slot,5)!=n || lsc_equal(slot+64,digest,32)!=1 || s256f_digest_buf(slot+2048,n,actual)!=0 ||
    lsc_equal(actual,digest,32)!=1 ? 0 :
  let trust=state==1 ? 1 : 0 in
  lsc_ticket_matches(cache,uri,u,v,epoch,lsc_get(cache,2),digest)!=trust ||
    (lsc_trusted(cache,uri,u)>0 ? 1 : 0)!=trust ? 0 :
  id>=2 ? 1 : u>128 ? 0 :
  let meta=ctx+256+id*256 in
  let z=buf_copy(meta+64,uri,u)+buf_copy(meta+192,digest,32)+
    buf_set_u64(meta,0,u)+buf_set_u64(meta,8,v)+buf_set_u64(meta,16,epoch)+buf_set_u64(meta,24,n) in 1+(z&0);
/// Save first two exact frames for a separate concatenated-stream witness.
fn ldg_save_stream(ctx:int,id:int,frame:int,n:int)->int =
  id>=2 ? 1 :
  let s=ldg_ctx(ctx,6),prev=ldg_ctx(ctx,7) in
  n<0 || prev+n>65536 ? 0 :
  let z=buf_copy(s+prev,frame,n)+buf_set_u64(ctx,56,prev+n) in
  let a=id==0 ? buf_set_u64(ctx,64,n) : 0 in 1+((z+a)&0);
/// Parse/apply one exact local frame and prove the ready token cannot be replayed.
effect(mmap) fn ldg_event(ctx:int,b:int,t:int,id:int)->int =
  let parser=ldg_ctx(ctx,2),frame=ldg_ctx(ctx,3),buf=ldg_ctx(ctx,4),cache=ldg_ctx(ctx,0),work=ldg_ctx(ctx,1) in
  let f=ldg_num(b,t,3),p=ldg_num(b,t,4),a=ldg_num(b,t,5),n=ldg_field_hex(b,t,2,buf,65536) in
  n<0 ? 0 :
  n==0 ? (f== -1 && p== -1 && a== -1 ? 1 : 0) :
  let saved=ldg_save_stream(ctx,id,buf,n) in saved!=1 ? 0 :
  let rc=lre_parse_single(parser+(saved&0),frame,buf,n) in
  f!=0 ?
    (rc==f && p== -1 && a== -1 && lrp_apply(parser,cache,work)==1 ? 1 : 0) :
  p!=0 ?
    (rc==p && a== -1 && lrp_apply(parser,cache,work)==1 ? 1 : 0) :
  rc!=0 ? 0 :
  let applied=lrp_apply(parser,cache,work) in
  applied==a && lrp_apply(parser,cache,work)==1 ? 1 : 0;
/// Parse one exact fixture row and verify event outcome plus committed snapshot.
effect(mmap) fn ldg_row(ctx:int,b:int,lo:int,hi:int,id:int)->int =
  let t=ldg_ctx(ctx,5) in let end=iterate(ldg_fields_step,13,lo,b,hi,t) in
  end!=hi+1 || ldg_num(b,t,0)!=id ? 0 :
  ldg_event(ctx,b,t,id)!=1 ? 0 : ldg_snapshot(ctx,b,t,id);
/// Replay all ordered rows; record first failing index and total count.
effect(mmap) fn ldg_rows_step(pos:int,i:int,b:int,n:int,ctx:int)->int =
  let t=ldg_ctx(ctx,5) in
  pos>=n || buf_u64(t,2304)!=0 ? pos :
  let hi=ldg_find(b,pos,n,10) in hi==pos || buf_byte(b,pos)==35 ? hi+1 :
  let id=buf_u64(t,2296) in id>=58 ? pos+(buf_set_u64(t,2304,id+1)&0) :
  let ok=ldg_row(ctx,b,pos,hi,id) in
  let z=buf_set_u64(t,2296,id+1)+buf_set_u64(t,2304,ok==1 ? 0 : id+1) in hi+1+(z&0);
/// Verify one initial snapshot after exact concatenated streamed frame replay.
fn ldg_stream_snapshot(ctx:int,id:int)->int =
  let cache=ldg_ctx(ctx,0),meta=ctx+256+id*256,u=buf_u64(meta,0),v=buf_u64(meta,8),epoch=buf_u64(meta,16),n=buf_u64(meta,24) in
  let slot=lsc_trusted(cache,meta+64,u) in
  slot>0 && lsc_get(slot,2)==v && lsc_get(slot,4)==epoch && lsc_get(slot,5)==n &&
    lsc_equal(slot+64,meta+192,32)==1 && lsc_ticket_matches(cache,meta+64,u,v,epoch,778,meta+192)==1 ? 1 : 0;
/// Verify exact next-frame byte offsets and two independent opens from a local stream.
effect(mmap) fn ldg_stream(ctx:int)->int =
  let cache=ldg_ctx(ctx,0),work=ldg_ctx(ctx,1),parser=ldg_ctx(ctx,2),frame=ldg_ctx(ctx,3),b=ldg_ctx(ctx,6),n=ldg_ctx(ctx,7),first=ldg_ctx(ctx,8) in
  let init=lsc_init(cache,778) in let a=lre_parse_next(parser+(init&0),frame,b,n,0) in
  a!=0 || lrf_get(frame,2)!=first ? 0 :
  let x=lrp_apply(parser,cache,work) in x!=0 ? 0 :
  let y=lre_parse_next(parser,frame,b,n,first) in
  y!=0 || lrf_get(frame,2)!=n ? 0 :
  let z=lrp_apply(parser,cache,work) in
  z!=0 || ldg_stream_snapshot(ctx,0)!=1 || ldg_stream_snapshot(ctx,1)!=1 ? 0 :
  let reset=lsc_init(cache,779) in let replay=lre_parse_next(parser+(reset&0),frame,b,n,0) in
  replay!=0 ? 0 :
  let body=lrf_get(frame,0),old=buf_byte(body,0) in
  let mutate=buf_set_byte(body,0,91) in let rejected=lrp_apply(parser+(mutate&0),cache,work) in
  let restore=buf_set_byte(body,0,old) in
  rejected==1 && lrp_get(parser,3)==7 && lsc_find(cache,ctx+320+(restore&0),buf_u64(ctx+256,0))<0 ? 1 : 0;
/// Execute local framed-event fixture replay and exact cache identity proof.
effect(openat,read,close,mmap,write,exit_group) fn main()->int =
  cli_argc()!=2 ? sys_exit(201) :
  let c=sys_mmap_rw(lsc_cache_bytes()),w=sys_mmap_rw(lsc_work_bytes()),p=sys_mmap_rw(98304),f=sys_mmap_rw(4096) in
  let buf=sys_mmap_rw(65536),tmp=sys_mmap_rw(4096),stream=sys_mmap_rw(65536),ctx=sys_mmap_rw(4096) in
  let input=sys_mmap_rw(131073),rs=sys_mmap_rw(4096) in
  c<=0 || w<=0 || p<=0 || f<=0 || buf<=0 || tmp<=0 || stream<=0 || ctx<=0 || input<=0 || rs<=0 ? sys_exit(201) :
  let fd=sys_openat(0-100,cli_argv_ptr(1),655360,0) in fd<0 ? sys_exit(201) :
  let z=buf_set_u64(rs,0,fd)+buf_set_u64(rs,8,input)+buf_set_u64(rs,16,0) in
  let n=iterate(ldg_read_step,512,0+(z&0),rs) in let closed=sys_close(fd) in
  n>131072 || buf_u64(rs,16)!=1 || closed!=0 ? sys_exit(201) :
  let init=lsc_init(c,777) in let a=buf_set_u64(ctx,0,c)+buf_set_u64(ctx,8,w)+buf_set_u64(ctx,16,p)+buf_set_u64(ctx,24,f)+
    buf_set_u64(ctx,32,buf)+buf_set_u64(ctx,40,tmp)+buf_set_u64(ctx,48,stream) in
  let pos=iterate(ldg_rows_step,128,0,input,n,ctx+((init+a)&0)) in
  buf_u64(tmp,2304)!=0 ? sys_exit(20+buf_u64(tmp,2304)) :
  pos<n || buf_u64(tmp,2296)!=58 ? sys_exit(11) :
  ldg_stream(ctx)!=1 ? sys_exit(12) :
  let out=sys_write(1,"GS_LSP_DOCUMENT_EVENT=PASS_FRAME58_TYPED_ATOMIC_SNAPSHOT_STREAM_REPLAY\n",71) in sys_exit(out==71 ? 0 : 201);
