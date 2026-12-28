import "tools/gs-lsp/lsp_chunk_frame_reader.gs"
import "tools/gs-lsp/lsp_document_event_dispatch.gs"

// In-memory synchronization authority barrier for an inert document-event stream.
// Barrier context 4096 bytes, binds explicit cache session and generation.
// Slots: session,generation,terminal,reason,last frame rc,last typed rc,last cache rc.
// Four per-slot authority receipts +256 (32-byte stride: generation,open epoch).
// Complete typed failure invalidates authority generation, not committed bytes;
// framing/incomplete EOF/changed ready frame is terminal, never resynchronized.
// Full-first newer update or successful new open reattests only that document.
// Range-only on unauthorized base is rejected without splicing old bytes.

/// Read one synchronization barrier slot.
fn lsb_get(b:int,i:int)->int = buf_u64(b,i*8);
/// Store one barrier slot with pointer-safe sequencing.
fn lsb_put(b:int,i:int,v:int)->int = b+(buf_set_u64(b,i*8,v)&0);
/// Reset bounded authority metadata for a new explicit session.
fn lsb_clear_step(acc:int,i:int,b:int)->int =
  acc+((buf_set_u64(b+256+i*32,0,0)+buf_set_u64(b+256+i*32,8,0))&0);
/// Bind a fresh barrier to exactly one initialized caller-owned cache session.
fn lsb_init(b:int,cache:int,session:int)->int =
  b<=0 || cache<=0 || session<=0 || lsc_get(cache,2)!=session || (lsb_get(b,0)==session && lsb_get(b,1)>0) ? 1 :
  let q=lsb_put(lsb_put(lsb_put(lsb_put(lsb_put(lsb_put(lsb_put(b,0,session),1,1),2,0),3,0),4,-1),5,-1),6,-1) in
  iterate(lsb_clear_step,4,0,q);
/// Make stream authority permanently terminal; no header search or recovery in same reader.
fn lsb_terminal(b:int,reason:int)->int = lsb_put(lsb_put(b,2,1),3,reason);
/// Increment authority generation on complete but untrusted typed frame.
fn lsb_uncertain(b:int,reason:int)->int =
  lsb_get(b,1)>=9223372036854775806 ? lsb_terminal(b,reason) :
  lsb_put(lsb_put(b,1,lsb_get(b,1)+1),3,reason);
/// Require the barrier and raw cache to refer to the same nonterminal session.
fn lsb_valid(b:int,cache:int)->int =
  b>0 && cache>0 && lsb_get(b,2)==0 && lsb_get(b,0)>0 && lsb_get(b,0)==lsc_get(cache,2) ? 1 : 0;
/// Locate authoritative trusted document only when both generation and open epoch match.
fn lsb_authorized(b:int,cache:int,uri:int,u:int)->int =
  lsb_valid(b,cache)!=1 ? 0 :
  let idx=lsc_find(cache,uri,u) in idx<0 ? 0 :
  let slot=lsc_trusted(cache,uri,u),receipt=b+256+idx*32 in
  slot<=0 || buf_u64(receipt,0)!=lsb_get(b,1) || buf_u64(receipt,8)!=lsc_get(slot,4) ? 0 : slot;
/// Reattest exactly one successfully committed snapshot in the current generation.
fn lsb_mark(b:int,cache:int,uri:int,u:int)->int =
  lsb_valid(b,cache)!=1 ? 0 :
  let idx=lsc_find(cache,uri,u),slot=lsc_trusted(cache,uri,u) in idx<0 || slot<=0 ? 0 :
  let receipt=b+256+idx*32 in
  1+((buf_set_u64(receipt,0,lsb_get(b,1))+buf_set_u64(receipt,8,lsc_get(slot,4)))&0);
/// Verify an authority ticket across session, generation, URI, version, epoch and SHA.
fn lsb_ticket_matches(b:int,cache:int,uri:int,u:int,v:int,epoch:int,session:int,generation:int,digest:int)->int =
  lsb_authorized(b,cache,uri,u)<=0 || generation!=lsb_get(b,1) ? 0 :
  lsc_ticket_matches(cache,uri,u,v,epoch,session,digest);
/// Reflect a sticky reader terminal failure into the authority barrier.
fn lsb_sync_reader(b:int,r:int)->int =
  b<=0 || r<=0 ? b : lsr_get(r,1)==3 ? lsb_outcome(lsb_terminal(b,lsr_get(r,5)),lsr_get(r,5),-1,-1) : b;
/// Feed inert caller-owned bytes and propagate terminal framing error.
effect(mmap) fn lsb_feed(b:int,r:int,input:int,n:int)->int =
  b<=0 || r<=0 ? -1 : lsb_get(b,2)!=0 ? 0 :
  let used=lsr_feed(r,input,n) in used+(lsb_sync_reader(b,r)&0);
/// Finalize exact EOF; incomplete stream invalidates all authority.
fn lsb_finish(b:int,r:int)->int =
  b<=0 || r<=0 ? -1 : let rc=lsr_finish(r) in rc+(lsb_sync_reader(b,r)&0);
/// Reject an unauthorized range-only update against exact URI; preserve committed text.
fn lsb_block_range(p:int,cache:int)->int =
  let q=lrp_put(p,14,0) in
  let uri=q+4096,u=lrp_get(q,7),v=lrp_get(q,8) in
  let idx=lsc_find(cache,uri,u) in idx<0 ? 2 :
  let slot=lsc_slot(cache,idx) in v<=lsc_get(slot,3) ? 3 : lsc_reject_newer(slot,v,7);
/// Store exact framed, typed and cache outcomes for one completed ready frame.
fn lsb_outcome(b:int,fr:int,pr:int,cr:int)->int = lsb_put(lsb_put(lsb_put(b,4,fr),5,pr),6,cr);
/// Acknowledge consumed complete frame and retain exact tail ownership.
effect(mmap) fn lsb_ack(b:int,r:int)->int =
  lsr_ack(r)==0 ? 1 : 0+(lsb_terminal(b,lsr_get(r,5)>0 ? lsr_get(r,5) : 33)&0);
/// Dispatch one validated ready frame locally; no live transport or automatic editor edit.
effect(mmap) fn lsb_dispatch(b:int,r:int,p:int,f:int,cache:int,w:int)->int =
  r<=0 || p<=0 || f<=0 || w<=0 || lsb_valid(b,cache)!=1 || lsr_get(r,1)!=2 ? 0 :
  lsr_ready_valid(r)!=1 ? 0+(lsb_outcome(lsb_sync_reader(b,r),lsr_get(r,5),-1,-1)&0) :
  let status=lre_parse_single(p,f,lsr_get(r,0),lsr_get(r,8)) in
  status>=31 ?
    0+(lsb_outcome(lsb_terminal(b,status),status,-1,-1)&0) :
  status!=0 ?
    lsb_ack(lsb_outcome(lsb_uncertain(b,status),0,status,-1),r) :
  let m=lrp_get(p,4),uri=p+4096,u=lrp_get(p,7) in
  let blocked=m==2 && buf_u64(p+8192,0)==1 && lsb_authorized(b,cache,uri,u)<=0 in
  let result=blocked ? lsb_block_range(p,cache) : lrp_apply(p,cache,w) in
  let mark=result==0 && (m==1 || m==2) ? lsb_mark(b,cache,uri,u) : 0 in
  lsb_ack(lsb_outcome(b+(mark&0),0,0,result),r);
