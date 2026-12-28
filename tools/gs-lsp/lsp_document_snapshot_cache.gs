import "tools/gs-lsp/lsp_json_string_transport.gs"
import "std/sha256_fast_stream.gs"

// Bounded in-memory trusted LSP snapshot cache, not a live editor adapter.
// Caller-owned cache 270400 bytes: 64-byte header (epoch, tick, session), four 67584-byte slots.
// Slot fields: state 0 absent/1 trusted/2 untrusted, URI length, committed version,
// observed version, per-open epoch, source byte length, LRU touch; digest +64,
// exact UTF8 URI bytes +96 (<=1024), exact decoded source bytes +2048 (<=65536).
// Caller-owned work 1048576 bytes, distinct from cache and input events.
// Change event rows: 64-byte stride: kind 0 full/1 range, JSON token ptr/len,
// start line/UTF16 char, end line/UTF16 char, reserved.
// Result: 0 success, 1 invalid args/identity, 2 missing doc, 3 stale version,
// 4 malformed transport/event, 5 invalid range, 6 capacity, 7 untrusted range,
// 8 duplicate open, 9 internal/epoch exhaustion.

/// Return exact bytes required for the caller-owned cache.
fn lsc_cache_bytes()->int = 270400;
/// Return exact bytes required for the caller-owned work buffer.
fn lsc_work_bytes()->int = 1048576;
/// Compute physical base of one fixed cache slot.
fn lsc_slot(c:int,i:int)->int = i<0 || i>=4 ? 0 : c+64+i*67584;
/// Read one slot/work metadata value.
fn lsc_get(p:int,i:int)->int = buf_u64(p,i*8);
/// Store one metadata value with pointer-safe sequencing.
fn lsc_put(p:int,i:int,v:int)->int = p+(buf_set_u64(p,i*8,v)&0);
/// Clear each slot's authoritative occupancy during initialization.
fn lsc_clear_step(acc:int,i:int,c:int)->int = acc+(lsc_put(lsc_slot(c,i),0,0)&0);
/// Initialize a cache with a caller-supplied unique positive server-session identity.
fn lsc_init(c:int,session:int)->int =
  c<=0 || session<=0 ? 1 : let z=lsc_put(lsc_put(lsc_put(c,0,0),1,0),2,session) in iterate(lsc_clear_step,4,0,z);
/// Compare bytes exactly without normalization or URI prefix matching.
fn lsc_equal_step(ok:int,i:int,a:int,b:int)->int = ok!=0 && buf_byte(a,i)==buf_byte(b,i) ? 1 : 0;
/// Return one for exact byte equality.
fn lsc_equal(a:int,b:int,n:int)->int = a>0 && b>0 && n>=0 && iterate(lsc_equal_step,n,1,a,b)==1 ? 1 : 0;
/// Find matching URI in occupied slots; no active-buffer fallback.
fn lsc_find_step(found:int,i:int,c:int,uri:int,u:int)->int =
  found>=0 ? found :
  let s=lsc_slot(c,i) in lsc_get(s,0)!=0 && lsc_get(s,1)==u && lsc_equal(s+96,uri,u)==1 ? i : -1;
/// Locate a cached document by exact URI bytes.
fn lsc_find(c:int,uri:int,u:int)->int =
  c<=0 || uri<=0 || u<=0 || u>1024 ? -1 : iterate(lsc_find_step,4,-1,c,uri,u);
/// Return trusted snapshot slot only; untrusted or evicted documents are invisible.
fn lsc_trusted(c:int,uri:int,u:int)->int =
  let i=lsc_find(c,uri,u) in i<0 ? 0 : let s=lsc_slot(c,i) in lsc_get(s,0)==1 ? s : 0;
/// Pick first unused slot, otherwise least-recently committed slot.
fn lsc_pick_step(best:int,i:int,c:int)->int =
  best<0 ? i :
  let a=lsc_slot(c,best),b=lsc_slot(c,i) in
  lsc_get(a,0)==0 ? best : lsc_get(b,0)==0 || lsc_get(b,6)<lsc_get(a,6) ? i : best;
/// Reject raw control bytes in identity URI without normalizing any other byte.
fn lsc_uri_byte_step(ok:int,i:int,b:int)->int =
  let x=buf_byte(b,i)&255 in ok!=0 && x>=32 && x!=127 ? 1 : 0;
/// Validate opaque URI bytes and explicit signed LSP integer revision.
effect(mmap) fn lsc_identity_valid(uri:int,u:int,v:int,w:int)->int =
  uri<=0 || u<=0 || u>1024 || v<0-2147483648 || v>2147483647 || w<=0 ? 0 :
  iterate(lsc_uri_byte_step,u,1,uri)!=1 ? 0 : lsm_validate_utf8(uri,u,w+256);
/// Map transport failure to cache error without using partial output.
fn lsc_decode_error(k:int,tn:int)->int = k== -3 || tn>393218 ? 6 : 4;
/// Commit a validated staged source and exact digest as one trusted snapshot.
fn lsc_commit(c:int,s:int,src:int,n:int,v:int,digest:int)->int =
  let tick=lsc_get(c,1)+1 in
  let text=n>0 ? buf_copy(s+2048,src,n) : 0 in
  let hash=buf_copy(s+64,digest,32) in
  let a=lsc_put(lsc_put(lsc_put(lsc_put(lsc_put(s,2,v),3,v),5,n),6,tick),0,1) in
  let z=lsc_put(c,1,tick) in 0+((text+hash+a+z)&0);
/// Reject duplicate opens; ambiguous different bytes invalidate trust, exact replay does not.
effect(mmap) fn lsc_duplicate_open(s:int,v:int,token:int,tn:int,w:int)->int =
  let n=ldt_decode(w+4096,65536,token,tn,w+768) in
  lsc_get(s,0)==1 && v==lsc_get(s,2) && v==lsc_get(s,3) && n==lsc_get(s,5) &&
      n>=0 && lsc_equal(w+4096,s+2048,n)==1 ? 8 :
  let obs=lsc_get(s,3) in lsc_reject_newer(s,v>obs ? v : obs,8);
/// Open an exact full snapshot; allocate new epoch only after complete valid decode.
effect(mmap) fn lsc_open(c:int,uri:int,u:int,v:int,token:int,tn:int,w:int)->int =
  c<=0 || lsc_get(c,2)<=0 || lsc_identity_valid(uri,u,v,w)!=1 ? 1 :
  let existing=lsc_find(c,uri,u) in existing>=0 ? lsc_duplicate_open(lsc_slot(c,existing),v,token,tn,w) :
  lsc_get(c,0)>=9223372036854775806 || lsc_get(c,1)>=9223372036854775806 ? 9 :
  let dst=w+4096 in let n=ldt_decode(dst,65536,token,tn,w+768) in
  n<0 ? lsc_decode_error(n,tn) :
  s256f_digest_buf(dst,n,w+512)!=0 ? 9 :
  let i=iterate(lsc_pick_step,4,-1,c) in let s=lsc_slot(c,i),epoch=lsc_get(c,0)+1 in
  let a=buf_copy(s+96,uri,u) in let z=lsc_put(lsc_put(s+(a&0),1,u),4,epoch) in
  let k=lsc_put(c,0,epoch) in lsc_commit(c+(k&0),z,dst,n,v,w+512);
/// Mark a newer invalid event as observed but preserve prior committed bytes/hash.
fn lsc_reject_newer(s:int,v:int,reason:int)->int = reason+(lsc_put(lsc_put(s,0,2),3,v)&0);
/// Record one staging failure without exposing intermediate bytes.
fn lsc_stage_fail(w:int,reason:int)->int = lsc_put(w,2,reason);
/// Swap between the two disjoint staging buffers after one validated change.
fn lsc_stage_done(w:int,dst:int,n:int)->int =
  lsc_put(lsc_put(lsc_put(w,0,n),1,dst),4,1);
/// Apply one full or strict UTF16 range event to staging, never the live slot.
effect(mmap) fn lsc_event_step(w:int,i:int,events:int)->int =
  lsc_get(w,2)!=0 ? w :
  let e=events+i*64,kind=buf_u64(e,0),token=buf_u64(e,8),tn=buf_u64(e,16) in
  kind<0 || kind>1 || token<=0 || tn<2 ? lsc_stage_fail(w,4) :
  tn>393218 || lsc_get(w,3)+tn>1048576 ? lsc_stage_fail(w,6) :
  kind==1 && lsc_get(w,4)!=1 ? lsc_stage_fail(w,7) :
  let q=lsc_put(w,3,lsc_get(w,3)+tn) in
  let repl=q+135168,src=lsc_get(q,1),n=lsc_get(q,0) in
  let dst=src==q+4096 ? q+69632 : q+4096 in
  let r=ldt_decode(repl,65536,token,tn,q+768) in
  r<0 ? lsc_stage_fail(q,lsc_decode_error(r,tn)) :
  kind==0 ? lsc_stage_done(q+(buf_copy(dst,repl,r)&0),dst,r) :
  let map=q+200704 in lsm_build(map,src,n,q+256)!=1 ? lsc_stage_fail(q,5) :
  let lo=lsm_offset(map,n,buf_u64(e,24),buf_u64(e,32)) in
  let hi=lsm_offset(map,n,buf_u64(e,40),buf_u64(e,48)) in
  lo<0 || hi<lo || hi>n ? lsc_stage_fail(q,5) :
  n-hi+lo+r>65536 ? lsc_stage_fail(q,6) :
  let a=lo>0 ? buf_copy(dst,src,lo) : 0 in
  let b=r>0 ? buf_copy(dst+lo,repl,r) : 0 in
  let d=n>hi ? buf_copy(dst+lo+r,src+hi,n-hi) : 0 in
  lsc_stage_done(q+((a+b+d)&0),dst,n-hi+lo+r);
/// Apply a complete ordered didChange batch against exact URI and newer version.
effect(mmap) fn lsc_change(c:int,uri:int,u:int,v:int,events:int,count:int,w:int)->int =
  c<=0 || lsc_get(c,2)<=0 || lsc_identity_valid(uri,u,v,w)!=1 ? 1 :
  let idx=lsc_find(c,uri,u) in idx<0 ? 2 :
  let s=lsc_slot(c,idx) in v<=lsc_get(s,3) ? 3 :
  events<=0 || count<=0 ? lsc_reject_newer(s,v,4) :
  count>64 ? lsc_reject_newer(s,v,6) :
  lsc_get(c,1)>=9223372036854775806 ? lsc_reject_newer(s,v,9) :
  let trusted=lsc_get(s,0)==1,n=trusted ? lsc_get(s,5) : 0 in
  let src=w+4096 in let copy=n>0 ? buf_copy(src,s+2048,n) : 0 in
  let q=lsc_put(lsc_put(lsc_put(lsc_put(lsc_put(w+(copy&0),0,n),1,src),2,0),3,0),4,trusted ? 1 : 0) in
  let r=iterate(lsc_event_step,count,q,events) in let err=lsc_get(r,2) in
  err!=0 ? lsc_reject_newer(s,v,err) :
  let dst=lsc_get(r,1),final_n=lsc_get(r,0) in
  s256f_digest_buf(dst,final_n,w+512)!=0 ? lsc_reject_newer(s,v,9) :
  lsc_commit(c,s,dst,final_n,v,w+512);
/// Close exact URI; all old tickets lose authority, even if later reopened.
fn lsc_close(c:int,uri:int,u:int)->int =
  let idx=lsc_find(c,uri,u) in idx<0 ? 2 : 0+(lsc_put(lsc_slot(c,idx),0,0)&0);
/// Validate trusted ticket URI/version/open-epoch/server-session/full raw SHA256.
fn lsc_ticket_matches(c:int,uri:int,u:int,v:int,epoch:int,session:int,digest:int)->int =
  c<=0 || session<=0 || session!=lsc_get(c,2) ? 0 :
  let s=lsc_trusted(c,uri,u) in
  s<=0 || digest<=0 || v!=lsc_get(s,2) || epoch!=lsc_get(s,4) ? 0 : lsc_equal(s+64,digest,32);
