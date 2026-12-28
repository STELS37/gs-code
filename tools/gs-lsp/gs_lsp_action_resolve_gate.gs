import "tools/gs-lsp/lsp_snapshot_action_resolve.gs"

// Exact local action candidate/receipt fixture replay; no source writes.
// Independent expected candidate bytes, raw SHA and canonical edit receipt SHA.

/// Read a complete bounded fixture stream.
effect(read,mmap) fn lag_read_step(pos:int,i:int,s:int)->int =
  buf_u64(s,16)!=0 ? pos : pos>=131073 ? pos+(buf_set_u64(s,16,2)&0) :
  let fd=buf_u64(s,0),b=buf_u64(s,8),rem=131073-pos in
  let want=rem<4096 ? rem : 4096 in let n=sys_read(fd,b+pos,want) in
  n<0 || n>want ? pos+(buf_set_u64(s,16,2)&0) : n==0 ? pos+(buf_set_u64(s,16,1)&0) : pos+n;
/// Find one exact delimiter in a bounded fixture field.
fn lag_find_step(p:int,i:int,b:int,hi:int,d:int)->int =
  p<hi && (buf_byte(b,p)&255)!=d ? p+1 : p;
/// Return delimiter or exclusive end of fixture field.
fn lag_find(b:int,lo:int,hi:int,d:int)->int = lo<0 || lo>hi ? hi : iterate(lag_find_step,hi-lo,lo,b,hi,d);
/// Record exact field spans for a fifteen-column fixture row.
fn lag_fields_step(pos:int,i:int,b:int,hi:int,t:int)->int =
  pos<0 ? -1 :
  let end=lag_find(b,pos,hi,9) in
  (i<14 && end>=hi) || (i==14 && end!=hi) ? -1 :
  let a=buf_set_u64(t,i*16,pos)+buf_set_u64(t,i*16+8,end) in end+1+(a&0);
/// Decode one complete hexadecimal fixture byte.
fn lag_hex_step(ok:int,i:int,b:int,out:int)->int =
  ok==0 ? 0 : let a=ldt_hex(buf_byte(b,i*2)&255),z=ldt_hex(buf_byte(b,i*2+1)&255) in
  a<0 || z<0 ? 0 : 1+(buf_set_byte(out,i,a*16+z)&0);
/// Decode bounded hex or explicit empty sentinel.
fn lag_hex(b:int,lo:int,hi:int,out:int,cap:int)->int =
  hi-lo==7 && buf_byte(b,lo)==64 && buf_byte(b,lo+1)==69 &&
  buf_byte(b,lo+2)==77 && buf_byte(b,lo+3)==80 && buf_byte(b,lo+4)==84 &&
  buf_byte(b,lo+5)==89 && buf_byte(b,lo+6)==64 ? 0 :
  hi<lo || hi-lo>cap*2 || (hi-lo)%2!=0 ? -1 :
  let n=(hi-lo)/2 in iterate(lag_hex_step,n,1,b+lo,out)==1 ? n : -1;
/// Parse exact expected decimal fixture integer.
fn lag_num_step(v:int,i:int,b:int)->int =
  v<0 ? -1 : let x=buf_byte(b,i)&255 in x<48 || x>57 ? -1 : v*10+x-48;
/// Decode one bounded signed fixture field with invalid sentinel.
fn lag_num(b:int,t:int,i:int)->int =
  let lo=buf_u64(t,i*16),hi=buf_u64(t,i*16+8),neg=buf_byte(b,lo)==45 in
  let p=lo+(neg ? 1 : 0) in hi<=p || hi-p>10 ? 9223372036854775807 :
  let v=iterate(lag_num_step,hi-p,0,b+p) in v<0 ? 9223372036854775807 : neg ? 0-v : v;
/// Decode indexed fixture field into bounded caller-owned memory.
fn lag_field_hex(b:int,t:int,i:int,out:int,cap:int)->int =
  lag_hex(b,buf_u64(t,i*16),buf_u64(t,i*16+8),out,cap);
/// Read one local probe context pointer.
fn lag_ctx(c:int,i:int)->int = buf_u64(c,i*8);
/// Verify exact raw cache source remains unchanged after preview/resolve.
effect(mmap) fn lag_raw_check(ctx:int,uri:int,n:int,digest:int)->int =
  let cache=lag_ctx(ctx,0),slot=lsc_trusted(cache,uri,12),s=lag_ctx(ctx,10)+640 in
  slot>0 && lsc_get(slot,5)==n && lsc_equal(slot+64,digest,32)==1 &&
    s256f_digest_buf(slot+2048,n,s)==0 && lsc_equal(s,digest,32)==1 ? 1 : 0;
/// Open one exact fixture source into a fresh isolated authoritative cache session.
effect(mmap) fn lag_open(ctx:int,uri:int,v:int,token:int,n:int)->int =
  let c=lag_ctx(ctx,0),bar=lag_ctx(ctx,2),cw=lag_ctx(ctx,1) in
  let rc=lsc_open(c,uri,12,v,token,n,cw) in rc!=0 ? rc : lsb_mark(bar,c,uri,12)==1 ? 0 : 201;
/// Verify that every projected edit row is bounded and receipt-authorized.
effect(mmap) fn lag_edits_step(ok:int,i:int,ctx:int,t:int)->int =
  ok!=0 && lar_preview_edit(lag_ctx(ctx,2),lag_ctx(ctx,0),t,lag_ctx(ctx,3),i)>0 ? 1 : 0;
/// Verify exact candidate ticket and receipt against independent fixture bytes/digests.
effect(mmap) fn lag_candidate_check(ctx:int,t:int,b:int,fields:int,id:int)->int =
  let w=lag_ctx(ctx,3),tmp=lag_ctx(ctx,10),out=lag_ctx(ctx,12),bar=lag_ctx(ctx,2),cache=lag_ctx(ctx,0) in
  let n=lag_num(b,fields,11),count=lag_num(b,fields,10) in
  let decoded=lag_field_hex(b,fields,12,out,65536) in
  let ch=lag_field_hex(b,fields,13,tmp+544,32),eh=lag_field_hex(b,fields,14,tmp+576,32) in
  n<0 || decoded!=n || ch!=32 || eh!=32 || lar_ticket_shape(t)!=1 ||
    lar_get(t,1)!=1000+id || lar_get(t,2)!=1 || lar_get(t,3)!=1 || lar_get(t,4)!=7 ||
    lar_get(t,5)!=lag_num(b,fields,3) || lar_get(t,6)!=n || lar_get(t,7)!=count ||
    lar_get(t,8)!=12 || lar_get(t,15)!=0 || lsc_equal(t+256,lag_ctx(ctx,7),12)!=1 ||
    lsc_equal(t+128,tmp+512,32)!=1 || lsc_equal(t+160,tmp+544,32)!=1 || lsc_equal(t+192,tmp+576,32)!=1 ? 0 :
  let p=lar_preview_candidate(bar,cache,t,w) in
  p<=0 || lsc_equal(p,out,n)!=1 || iterate(lag_edits_step,count,1,ctx,t)!=1 ||
    lar_preview_edit(bar,cache,t,w,count)!=0 ? 0 :
  let resolved=lag_ctx(ctx,5) in let rc=lar_resolve(bar,cache,t,w,resolved) in
  rc!=17 || lar_ticket_equal(t,resolved)!=1 ? 0 :
  let q=lar_preview_candidate(bar,cache,resolved,w) in q>0 && lsc_equal(q,out,n)==1 ? 1 : 0;
/// Replay one exact fixture with no candidate authority on any nonpreview outcome.
effect(mmap) fn lag_row(ctx:int,b:int,lo:int,hi:int,id:int)->int =
  let tmp=lag_ctx(ctx,10),token=lag_ctx(ctx,11),cache=lag_ctx(ctx,0),bar=lag_ctx(ctx,2),w=lag_ctx(ctx,3),t=lag_ctx(ctx,4),sel=lag_ctx(ctx,9) in
  let end=iterate(lag_fields_step,15,lo,b,hi,tmp) in
  end!=hi+1 || lag_num(b,tmp,0)!=id ? 0 :
  let tn=lag_field_hex(b,tmp,2,token,393218) in let hn=lag_field_hex(b,tmp,4,tmp+512,32) in
  tn<2 || hn!=32 ? 0 :
  let x=lsc_init(cache,1000+id) in let init=lsb_init(bar,cache,1000+id+(x&0)) in
  let opened=lag_open(ctx,lag_ctx(ctx,7),7,token,tn) in
  init!=0 || opened!=0 || lag_raw_check(ctx,lag_ctx(ctx,7),lag_num(b,tmp,3),tmp+512)!=1 ? 0 :
  let saved=id==1 ? buf_copy(lag_ctx(ctx,13),token,tn)+buf_set_u64(ctx,152,tn) : 0 in
  let z=buf_set_u64(sel,0,lag_num(b,tmp,5))+buf_set_u64(sel,8,lag_num(b,tmp,6))+
    buf_set_u64(sel,16,lag_num(b,tmp,7))+buf_set_u64(sel,24,lag_num(b,tmp,8)) in
  let rc=lar_offer(bar,cache,lag_ctx(ctx,7),12,7,sel,w,t+((saved+z)&0)) in
  rc!=lag_num(b,tmp,9) ? 0 :
  let ok=rc==17 ? lag_candidate_check(ctx,t,b,tmp,id) :
    (lar_get(t,0)==0 && buf_u64(w+786432,0)==0 && lar_preview_candidate(bar,cache,t,w)==0 &&
      lag_num(b,tmp,10)==0 && lag_num(b,tmp,11)== -1 &&
      lag_field_hex(b,tmp,12,lag_ctx(ctx,12),65536)==0 && lag_field_hex(b,tmp,13,tmp+544,32)==0 &&
      lag_field_hex(b,tmp,14,tmp+576,32)==0 ? 1 : 0) in
  ok==1 && lag_raw_check(ctx,lag_ctx(ctx,7),lag_num(b,tmp,3),tmp+512)==1 ? 1 : 0;
/// Replay all exact fixture rows and store the first failed row index.
effect(mmap) fn lag_rows_step(pos:int,i:int,b:int,n:int,ctx:int)->int =
  let t=lag_ctx(ctx,10) in
  pos>=n || buf_u64(t,2304)!=0 ? pos :
  let hi=lag_find(b,pos,n,10) in hi==pos || buf_byte(b,pos)==35 ? hi+1 :
  let id=buf_u64(t,2296) in id>=46 ? pos+(buf_set_u64(t,2304,id+1)&0) :
  let ok=lag_row(ctx,b,pos,hi,id) in
  let z=buf_set_u64(t,2296,id+1)+buf_set_u64(t,2304,ok==1 ? 0 : id+1) in hi+1+(z&0);


/// Offer one exact current authoritative source using the selected inert range.
effect(mmap) fn lag_offer_ticket(ctx:int,uri:int,v:int,t:int)->int =
  lar_offer(lag_ctx(ctx,2),lag_ctx(ctx,0),uri,12,v,lag_ctx(ctx,9),lag_ctx(ctx,3),t);
/// Resolve an immutable ticket and require exact current ready candidate receipt.
effect(mmap) fn lag_resolve_ok(ctx:int,t:int)->int =
  let w=lag_ctx(ctx,3),out=lag_ctx(ctx,5),bar=lag_ctx(ctx,2),c=lag_ctx(ctx,0) in
  lar_resolve(bar,c,t,w,out)==17 && lar_ticket_equal(t,out)==1 &&
    lar_preview_candidate(bar,c,out,w)>0 ? 1 : 0;
/// Require stale rejection and no leftover candidate or ticket publication.
effect(mmap) fn lag_stale(ctx:int,t:int)->int =
  let w=lag_ctx(ctx,3),out=lag_ctx(ctx,5) in
  lar_resolve(lag_ctx(ctx,2),lag_ctx(ctx,0),t,w,out)==19 &&
    lar_get(out,0)==0 && buf_u64(w+786432,0)==0 ? 1 : 0;
/// Mutate one exact ticket field on an isolated copy for negative conformance.
fn lag_tamper(t:int,i:int)->int =
  i==0 ? buf_set_byte(t,160,(buf_byte(t,160)+1)&255) :
  i==1 ? buf_set_byte(t,192,(buf_byte(t,192)+1)&255) :
  i==2 ? buf_set_byte(t,128,(buf_byte(t,128)+1)&255) :
  i==3 ? buf_set_byte(t,264,98) :
  i==4 ? buf_set_u64(t,80,1)+buf_set_u64(t,96,1) :
  i==5 ? buf_set_u64(t,120,1) :
  i==6 ? buf_set_u64(t,48,lar_get(t,6)+1) :
  i==7 ? buf_set_u64(t,40,lar_get(t,5)+1) :
  i==8 ? buf_set_u64(t,24,lar_get(t,3)+1) :
  i==9 ? buf_set_u64(t,16,lar_get(t,2)+1) :
  i==10 ? buf_set_u64(t,8,lar_get(t,1)+1) :
  buf_set_u64(t,32,lar_get(t,4)+1);
/// Reject all metadata/hash/URI/selection mutations by recomputing against authority.
effect(mmap) fn lag_tamper_step(ok:int,i:int,ctx:int,t:int)->int =
  ok==0 ? 0 :
  let bad=lag_ctx(ctx,6),out=lag_ctx(ctx,5),w=lag_ctx(ctx,3) in
  let copy=buf_copy(bad,t,2048) in let a=lag_tamper(bad+(copy&0),i) in
  let rc=lar_resolve(lag_ctx(ctx,2),lag_ctx(ctx,0),bad,w,out+(a&0)) in
  let want=i==0 || i==1 || i==4 || i==5 || i==6 ? 20 : 19 in
  rc==want && lar_get(out,0)==0 && buf_u64(w+786432,0)==0 ? 1 : 0;
/// Reject mutations of reconstructed candidate bytes or projected edit rows before export.
effect(mmap) fn lag_work_tamper(ctx:int,t:int)->int =
  let w=lag_ctx(ctx,3),bar=lag_ctx(ctx,2),c=lag_ctx(ctx,0),out=lag_ctx(ctx,5) in
  lag_resolve_ok(ctx,t)!=1 ? 0 :
  let x=buf_set_byte(w+610304,0,(buf_byte(w+610304,0)+1)&255) in
  lar_preview_candidate(bar,c,out,w+(x&0))!=0 || buf_u64(w+786432,0)!=0 ? 0 :
  lag_resolve_ok(ctx,t)!=1 ? 0 :
  let y=buf_set_u64(w+256,8,buf_u64(w+256,8)+1) in
  lar_preview_edit(bar,c,out,w+(y&0),0)!=0 || buf_u64(w+786432,0)!=0 ? 0 :
  lag_resolve_ok(ctx,t)!=1 ? 0 :
  let p=buf_u64(w+256,40) in let z=buf_set_byte(p,0,(buf_byte(p,0)+1)&255) in
  lar_preview_candidate(bar,c,out,w+(z&0))!=0 || buf_u64(w+786432,0)!=0 ? 0 :
  lag_resolve_ok(ctx,t)!=1 ? 0 :
  let slot=lsc_trusted(c,lag_ctx(ctx,7),12),old=buf_byte(slot+2048,0) in
  let corrupt=buf_set_byte(slot+2048,0,(old+1)&255) in
  let denied=lar_preview_candidate(bar,c,out,w+(corrupt&0)) in let rc=lar_resolve(bar,c,t,w,out) in
  let restore=buf_set_byte(slot+2048,0,old) in
  denied!=0 || rc!=201 || lar_get(out,0)!=0 || buf_u64(w+786432,0)!=0 ? 0 :
  lag_resolve_ok(ctx+(restore&0),t)!=1 ? 0 :
  lar_resolve(bar,c,t,w,t)==20 && lar_get(t,0)==1 && buf_u64(w+786432,0)==0 ? 1 : 0;
/// Write one full or range event against exact in-memory cache fixture.
fn lag_event(ctx:int,kind:int,token:int,n:int,col:int)->int =
  let e=lag_ctx(ctx,14) in
  buf_set_u64(e,0,kind)+buf_set_u64(e,8,token)+buf_set_u64(e,16,n)+
  buf_set_u64(e,24,0)+buf_set_u64(e,32,col)+buf_set_u64(e,40,0)+buf_set_u64(e,48,col)+buf_set_u64(e,56,0);
/// Commit exact newer full fixture snapshot and reattest only that document.
effect(mmap) fn lag_full(ctx:int,uri:int,v:int,token:int,n:int)->int =
  let c=lag_ctx(ctx,0),bar=lag_ctx(ctx,2),cw=lag_ctx(ctx,1) in let z=lag_event(ctx,0,token,n,0) in
  let rc=lsc_change(c,uri,12,v,lag_ctx(ctx,14),1,cw+(z&0)) in
  rc!=0 ? rc : lsb_mark(bar,c,uri,12)==1 ? 0 : 201;
/// Feed one exact inert complete typed fault or terminal framing fault.
effect(mmap) fn lag_disrupt(ctx:int,terminal:int)->int =
  let p=lag_ctx(ctx,11),bar=lag_ctx(ctx,2),r=lag_ctx(ctx,15) in
  let z=terminal==0 ? (buf_set_u64(p,0,3275364211029339971)+buf_set_u64(p,8,2322283407023695180)+buf_set_u64(p,16,26277271560654130)) : (buf_set_u64(p,0,3275364211029339971)+buf_set_u64(p,8,2322283407023695180)+buf_set_u64(p,16,7310589519274315058)+buf_set_u64(p,24,8387794212349637742)+buf_set_u64(p,32,724246166868343400)+buf_set_u64(p,40,32123)) in
  let n=terminal==0 ? 23 : 42 in
  let used=lsb_feed(bar,r,p+(z&0),n) in
  terminal!=0 ? (lsb_get(bar,2)==1 && lsr_get(r,5)==31 && used<n ? 1 : 0) :
  used!=n || lsr_get(r,1)!=2 ? 0 :
  let d=lsb_dispatch(bar,r,lag_ctx(ctx,17),lag_ctx(ctx,18),lag_ctx(ctx,0),lag_ctx(ctx,1)) in
  d==1 && lsb_get(bar,5)==3 && lsb_get(bar,6)== -1 ? 1 : 0;
/// Initialize a clean inert action scenario with two distinct authoritative documents.
effect(mmap) fn lag_scenario_start(ctx:int)->int =
  let c=lag_ctx(ctx,0),bar=lag_ctx(ctx,2),r=lag_ctx(ctx,15),u=lag_ctx(ctx,7),v=lag_ctx(ctx,8),sel=lag_ctx(ctx,9) in
  let token=lag_ctx(ctx,13),n=lag_ctx(ctx,19),t=lag_ctx(ctx,4),tb=lag_ctx(ctx,20) in
  let init=lsc_init(c,777) in let b=lsb_init(bar,c,777+(init&0)) in let a=lsr_init(r,lag_ctx(ctx,16)) in
  let z=buf_set_u64(sel,0,0)+buf_set_u64(sel,8,0)+buf_set_u64(sel,16,0)+buf_set_u64(sel,24,0) in
  let x=lag_open(ctx+((a+b+z)&0),u,10,token,n) in let y=lag_open(ctx,v,10,token,n) in
  x!=0 || y!=0 || lag_offer_ticket(ctx,u,10,t)!=17 || lag_offer_ticket(ctx,v,10,tb)!=17 ? 0 :
  lag_resolve_ok(ctx,t)==1 && iterate(lag_tamper_step,12,1,ctx,t)==1 && lag_work_tamper(ctx,t)==1 ? 1 : 0;
/// Prove version and same-byte-length source change invalidate only the addressed ticket.
effect(mmap) fn lag_scenario_versions(ctx:int)->int =
  let c=lag_ctx(ctx,0),u=lag_ctx(ctx,7),t=lag_ctx(ctx,4),tb=lag_ctx(ctx,20),token=lag_ctx(ctx,13),n=lag_ctx(ctx,19) in
  lag_full(ctx,u,11,token,n)!=0 || lag_stale(ctx,t)!=1 || lag_resolve_ok(ctx,tb)!=1 ||
    lag_offer_ticket(ctx,u,11,t)!=17 ? 0 :
  let other=lag_ctx(ctx,11),copy=buf_copy(other,token,n) in let at=lag_find(other+(copy&0),0,n,87) in
  at>=n ? 0 :
  let change=buf_set_byte(other,at,88) in let rc=lag_full(ctx+(change&0),u,12,other,n) in
  let slot=lsc_trusted(c,u,12) in
  rc!=0 || slot<=0 || lsc_get(slot,5)!=lar_get(t,5) || lsc_equal(slot+64,t+128,32)!=0 || lag_stale(ctx,t)!=1 ? 0 :
  lag_offer_ticket(ctx,u,12,t)==17 && lag_resolve_ok(ctx,tb)==1 ? 1 : 0;
/// Prove generation uncertainty, per-document full recovery and known invalid range rejection.
effect(mmap) fn lag_scenario_authority(ctx:int)->int =
  let c=lag_ctx(ctx,0),bar=lag_ctx(ctx,2),u=lag_ctx(ctx,7),v=lag_ctx(ctx,8),t=lag_ctx(ctx,4),tb=lag_ctx(ctx,20),token=lag_ctx(ctx,13),n=lag_ctx(ctx,19) in
  lag_disrupt(ctx,0)!=1 || lsb_get(bar,1)!=2 || lsc_trusted(c,u,12)<=0 || lsc_trusted(c,v,12)<=0 ||
    lag_stale(ctx,t)!=1 || lag_stale(ctx,tb)!=1 ? 0 :
  lag_full(ctx,u,13,token,n)!=0 || lag_offer_ticket(ctx,u,13,t)!=17 || lag_stale(ctx,tb)!=1 ? 0 :
  let e=lag_event(ctx,1,token,n,9999) in let bad=lsc_change(c,u,12,14,lag_ctx(ctx,14),1,lag_ctx(ctx,1)+(e&0)) in
  bad!=5 || lag_stale(ctx,t)!=1 ? 0 :
  lag_full(ctx,u,15,token,n)==0 && lag_offer_ticket(ctx,u,15,t)==17 ? 1 : 0;
/// Prove reopen epoch, new session and terminal framing each invalidate a prior ticket.
effect(mmap) fn lag_scenario_lifecycle(ctx:int)->int =
  let c=lag_ctx(ctx,0),bar=lag_ctx(ctx,2),u=lag_ctx(ctx,7),t=lag_ctx(ctx,4),token=lag_ctx(ctx,13),n=lag_ctx(ctx,19) in
  lsc_close(c,u,12)!=0 || lag_open(ctx,u,15,token,n)!=0 || lag_stale(ctx,t)!=1 ||
    lag_offer_ticket(ctx,u,15,t)!=17 ? 0 :
  let init=lsc_init(c,778) in let b=lsb_init(bar,c,778+(init&0)) in let r=lsr_init(lag_ctx(ctx,15),lag_ctx(ctx,16)) in
  let next=lag_open(ctx,u,15,token,n+(b&0)+(r&0)) in
  next!=0 || lag_stale(ctx,t)!=1 || lag_offer_ticket(ctx,u,15,t)!=17 ? 0 :
  lag_disrupt(ctx,1)==1 && lsc_trusted(c,u,12)>0 && lag_stale(ctx,t)==1 ? 1 : 0;
/// Populate two exact URI fixture strings differing only in one filename byte.
fn lag_uris(a:int,b:int)->int =
  let x=buf_set_u64(a,0,3399988171544226150)+buf_set_u64(a,8,1936141921) in let y=buf_set_u64(b,0,3399988171544226150)+buf_set_u64(b,8,1936141922) in (x+y)&0;
/// Run exact candidate receipt fixtures and independent stale/tamper lifecycle witnesses.
effect(openat,read,close,mmap,write,exit_group) fn main()->int =
  cli_argc()!=2 ? sys_exit(201) :
  let c=sys_mmap_rw(lsc_cache_bytes()),cw=sys_mmap_rw(lsc_work_bytes()),bar=sys_mmap_rw(4096),w=sys_mmap_rw(lar_work_bytes()) in
  let t=sys_mmap_rw(2048),out=sys_mmap_rw(2048),bad=sys_mmap_rw(2048),u=sys_mmap_rw(4096),v=sys_mmap_rw(4096),sel=sys_mmap_rw(4096) in
  let tmp=sys_mmap_rw(4096),token=sys_mmap_rw(393218),candidate=sys_mmap_rw(65536),saved=sys_mmap_rw(393218),events=sys_mmap_rw(4096) in
  let r=sys_mmap_rw(4096),rb=sys_mmap_rw(1049600),parser=sys_mmap_rw(98304),frame=sys_mmap_rw(4096),tb=sys_mmap_rw(2048) in
  let input=sys_mmap_rw(131073),rs=sys_mmap_rw(4096),ctx=sys_mmap_rw(4096) in
  c<=0 || cw<=0 || bar<=0 || w<=0 || t<=0 || out<=0 || bad<=0 || u<=0 || v<=0 || sel<=0 || tmp<=0 ||
    token<=0 || candidate<=0 || saved<=0 || events<=0 || r<=0 || rb<=0 || parser<=0 || frame<=0 || tb<=0 ||
    input<=0 || rs<=0 || ctx<=0 ? sys_exit(201) :
  let fd=sys_openat(0-100,cli_argv_ptr(1),655360,0) in fd<0 ? sys_exit(201) :
  let z=buf_set_u64(rs,0,fd)+buf_set_u64(rs,8,input)+buf_set_u64(rs,16,0) in
  let n=iterate(lag_read_step,512,0+(z&0),rs) in let closed=sys_close(fd) in
  n>131072 || buf_u64(rs,16)!=1 || closed!=0 ? sys_exit(201) :
  let uris=lag_uris(u,v) in
  let a=buf_set_u64(ctx,0,c)+buf_set_u64(ctx,8,cw)+buf_set_u64(ctx,16,bar)+buf_set_u64(ctx,24,w)+
    buf_set_u64(ctx,32,t)+buf_set_u64(ctx,40,out)+buf_set_u64(ctx,48,bad)+buf_set_u64(ctx,56,u)+
    buf_set_u64(ctx,64,v)+buf_set_u64(ctx,72,sel)+buf_set_u64(ctx,80,tmp)+buf_set_u64(ctx,88,token)+
    buf_set_u64(ctx,96,candidate)+buf_set_u64(ctx,104,saved)+buf_set_u64(ctx,112,events)+buf_set_u64(ctx,120,r)+
    buf_set_u64(ctx,128,rb)+buf_set_u64(ctx,136,parser)+buf_set_u64(ctx,144,frame)+buf_set_u64(ctx,160,tb) in
  let pos=iterate(lag_rows_step,128,0,input,n,ctx+((uris+a)&0)) in
  buf_u64(tmp,2304)!=0 ? sys_exit(20+buf_u64(tmp,2304)) :
  pos<n || buf_u64(tmp,2296)!=46 ? sys_exit(11) :
  lag_scenario_start(ctx)!=1 ? sys_exit(12) :
  lag_scenario_versions(ctx)!=1 ? sys_exit(13) :
  lag_scenario_authority(ctx)!=1 ? sys_exit(14) :
  lag_scenario_lifecycle(ctx)!=1 ? sys_exit(15) :
  let marker=sys_write(1,"GS_LSP_ACTION_RESOLVE=PASS_ROWS46_RECEIPT_STALE_AUTHORITY_TAMPER\n",65) in sys_exit(marker==65 ? 0 : 201);
