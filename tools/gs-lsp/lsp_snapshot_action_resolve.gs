import "tools/gs-lsp/lsp_stream_sync_barrier.gs"
import "tools/gs-lsp/lsp_authoring_action_core.gs"

// Snapshot-bound disabled authoring candidate preview identity; no executable edit.
// Caller work 1MiB; ticket 2048 bytes, distinct from input/cache/work.
// Ticket slots: schema,session,generation,open epoch,version,source size,
// candidate size,edit count,URI size,selection start/end UTF16 fields,
// selection raw start/end,semantic_validation(0=not_run).
// Raw source SHA +128, candidate SHA +160, edit receipt SHA +192, URI +256.
// Receipt schema1 canonical little-endian 160-byte header plus ordered raw
// spans/UTF16 ranges/replacement lengths+bytes. No cryptographic signing claim:
// resolve recomputes from the exact current authoritative snapshot.
// Status 0 no action,17 preview-only,18 manual authoring,19 stale authority,
// 20 invalid range/receipt,201 internal/bounds. No editor writes or autoapply.

/// Return caller-owned preview work size.
fn lar_work_bytes()->int = 1048576;
/// Return caller-owned ticket size.
fn lar_ticket_bytes()->int = 2048;
/// Read one exact ticket/work state field.
fn lar_get(p:int,i:int)->int = buf_u64(p,i*8);
/// Store one ticket/work state field with pointer-safe sequencing.
fn lar_put(p:int,i:int,v:int)->int = p+(buf_set_u64(p,i*8,v)&0);
/// Invalidate unpublished work and ticket schema without touching cached source.
fn lar_drop(w:int,t:int)->int =
  let a=w>0 ? (buf_set_u64(w+786432,0,0)+buf_set_u64(w+786432,8,0)+buf_set_u64(w+786432,16,0)) : 0 in
  let b=t>0 ? buf_set_u64(t,0,0) : 0 in (a+b)&0;
/// Prepare shared authoring projection from exact authorized cache slot.
effect(mmap) fn lar_prepare(w:int,slot:int)->int =
  let a=buf_set_u64(w,0,slot+2048)+buf_set_u64(w,8,lsc_get(slot,5))+
    buf_set_u64(w,16,slot+96)+buf_set_u64(w,24,lsc_get(slot,1))+
    buf_set_u64(w,32,lsc_get(slot,2))+buf_set_u64(w,40,w+8192)+
    buf_set_u64(w,48,w+536576)+buf_set_u64(w,56,w+544768)+buf_set_u64(w,64,w+749568) in
  let id=lsa_identity(w+(a&0)) in
  lsa_get(id,12)!=1 || lsc_equal(id+128,slot+64,32)!=1 ? 201 :
  let q=lsa_prepare(id) in lsa_get(q,9);
/// Convert exact requested UTF16 range to strict raw boundaries.
fn lar_selection(w:int,sel:int)->int =
  sel<=0 ? 0 :
  let map=w+8192,n=lsa_get(w,1),s=w+786432 in
  let lo=lsm_offset(map,n,buf_u64(sel,0),buf_u64(sel,8)) in
  let hi=lsm_offset(map,n,buf_u64(sel,16),buf_u64(sel,24)) in
  lo<0 || hi<lo || hi>n ? 0 :
  1+((buf_set_u64(s,24,lo)+buf_set_u64(s,32,hi))&0);
/// Select an action only if the requested range intersects at least one canonical edit.
fn lar_overlap_step(hit:int,i:int,w:int)->int =
  hit!=0 ? hit :
  let r=w+536576+512+i*48,s=w+786432 in
  let a=buf_u64(r,0),b=buf_u64(r,8),lo=buf_u64(s,24),hi=buf_u64(s,32) in
  lo==hi ? (lo>=a && lo<=b ? 1 : 0) : (a<hi && b>lo ? 1 : 0);
/// Reconstruct one ordered exact raw edit and preserve all unchanged source bytes.
fn lar_reconstruct_step(ok:int,i:int,w:int)->int =
  ok==0 ? 0 :
  let a=w+536576,r=a+512+i*48,p=w+256+i*64,st=w+786560 in
  let lo=buf_u64(r,0),hi=buf_u64(r,8),ol=buf_u64(r,16),size=buf_u64(r,24) in
  let prev=buf_u64(st,0),pos=buf_u64(st,8),total=buf_u64(st,16),n=lsa_get(w,1),src=lsa_get(w,0) in
  lo<prev || hi<=lo || hi>n || ol<0 || size<0 || ol+size>df_get(a,5) ||
    total+size>16384 || pos+lo-prev+size>65536 ||
    buf_u64(p,40)!=w+544768+ol || buf_u64(p,48)!=size ? 0 :
  let dst=w+610304 in
  let x=lo>prev ? buf_copy(dst+pos,src+prev,lo-prev) : 0 in
  let y=size>0 ? buf_copy(dst+pos+lo-prev,w+544768+ol,size) : 0 in
  let z=buf_set_u64(st,0,hi)+buf_set_u64(st,8,pos+lo-prev+size)+buf_set_u64(st,16,total+size) in
  1+((x+y+z)&0);
/// Prove exact edit reconstruction equals normalized source and is idempotent.
effect(mmap) fn lar_reconstruct(w:int)->int =
  let st=w+786560,count=lsa_get(w,10),n=lsa_get(w,1),a=w+536576 in
  count<=0 || count>64 ? 0 :
  let clear=buf_set_u64(st,0,0)+buf_set_u64(st,8,0)+buf_set_u64(st,16,0) in
  let ok=iterate(lar_reconstruct_step,count,1+(clear&0),w) in
  let prev=buf_u64(st,0),pos=buf_u64(st,8),done=pos+n-prev,dst=w+610304 in
  ok!=1 || prev>n || done<0 || done>65536 || done!=df_get(a,5) ? 0 :
  let tail=n>prev ? buf_copy(dst+pos,lsa_get(w,0)+prev,n-prev) : 0 in
  lsc_equal(dst+(tail&0),w+544768,done)!=1 ? 0 :
  let q=ac_doc_scan(w+675840,dst,done,w+684032,1) in
  df_get(q,15)!=0 || df_get(q,13)!=0 || df_get(q,5)!=done ||
    lsc_equal(dst,w+684032,done)!=1 ? 0 :
  1+((buf_set_u64(w+786432,8,done)+buf_set_u64(w+786432,16,count))&0);
/// Write canonical receipt header from exact source/candidate and selection identity.
fn lar_receipt_header(rep:int,t:int)->int =
  let z=buf_set_u64(rep,0,3544421156813624135)+buf_set_u64(rep,8,1)+buf_copy(rep+16,t+128,32)+buf_copy(rep+48,t+160,32)+
    buf_set_u64(rep,80,lar_get(t,5))+buf_set_u64(rep,88,lar_get(t,6))+buf_set_u64(rep,96,lar_get(t,7))+
    buf_set_u64(rep,104,lar_get(t,13))+buf_set_u64(rep,112,lar_get(t,14))+
    buf_set_u64(rep,120,lar_get(t,9))+buf_set_u64(rep,128,lar_get(t,10))+
    buf_set_u64(rep,136,lar_get(t,11))+buf_set_u64(rep,144,lar_get(t,12))+buf_set_u64(rep,152,0) in 160+(z&0);
/// Encode one length-prefixed canonical edit receipt row with bounded byte ranges.
fn lar_receipt_step(pos:int,i:int,w:int,t:int)->int =
  pos<0 ? -1 :
  let a=w+536576,r=a+512+i*48,p=w+256+i*64,rep=w+753664+pos in
  let lo=buf_u64(r,0),hi=buf_u64(r,8),ol=buf_u64(r,16),n=buf_u64(r,24) in
  let prev=i>0 ? buf_u64(r-48,8) : 0 in
  lo<prev || hi<=lo || hi>lar_get(t,5) || ol<0 || n<0 || n>16384 ||
    ol+n>lar_get(t,6) || pos+56+n>32768 ||
    buf_u64(p,40)!=w+544768+ol || buf_u64(p,48)!=n ? -1 :
  let z=buf_set_u64(rep,0,lo)+buf_set_u64(rep,8,hi)+buf_set_u64(rep,16,buf_u64(p,0))+
    buf_set_u64(rep,24,buf_u64(p,8))+buf_set_u64(rep,32,buf_u64(p,16))+
    buf_set_u64(rep,40,buf_u64(p,24))+buf_set_u64(rep,48,n) in
  let q=n>0 ? buf_copy(rep+56,w+544768+ol,n) : 0 in pos+56+n+((z+q)&0);
/// Recompute complete canonical edit receipt digest from bounded preview state.
effect(mmap) fn lar_receipt_digest(w:int,t:int,out:int)->int =
  let count=lar_get(t,7) in count<=0 || count>64 ? 0 :
  let start=lar_receipt_header(w+753664,t) in
  let n=iterate(lar_receipt_step,count,start,w,t) in
  n<160 || n-160-count*56>16384 ? 0 : s256f_digest_buf(w+753664,n,out)==0 ? 1 : 0;
/// Fill one disabled candidate ticket; schema becomes authoritative only at end.
effect(mmap) fn lar_fill_ticket(bar:int,slot:int,sel:int,w:int,t:int)->int =
  let s=w+786432,u=lsc_get(slot,1),n=lsc_get(slot,5),candidate=buf_u64(s,8),count=buf_u64(s,16) in
  let z=buf_set_u64(t,8,lsb_get(bar,0))+buf_set_u64(t,16,lsb_get(bar,1))+buf_set_u64(t,24,lsc_get(slot,4))+
    buf_set_u64(t,32,lsc_get(slot,2))+buf_set_u64(t,40,n)+buf_set_u64(t,48,candidate)+buf_set_u64(t,56,count)+
    buf_set_u64(t,64,u)+buf_set_u64(t,72,buf_u64(sel,0))+buf_set_u64(t,80,buf_u64(sel,8))+
    buf_set_u64(t,88,buf_u64(sel,16))+buf_set_u64(t,96,buf_u64(sel,24))+
    buf_set_u64(t,104,buf_u64(s,24))+buf_set_u64(t,112,buf_u64(s,32))+buf_set_u64(t,120,0)+
    buf_copy(t+128,slot+64,32)+buf_copy(t+256,slot+96,u) in
  s256f_digest_buf(w+610304,candidate,t+160+(z&0))!=0 ? 0 :
  lar_receipt_digest(w,t,t+192)!=1 ? 0 :
  1+((buf_set_u64(t,0,1)+buf_set_u64(s,0,1))&0);
/// Offer only a bounded disabled candidate from exact authorized requested snapshot.
effect(mmap) fn lar_offer(bar:int,cache:int,uri:int,u:int,v:int,sel:int,w:int,t:int)->int =
  w<=0 || t<=0 ? 201+(lar_drop(w,t)&0) :
  let dropped=lar_drop(w,t) in let slot=lsb_authorized(bar,cache,uri,u) in
  slot<=0 || lsc_get(slot,2)!=v ? 19+(dropped&0) :
  let status=lar_prepare(w+(dropped&0),slot) in
  status==201 || status==20 ? status :
  lar_selection(w,sel)!=1 ? 20 :
  status!=17 ? status :
  iterate(lar_overlap_step,lsa_get(w,10),0,w)!=1 ? 0 :
  lar_reconstruct(w)!=1 ? 20 :
  lar_fill_ticket(bar,slot,sel,w,t)!=1 ? 201+(lar_drop(w,t)&0) : 17;
/// Validate exact bounded ticket schema before any identity lookup or projection.
fn lar_ticket_shape(t:int)->int =
  t<=0 ? 0 :
  lar_get(t,0)==1 && lar_get(t,1)>0 && lar_get(t,2)>0 && lar_get(t,3)>0 &&
    lar_get(t,4)>=0-2147483648 && lar_get(t,4)<=2147483647 &&
    lar_get(t,5)>=0 && lar_get(t,5)<=65536 && lar_get(t,6)>=0 && lar_get(t,6)<=65536 &&
    lar_get(t,7)>0 && lar_get(t,7)<=64 && lar_get(t,8)>0 && lar_get(t,8)<=1024 &&
    lar_get(t,9)>=0 && lar_get(t,9)<=2147483647 && lar_get(t,10)>=0 && lar_get(t,10)<=2147483647 &&
    lar_get(t,11)>=0 && lar_get(t,11)<=2147483647 && lar_get(t,12)>=0 && lar_get(t,12)<=2147483647 &&
    lar_get(t,13)>=0 && lar_get(t,14)>=lar_get(t,13) && lar_get(t,14)<=lar_get(t,5) &&
    lar_get(t,15)==0 ? 1 : 0;
/// Compare every canonical ticket field, complete digests and exact URI bytes.
fn lar_ticket_equal(a:int,b:int)->int =
  lar_ticket_shape(a)!=1 || lar_ticket_shape(b)!=1 || lar_get(a,8)!=lar_get(b,8) ? 0 :
  lsc_equal(a,b,128)==1 && lsc_equal(a+128,b+128,96)==1 && lsc_equal(a+256,b+256,lar_get(a,8))==1 ? 1 : 0;
/// Verify ticket authority against current barrier/cache before recomputing candidate.
fn lar_current(bar:int,cache:int,t:int)->int =
  lar_ticket_shape(t)!=1 ? 0 :
  let slot=lsb_authorized(bar,cache,t+256,lar_get(t,8)) in
  slot<=0 || lsc_get(slot,5)!=lar_get(t,5) ? 0 :
  lsb_ticket_matches(bar,cache,t+256,lar_get(t,8),lar_get(t,4),lar_get(t,3),lar_get(t,1),lar_get(t,2),t+128);
/// Resolve ticket by exact active snapshot and deterministic candidate/receipt recomputation.
effect(mmap) fn lar_resolve(bar:int,cache:int,t:int,w:int,out:int)->int =
  w<=0 || out<=0 ? 201+(lar_drop(w,out)&0) : t==out ? 20+(lar_drop(w,0)&0) :
  let dropped=lar_drop(w,out) in
  lar_ticket_shape(t)!=1 ? 20+(dropped&0) :
  lar_current(bar,cache,t)!=1 ? 19+(dropped&0) :
  let status=lar_offer(bar,cache,t+256,lar_get(t,8),lar_get(t,4),t+72,w+(dropped&0),out) in
  status!=17 || lar_ticket_equal(t,out)!=1 ? (status==201 ? 201 : 20)+(lar_drop(w,out)&0) : 17;
/// Revalidate current authority, exact candidate and edit receipt before preview export.
effect(mmap) fn lar_preview_valid(bar:int,cache:int,t:int,w:int)->int =
  w<=0 || buf_u64(w+786432,0)!=1 ? 0 :
  lar_current(bar,cache,t)!=1 || buf_u64(w+786432,8)!=lar_get(t,6) ||
    buf_u64(w+786432,16)!=lar_get(t,7) ? 0+(lar_drop(w,0)&0) :
  let slot=lsb_authorized(bar,cache,t+256,lar_get(t,8)) in
  slot<=0 || lsa_get(w,0)!=slot+2048 || lsa_get(w,2)!=slot+96 || lsa_get(w,1)!=lar_get(t,5) ||
    lsa_get(w,4)!=lar_get(t,4) || lsc_equal(w+128,t+128,32)!=1 ||
    s256f_digest_buf(slot+2048,lar_get(t,5),w+786752)!=0 || lsc_equal(w+786752,t+128,32)!=1 ? 0+(lar_drop(w,0)&0) :
  s256f_digest_buf(w+610304,lar_get(t,6),w+786688)!=0 ||
    lsc_equal(w+786688,t+160,32)!=1 || lar_receipt_digest(w,t,w+786720)!=1 ||
    lsc_equal(w+786720,t+192,32)!=1 ? 0+(lar_drop(w,0)&0) : 1;
/// Return exact candidate pointer only after current authority and receipt validation.
effect(mmap) fn lar_preview_candidate(bar:int,cache:int,t:int,w:int)->int =
  lar_preview_valid(bar,cache,t,w)==1 ? w+610304 : 0;
/// Return one bounded projected UTF16 preview row only after full validation.
effect(mmap) fn lar_preview_edit(bar:int,cache:int,t:int,w:int,i:int)->int =
  i<0 || lar_ticket_shape(t)!=1 || i>=lar_get(t,7) ? 0 :
  lar_preview_valid(bar,cache,t,w)==1 ? w+256+i*64 : 0;
