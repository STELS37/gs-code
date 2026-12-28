import "tools/gs-lsp/lsp_action_wire.gs"

// Local typed LSP request projection; deliberately not a general JSON engine.
// Supports codeAction and codeAction/resolve only, one complete inert body.
// Parser 98304 bytes; typed result 8192 bytes, separate from body/caller work.
// Request slots: ready,method,id kind,id value/length,URI length,body,len,
// kind filter,offer version/epoch/generation/session. Raw SHA +128.
// Range row +256; decoded id +512, URI +1536, resolve ticket +3072.
// Internal typed projection seal +5120, recompute scratch +5152. All caller
// buffers must be distinct, allocated and initialized; seal is in-memory only.
// Resolve client preview is parsed as bounded inert metadata, NEVER authoritative.
// The router has no disk/editor/live stream access and publishes disabled results.
// Request context diagnostics must be empty in this scoped pilot.

/// Read one caller-owned typed request slot.
fn lrr_get(r:int,i:int)->int = buf_u64(r,i*8);
/// Set typed request metadata with pointer-safe sequencing.
fn lrr_put(r:int,i:int,v:int)->int = r+(buf_set_u64(r,i*8,v)&0);
/// Map exact decoded field names to the supported request union.
fn lrr_key_kind(b:int,n:int)->int =
  n==7 && ((buf_u64(b,0)&72057594037927935)==27989659475735402) ? 1 :
  n==2 && ((buf_u64(b,0)&65535)==25705) ? 2 :
  n==6 && ((buf_u64(b,0)&281474976710655)==110429656606061) ? 3 :
  n==6 && ((buf_u64(b,0)&281474976710655)==126913623515504) ? 4 :
  n==12 && (buf_u64(b,0)==8458726864934430068 && (buf_u64(b,8)&4294967295)==1953391981) ? 5 :
  n==5 && ((buf_u64(b,0)&1099511627775)==435526984050) ? 6 :
  n==7 && ((buf_u64(b,0)&72057594037927935)==32783474438860643) ? 7 :
  n==3 && ((buf_u64(b,0)&16777215)==6910581) ? 8 :
  n==11 && (buf_u64(b,0)==8391173050692888932 && (buf_u64(b,8)&16777215)==7562089) ? 9 :
  n==4 && ((buf_u64(b,0)&4294967295)==2037149295) ? 10 :
  n==11 && (buf_u64(b,0)==5436519194980610676 && (buf_u64(b,8)&16777215)==6581865) ? 11 :
  n==5 && ((buf_u64(b,0)&1099511627775)==435611265396) ? 12 :
  n==4 && ((buf_u64(b,0)&4294967295)==1684957547) ? 13 :
  n==8 && (buf_u64(b,0)==7234307546238118244) ? 14 :
  n==4 && ((buf_u64(b,0)&4294967295)==1635017060) ? 15 :
  n==6 && ((buf_u64(b,0)&281474976710655)==121424956188018) ? 16 :
  n==6 && ((buf_u64(b,0)&281474976710655)==127978942196084) ? 17 :
  n==19 && (buf_u64(b,0)==7163384699739268467 && buf_u64(b,8)==8386094385093244511 && (buf_u64(b,16)&16777215)==7237481) ? 18 :
  n==18 && (buf_u64(b,0)==8315178084276987250 && buf_u64(b,8)==7597692896550416991 && (buf_u64(b,16)&65535)==25964) ? 19 :
  n==11 && (buf_u64(b,0)==5005581014477927024 && (buf_u64(b,8)&16777215)==7629156) ? 20 :
  n==15 && (buf_u64(b,0)==8389754676633104228 && (buf_u64(b,8)&72057594037927935)==32481117229639747) ? 21 :
  n==7 && ((buf_u64(b,0)&72057594037927935)==31084746137298294) ? 22 :
  n==5 && ((buf_u64(b,0)&1099511627775)==495874303077) ? 23 :
  n==7 && ((buf_u64(b,0)&72057594037927935)==32783473902577006) ? 24 :
  0;
/// Decode one exact key with shared strict JSON transport.
effect(mmap) fn lrr_key(c:int)->int =
  let n=lrp_string(c,c+16384,128,770) in n<0 ? 0 :
  let k=lrr_key_kind(c+16384,n) in k==0 ? lrp_bad(c,4) : k;
/// Read the next bounded object key or consumed close, never a trailing comma.
effect(mmap) fn lrr_next(c:int,m:int)->int =
  lrp_get(c,3)!=0 ? -2 : lrp_peek(c)==125 ? -1+(lrp_take(c,125)&0) :
  let sep=m==0 ? 1 : lrp_take(c,44) in
  sep!=1 || lrp_peek(c)==125 ? -2+(lrp_bad(c,3)&0) :
  let k=lrr_key(c) in k<=0 || lrp_take(c,58)!=1 ? -2 : k;
/// Detect an unknown or duplicate object field before consuming its value.
fn lrr_invalid(c:int,m:int,k:int,allowed:int)->int =
  k<=0 || lrp_seen(m,k)!=0 || lrp_seen(allowed,k)==0 ? 1+(lrp_bad(c,4)&0) : 0;
/// Decode typed LSP request id: signed int32 or complete UTF8 string, never null.
effect(mmap) fn lrr_id(c:int,r:int)->int =
  lrp_peek(c)==34 ?
    (let n=lrp_string(c,r+512,1024,6146) in n<0 ? 0 :
      lrr_put(lrr_put(r,2,2),3,n)) :
    (let n=lrp_integer(c,0) in lrp_get(c,3)!=0 ? 0 : lrr_put(lrr_put(r,2,1),3,n));
/// Recognize precisely the two supported request methods.
effect(mmap) fn lrr_method(c:int,r:int)->int =
  let n=lrp_string(c,c+16384,128,770) in let b=c+16384 in
  n==23 && (buf_u64(b,0)==8458726864934430068 && buf_u64(b,8)==7237112181675681133 && (buf_u64(b,16)&72057594037927935)==31084746153083237) ? lrr_put(r,1,1) :
  n==18 && (buf_u64(b,0)==7598807603805974371 && buf_u64(b,8)==7813590758055702127 && (buf_u64(b,16)&65535)==25974) ? lrr_put(r,1,2) : lrp_bad(c,6);
/// Decode exact URI for lookup or discard into bounded scratch.
effect(mmap) fn lrr_uri(c:int,out:int)->int =
  let n=lrp_string(c,out,1024,6146) in n<=0 || iterate(lsc_uri_byte_step,n,1,out)!=1 ? 0+(lrp_bad(c,4)&0) : n;
/// Decode single URI field in request TextDocumentIdentifier.
effect(mmap) fn lrr_document_step(m:int,i:int,c:int,r:int)->int =
  m<0 || lrp_get(c,3)!=0 ? m :
  let k=lrr_next(c,m) in k== -1 ? 0-m-1 :
  lrr_invalid(c,m,k,256)!=0 ? m :
  let n=lrr_uri(c,r+1536) in n<=0 ? m : (m|256)+(lrr_put(r,4,n)&0);
/// Require an exact URI-only request document object.
effect(mmap) fn lrr_document(c:int,r:int)->int =
  lrp_take(c,123)!=1 ? 0 :
  let m=lrp_finish(c,iterate(lrr_document_step,2,0,c,r)) in m==256 && lrp_get(c,3)==0 ? 1 : lrp_bad(c,4);
/// Decode a nonempty bounded string in non-authoritative presentation metadata.
effect(mmap) fn lrr_nonempty(c:int)->int =
  lrp_string(c,c+16384,1024,6146)>0 ? 1 : lrp_bad(c,4);
/// Check exact quickfix kind, no executable action form accepted.
effect(mmap) fn lrr_kind(c:int)->int =
  let n=lrp_string(c,c+16384,128,770) in n==8 && (buf_u64(c+16384,0)==8676578768521360753) ? 1 : lrp_bad(c,4);
/// Consume one bounded only-filter kind and retain only quickfix eligibility.
effect(mmap) fn lrr_only_step(count:int,i:int,c:int,r:int)->int =
  count<0 || lrp_get(c,3)!=0 ? count : lrp_peek(c)==93 ? 0-count-1+(lrp_take(c,93)&0) :
  count>=8 ? count+(lrp_bad(c,2)&0) :
  let sep=count==0 ? 1 : lrp_take(c,44) in sep!=1 || lrp_peek(c)==93 ? count+(lrp_bad(c,3)&0) :
  let n=lrp_string(c,c+16384,128,770) in n<0 ? count :
  let z=n==0 || (n==8 && (buf_u64(c+16384,0)==8676578768521360753)) ? lrr_put(r,7,1) : r in count+1+(z&0);
/// Parse bounded optional codeAction kind filter without using client diagnostics as authority.
effect(mmap) fn lrr_only(c:int,r:int)->int =
  lrp_take(c,91)!=1 ? 0 : let z=lrr_put(r,7,0) in
  let n=lrp_finish(c,iterate(lrr_only_step,9,0,c,z)) in n>=0 && lrp_get(c,3)==0 ? 1 : lrp_bad(c,4);
/// Parse strict scoped context fields; nonempty diagnostics are unsupported here.
effect(mmap) fn lrr_context_step(m:int,i:int,c:int,r:int)->int =
  m<0 || lrp_get(c,3)!=0 ? m : let k=lrr_next(c,m) in k== -1 ? 0-m-1 :
  lrr_invalid(c,m,k,3584)!=0 ? m :
  let q=k==9 ? (lrp_take(c,91)==1 ? lrp_take(c,93) : 0) :
    k==10 ? lrr_only(c,r) :
    (let n=lrp_integer(c,1) in n==1 || n==2 ? 1 : lrp_bad(c,4)) in (m|(1<<k))+(q&0);
/// Require context diagnostics; optional only and triggerKind are typed and bounded.
effect(mmap) fn lrr_context(c:int,r:int)->int =
  lrp_take(c,123)!=1 ? 0 : let m=lrp_finish(c,iterate(lrr_context_step,4,0,c,r)) in
  (m&512)==0 || lrp_get(c,3)!=0 ? lrp_bad(c,4) : 1;
/// Parse one disabled reason field, not an enabled CodeAction.
effect(mmap) fn lrr_disabled_step(m:int,i:int,c:int)->int =
  m<0 || lrp_get(c,3)!=0 ? m :
  let k=lrr_next(c,m) in k== -1 ? 0-m-1 :
  lrr_invalid(c,m,k,65536)!=0 ? m : (m|65536)+(lrr_nonempty(c)&0);
/// Require one complete nonempty disabled reason.
effect(mmap) fn lrr_disabled(c:int)->int =
  lrp_take(c,123)!=1 ? 0 :
  let m=lrp_finish(c,iterate(lrr_disabled_step,2,0,c)) in m==65536 && lrp_get(c,3)==0 ? 1 : lrp_bad(c,4);
/// Parse discarded versioned document fields from client preview.
effect(mmap) fn lrr_pdoc_step(m:int,i:int,c:int)->int =
  m<0 || lrp_get(c,3)!=0 ? m : let k=lrr_next(c,m) in k== -1 ? 0-m-1 :
  lrr_invalid(c,m,k,4194560)!=0 ? m :
  let z=k==8 ? lrr_uri(c,c+16384) : lrp_integer(c,0) in (m|(1<<k))+(z&0);
/// Validate exact discarded preview document metadata shape.
effect(mmap) fn lrr_pdoc(c:int)->int =
  lrp_take(c,123)!=1 ? 0 :
  let m=lrp_finish(c,iterate(lrr_pdoc_step,3,0,c)) in m==4194560 && lrp_get(c,3)==0 ? 1 : lrp_bad(c,4);
/// Parse discarded range and newText fields, never using either for recomputation.
effect(mmap) fn lrr_pedit_step(m:int,i:int,c:int)->int =
  m<0 || lrp_get(c,3)!=0 ? m : let k=lrr_next(c,m) in k== -1 ? 0-m-1 :
  lrr_invalid(c,m,k,16777280)!=0 ? m :
  let z=k==6 ? lrp_range(c,c+512) : lrp_string(c,c+16384,16384,98306) in (m|(1<<k))+(z&0);
/// Require a complete typed inert TextEdit preview row.
effect(mmap) fn lrr_pedit(c:int)->int =
  lrp_take(c,123)!=1 ? 0 :
  let m=lrp_finish(c,iterate(lrr_pedit_step,3,0,c)) in m==16777280 && lrp_get(c,3)==0 ? 1 : lrp_bad(c,4);
/// Consume a bounded discarded client preview edit array element.
effect(mmap) fn lrr_pedits_step(n:int,i:int,c:int)->int =
  n<0 || lrp_get(c,3)!=0 ? n : lrp_peek(c)==93 ? 0-n-1+(lrp_take(c,93)&0) :
  n>=64 ? n+(lrp_bad(c,2)&0) :
  let s=n==0 ? 1 : lrp_take(c,44) in s!=1 || lrp_peek(c)==93 ? n+(lrp_bad(c,3)&0) :
  lrr_pedit(c)==1 ? n+1 : n;
/// Validate an optional empty through 64-row discarded edit array.
effect(mmap) fn lrr_pedits(c:int)->int =
  lrp_take(c,91)!=1 ? 0 : let n=lrp_finish(c,iterate(lrr_pedits_step,65,0,c)) in
  n>=0 && lrp_get(c,3)==0 ? 1 : lrp_bad(c,4);
/// Parse a discarded document change, never a resource operation.
effect(mmap) fn lrr_pchange_step(m:int,i:int,c:int)->int =
  m<0 || lrp_get(c,3)!=0 ? m : let k=lrr_next(c,m) in k== -1 ? 0-m-1 :
  lrr_invalid(c,m,k,8388640)!=0 ? m :
  let z=k==5 ? lrr_pdoc(c) : lrr_pedits(c) in (m|(1<<k))+(z&0);
/// Require one exact text-document change in client preview metadata.
effect(mmap) fn lrr_pchange(c:int)->int =
  lrp_take(c,123)!=1 ? 0 :
  let m=lrp_finish(c,iterate(lrr_pchange_step,3,0,c)) in m==8388640 && lrp_get(c,3)==0 ? 1 : lrp_bad(c,4);
/// Parse exactly one discarded documentChanges array entry.
effect(mmap) fn lrr_changes(c:int)->int =
  lrp_take(c,91)!=1 || lrr_pchange(c)!=1 ? lrp_bad(c,4) : lrp_take(c,93);
/// Parse the only permitted client preview workspace edit field.
effect(mmap) fn lrr_preview_step(m:int,i:int,c:int)->int =
  m<0 || lrp_get(c,3)!=0 ? m : let k=lrr_next(c,m) in k== -1 ? 0-m-1 :
  lrr_invalid(c,m,k,2097152)!=0 ? m : (m|2097152)+(lrr_changes(c)&0);
/// Validate bounded preview structure without storing any client edit bytes.
effect(mmap) fn lrr_preview(c:int)->int =
  lrp_take(c,123)!=1 ? 0 :
  let m=lrp_finish(c,iterate(lrr_preview_step,2,0,c)) in m==2097152 && lrp_get(c,3)==0 ? 1 : lrp_bad(c,4);
/// Parse the existing ticket schema inline using the canonical wire decoder.
effect(mmap) fn lrr_ticket(c:int,r:int)->int =
  lrp_take(c,123)!=1 ? 0 : let start=lrp_get(c,2) in
  let m=lrp_finish(c,iterate(law_decode_step,21,0,c,r+3072)) in
  m!=2097150 || lrp_get(c,3)!=0 || lrp_get(c,2)-start>=16384 ? lrp_bad(c,4) : 1;
/// Parse only exact versioned action data; client preview is optional and discarded.
effect(mmap) fn lrr_data_step(m:int,i:int,c:int,r:int)->int =
  m<0 || lrp_get(c,3)!=0 ? m : let k=lrr_next(c,m) in k== -1 ? 0-m-1 :
  lrr_invalid(c,m,k,1966080)!=0 ? m :
  let z=k==17 ? lrr_ticket(c,r) : k==18 ?
    (let n=lrp_string(c,c+16384,16,98) in law_not_run(c+16384,n)==1 ? 1 : lrp_bad(c,4)) :
    k==19 ? law_read_true(c) : lrr_preview(c) in (m|(1<<k))+(z&0);
/// Require ticket, not_run and recompile flag; no client proof claim.
effect(mmap) fn lrr_data(c:int,r:int)->int =
  lrp_take(c,123)!=1 ? 0 :
  let m=lrp_finish(c,iterate(lrr_data_step,5,0,c,r)) in
  (m&917504)==917504 && lrp_get(c,3)==0 ? 1 : lrp_bad(c,4);
/// Decode a bounded offer/resolve params union without reliance on method key order.
effect(mmap) fn lrr_params_step(m:int,i:int,c:int,r:int)->int =
  m<0 || lrp_get(c,3)!=0 ? m : let k=lrr_next(c,m) in k== -1 ? 0-m-1 :
  lrr_invalid(c,m,k,61664)!=0 ? m :
  let z=k==5 ? lrr_document(c,r) : k==6 ? lrp_range(c,r+256) : k==7 ? lrr_context(c,r) :
    k==12 ? lrr_nonempty(c) : k==13 ? lrr_kind(c) : k==14 ? lrr_disabled(c) : lrr_data(c,r) in (m|(1<<k))+(z&0);
/// Capture exact params shape; resolve method is checked after all envelope fields.
effect(mmap) fn lrr_params(c:int,r:int)->int =
  lrp_take(c,123)!=1 ? 0 : let m=lrp_finish(c,iterate(lrr_params_step,8,0,c,r)) in
  lrp_get(c,3)!=0 ? 0 : lrp_put(c,5,m);
/// Parse the four exact request envelope fields, not a response or notification.
effect(mmap) fn lrr_root_step(m:int,i:int,c:int,r:int)->int =
  m<0 || lrp_get(c,3)!=0 ? m : let k=lrr_next(c,m) in k== -1 ? 0-m-1 :
  lrr_invalid(c,m,k,30)!=0 ? m :
  let z=k==1 ? (let n=lrp_string(c,c+16384,16,98) in n==3 && ((buf_u64(c+16384,0)&16777215)==3157554) ? 1 : lrp_bad(c,6)) :
    k==2 ? lrr_id(c,r) : k==3 ? lrr_method(c,r) : lrr_params(c,r) in (m|(1<<k))+(z&0);
/// Clear prior ready request and embedded ticket before each parse attempt.
fn lrr_reset(r:int)->int =
  let z=buf_set_u64(r,0,0)+buf_set_u64(r+3072,0,0) in
  lrr_put(lrr_put(lrr_put(r+(z&0),1,0),2,0),7,1);
/// Decode one exact local request body and bind its full immutable raw SHA.
effect(mmap) fn lrr_parse(c:int,r:int,body:int,n:int)->int =
  r<=0 ? 1 : let q=lrr_reset(r) in
  c<=0 || body<=0 || n<=0 || n>266240 ? 2+(q&0) :
  let z=iterate(lrp_reset_step,16,0,c+(q&0)) in
  let p=lrp_put(lrp_put(c+(z&0),0,body),1,n) in lrp_take(p,123)!=1 ? lrp_get(p,3) :
  let m=lrp_finish(p,iterate(lrr_root_step,5,0,p,q)) in
  lrp_get(p,3)!=0 ? lrp_get(p,3) :
  let tail=lrp_peek(p) in lrp_get(p,3)!=0 ? lrp_get(p,3) :
  let method=lrr_get(q,1),shape=lrp_get(p,5) in
  m!=30 || tail!= -1 || lrp_get(p,2)!=n ||
    ((method!=1 || shape!=224) && (method!=2 || shape!=61440)) ? 4 :
  let t=q+3072 in let ready=method==2 ? buf_set_u64(t,0,1) : 0 in
  method==2 && lar_ticket_shape(t+(ready&0))!=1 ? 4+(buf_set_u64(t,0,0)&0) :
  s256f_digest_buf(body,n,q+128)!=0 ? 1+(buf_set_u64(t,0,0)&0) :
  let sealed=lrr_put(lrr_put(q,5,body),6,n) in
  s256f_digest_buf(sealed+8,5112,sealed+5120)!=0 ? 1+(buf_set_u64(t,0,0)&0) :
  0+(lrr_put(sealed,0,1)&0);

// Router work: 4096 checked wire writer + 262144 action staging bytes.
// Negative result means no publication; -1 capacity, -2 stale/authority,
// -3 invalid/spent request, -4 unsupported/semantic shape. No live response.

/// Construct exact response envelope with original typed request id.
fn lrr_header(w:int,r:int)->int =
  let z=buf_set_u64(w+512,0,8102660104549704315)+buf_set_u64(w+512,8,2463519789029139043)+buf_set_u64(w+512,16,63919387910700) in
  let a=law_append(w+(z&0),w+512,22) in
  let b=lrr_get(r,2)==1 ? law_decimal(a,lrr_get(r,3)) : law_string(a,r+512,lrr_get(r,3)) in
  let q=buf_set_u64(b+512,0,8389209344368058924)+buf_set_u64(b+512,8,14882) in
  law_append(b+(q&0),b+512,10);
/// Verify exact offer snapshot identity again before empty result publication.
effect(mmap) fn lrr_offer_current(r:int,bar:int,cache:int,preview:int)->int =
  let p=lsb_authorized(bar,cache,r+1536,lrr_get(r,4)) in
  p<=0 || lsc_get(p,5)!=lsa_get(preview,1) ||
  lsb_ticket_matches(bar,cache,r+1536,lrr_get(r,4),lrr_get(r,8),lrr_get(r,9),lrr_get(r,11),lrr_get(r,10),preview+128)!=1 ? 0 :
  s256f_digest_buf(p+2048,lsc_get(p,5),r+192)!=0 || lsc_equal(r+192,preview+128,32)!=1 ? 0 : 1;
/// Serialize complete disabled response only after canonical action recomputation.
effect(mmap) fn lrr_response(r:int,bar:int,cache:int,preview:int,t:int,out:int,cap:int,w:int,show:int)->int =
  let action=w+4096 in
  let n=show!=0 ? law_encode_action(bar,cache,t,preview,action,262144,w) : 0 in
  n<0 ? (n+(lar_drop(preview,t)&0)) :
  let a=lrr_header(law_init(w,out,cap),r) in
  let b=lrr_get(r,1)==1 ? law_byte(a,91) : a in
  let c=show!=0 ? law_append(b,action,n) : b in
  let d=lrr_get(r,1)==1 ? law_byte(c,93) : c in
  let e=law_byte(d,125) in let len=law_finish(e) in
  len<0 ? -1+(lar_drop(preview,t)&0) :
  show!=0 && lar_preview_valid(bar,cache,t,preview)!=1 ? -2+(law_fail(e)&0)+(lar_drop(preview,t)&0) :
  show==0 && lrr_offer_current(r,bar,cache,preview)!=1 ? -2+(law_fail(e)&0)+(lar_drop(preview,t)&0) :
  show==0 ? len+(lar_drop(preview,t)&0) : len;
/// Resolve exact parsed ticket, never client preview text/range/URI metadata.
effect(mmap) fn lrr_resolve_route(r:int,bar:int,cache:int,preview:int,t:int,out:int,cap:int,w:int)->int =
  let rc=lar_resolve(bar,cache,r+3072,preview,t) in
  rc!=17 ? (rc==19 ? -2 : -4)+(law_fail(w)&0) :
  lrr_response(r,bar,cache,preview,t,out,cap,w,1);
/// Offer only from the exact trusted current document and validated UTF16 selection.
effect(mmap) fn lrr_offer_route(r:int,bar:int,cache:int,preview:int,t:int,out:int,cap:int,w:int)->int =
  let u=lrr_get(r,4),slot=lsb_authorized(bar,cache,r+1536,u) in
  slot<=0 ? -2+(law_fail(w)&0) :
  let v=lsc_get(slot,2) in
  let q=lrr_put(lrr_put(lrr_put(lrr_put(r,8,v),9,lsc_get(slot,4)),10,lsb_get(bar,1)),11,lsb_get(bar,0)) in
  let rc=lar_offer(bar,cache,q+1536,u,v,q+280,preview,t) in
  rc!=0 && rc!=17 ? (rc==19 ? -2 : -4)+(law_fail(w)&0)+(lar_drop(preview,t)&0) :
  lrr_response(q,bar,cache,preview,t,out,cap,w,rc==17 && lrr_get(q,7)!=0 ? 1 : 0);
/// Consume one parse token, recheck immutable request and route solely in memory.
effect(mmap) fn lrr_route(r:int,bar:int,cache:int,preview:int,t:int,out:int,cap:int,w:int)->int =
  w<=0 ? -3+(lar_drop(preview,t)&0) :
  let a=law_init(w,out,cap) in let drop=lar_drop(preview,t) in
  r<=0 || lrr_get(r,0)!=1 ? -3+(law_fail(a)&0)+(drop&0) :
  let q=lrr_put(r,0,0) in
  t<=0 || preview<=0 || t==r+3072 ||
  s256f_digest_buf(q+8,5112,q+5152)!=0 || lsc_equal(q+5120,q+5152,32)!=1 ? -3+(law_fail(a)&0) :
  s256f_digest_buf(lrr_get(q,5),lrr_get(q,6),q+160)!=0 ||
  lsc_equal(q+128,q+160,32)!=1 ? -3+(law_fail(a)&0) :
  let spent=buf_set_u64(q+5120,0,0)+buf_set_u64(q+5120,8,0)+buf_set_u64(q+5120,16,0)+buf_set_u64(q+5120,24,0) in
  lrr_get(q,1)==1 ? lrr_offer_route(q+(spent&0),bar,cache,preview,t,out,cap,a) :
  lrr_get(q,1)==2 ? lrr_resolve_route(q+(spent&0),bar,cache,preview,t,out,cap,a) : -3+(law_fail(a)&0);
