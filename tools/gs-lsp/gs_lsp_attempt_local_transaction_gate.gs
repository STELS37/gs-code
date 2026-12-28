import "tools/gs-lsp/lsp_attempt_local_diagnostic_transaction.gs"
import "tools/gs-lsp/gs_lsp_attempt_bound_plan_gate.gs"

// Local pure snapshot state transition conformance. Actual fixed compiler
// captures supply initial failure/success; altered attempt IDs and unknown
// logs are synthetic witnesses, never separate claimed invocations.

/// Access one fixed transaction probe buffer.
fn ltx_ptr(t:int,i:int)->int = ldp_get(t,i);
/// Allocate bounded distinct fixture arenas.
effect(mmap) fn ltx_alloc(ok:int,i:int,t:int)->int =
  ok!=1 ? 0 : let n=i==2 ? 1000000 : i==3 || i==4 || i==6 || i==7 || i==9 || i==10 ? 8192 :
    i==5 || i==8 || i==11 || (i>=23 && i<=26) ? 1024 :
    i>=12 && i<=22 ? 65536 : i==28 ? 65536 : 4096 in
  lpg_allocate(t,i,n);
/// Snapshot exact input state hash before nonmutating operation.
effect(mmap) fn ltx_save(t:int,s:int)->int = ldat_sha(s,65536,ltx_ptr(t,2),ltx_ptr(t,27));
/// Compare current input state to previously captured exact bytes.
effect(mmap) fn ltx_same(t:int,s:int)->int =
  let w=ltx_ptr(t,2),h=ltx_ptr(t,27) in ldat_sha(s,65536,w,h+32)==1 && lsc_equal(h,h+32,32)==1 ? 1 : 0;
/// Capture exact cache, barrier and declared manifest bytes for local nonmutation check.
effect(mmap) fn ltx_ctx_save(t:int,c:int)->int =
  let h=ltx_ptr(t,27)+128 in s256f_digest_buf(lpg_ctx(c,0),lsc_cache_bytes(),h)==0 &&
    s256f_digest_buf(lpg_ctx(c,2),4096,h+32)==0 && s256f_digest_buf(lpg_ctx(c,3),ldm_manifest_bytes(),h+64)==0 ? 1 : 0;
/// Check local source authority was not mutated by synthetic transaction operations.
effect(mmap) fn ltx_ctx_same(t:int,c:int)->int =
  let h=ltx_ptr(t,27)+128 in s256f_digest_buf(lpg_ctx(c,0),lsc_cache_bytes(),h+96)==0 &&
    s256f_digest_buf(lpg_ctx(c,2),4096,h+128)==0 && s256f_digest_buf(lpg_ctx(c,3),ldm_manifest_bytes(),h+160)==0 &&
    lsc_equal(h,h+96,96)==1 ? 1 : 0;
/// Require whole rejected output state zero.
fn ltx_zero(s:int)->int = iterate(ldm_zero_byte_step,65536,1,s);
/// Build exact current local attempt and plan receipt for chosen fixture context.
effect(mmap) fn ltx_build(c:int,a:int,p:int,b:int,w:int)->int =
  lat_bind(c,a)==0 && lab_bind(c,a,p,b,w)==0 && lab_verify(c,a,p,b,w)==0 ? 1 : 0;
/// Offer exact attempt-derived transaction into distinct output snapshot.
effect(mmap) fn ltx_offer(c:int,a:int,p:int,b:int,id:int,s:int,out:int,w:int)->int =
  ldtx_offer(lpg_ctx(c,2),lpg_ctx(c,0),lpg_ctx(c,3),lpg_ctx(c,5),a,p,b,id,s,out,w);
/// Receive exact synthetic wrapper acknowledgment into distinct output snapshot.
effect(mmap) fn ltx_receive(c:int,a:int,p:int,b:int,ack:int,s:int,out:int,w:int)->int =
  ldtx_receive(lpg_ctx(c,2),lpg_ctx(c,0),lpg_ctx(c,3),lpg_ctx(c,5),a,p,b,ack,s,out,w);
/// Query wholly acknowledged exact current local transaction; no editor authority.
effect(mmap) fn ltx_active(c:int,a:int,p:int,b:int,s:int,w:int)->int =
  ldtx_active(lpg_ctx(c,2),lpg_ctx(c,0),lpg_ctx(c,3),lpg_ctx(c,5),a,p,b,s,w);
/// Rebuild a synthetic alternate attempt ID over identical capture/manifest.
effect(mmap) fn ltx_alt(c:int,id:int,a:int,p:int,b:int,w:int)->int =
  let input=lpg_ctx(c,5),old=ldp_get(input,1),z=buf_set_u64(input,8,id) in
  let ok=ltx_build(c+(z&0),a,p,b,w) in ok+(buf_set_u64(input,8,old)&0);
/// Rebind exact alternate capture ID only for testing its own validation.
fn ltx_set_id(c:int,id:int)->int = buf_set_u64(lpg_ctx(c,5),8,id)&0;
/// Initial actual failure + same-plan alternate attempt cannot reuse local ACK.
effect(mmap) fn ltx_failure(t:int)->int =
  let c=ltx_ptr(t,0),w=ltx_ptr(t,2),a=ltx_ptr(t,3),p=ltx_ptr(t,4),b=ltx_ptr(t,5),
    aa=ltx_ptr(t,9),ap=ltx_ptr(t,10),ab=ltx_ptr(t,11),s0=ltx_ptr(t,12),s1=ltx_ptr(t,13),
    s2=ltx_ptr(t,14),tmp=ltx_ptr(t,20),ack=ltx_ptr(t,23),bad=ltx_ptr(t,26) in
  ltx_build(c,a,p,b,w)!=1 || ltx_alt(c,1003,aa,ap,ab,w)!=1 || lsc_equal(p,ap,8192)!=1 ||
    lsc_equal(a,aa,8192)!=0 || lsc_equal(b,ab,1024)!=0 || ldtx_init(s0,77,w)!=0 ? 51 :
  ltx_ctx_save(t,c)!=1 || ltx_save(t,s0)!=1 || ltx_offer(c,a,p,b,2001,s0,s0,w)!=201 ||
    ltx_same(t,s0)!=1 || ltx_offer(c,a,p,b,2001,s0,s1,w)!=17 || ltx_same(t,s0)!=1 ||
    ldtx_state_shape(s1,w)!=1 || ldp_get(s1,6)!=1 || ldp_get(s1,7)!=1 || ldp_get(s1,9)!=0 ||
    ltx_active(c,a,p,b,s1,w)!=0 ? 52 :
  ltx_save(t,s1)!=1 || ltx_offer(c,a,p,b,2001,s1,tmp,w)!=18 || lsc_equal(tmp,s1,65536)!=1 ||
    ltx_same(t,s1)!=1 || ldtx_ack_make(s1,0,ack,w)!=0 ? 53 :
  let z=ltx_set_id(c,1003) in
  ltx_receive(c+(z&0),aa,ap,ab,ack,s1,tmp,w)!=20 || ltx_zero(tmp)!=1 ||
    ltx_offer(c,aa,ap,ab,2001,s1,tmp,w)!=20 || ltx_zero(tmp)!=1 ||
    ltx_offer(c,aa,ap,ab,2002,s1,tmp,w)!=20 || ltx_zero(tmp)!=1 || ltx_same(t,s1)!=1 ? 54 :
  let restore=ltx_set_id(c,1001),copy=buf_copy(bad,ack,1024),mut=buf_set_byte(bad,160,(buf_byte(bad,160)^1)) in
  ltx_receive(c+((restore+copy+mut)&0),a,p,b,bad,s1,tmp,w)!=20 || ltx_zero(tmp)!=1 ||
    ltx_same(t,s1)!=1 ? 55 :
  ltx_receive(c,a,p,b,ack,s1,s2,w)!=22 || ltx_same(t,s1)!=1 || ldp_get(s2,6)!=2 ||
    ldp_get(s2,9)!=2001 || ldp_get(s2,10)!=1001 || ltx_active(c,a,p,b,s2,w)<=0 ? 56 :
  ltx_save(t,s2)!=1 || ltx_receive(c,a,p,b,ack,s2,tmp,w)!=18 || lsc_equal(tmp,s2,65536)!=1 ||
    ltx_same(t,s2)!=1 ? 57 :
  let z=ltx_set_id(c,1003) in
  ltx_active(c+(z&0),aa,ap,ab,s2,w)!=0 || ltx_offer(c,aa,ap,ab,2002,s2,tmp,w)!=20 ||
    ltx_zero(tmp)!=1 || ltx_same(t,s2)!=1 || ltx_ctx_same(t,c)!=1 ? 58 : 0+(ltx_set_id(c,1001)&0);
/// Actual successful declared clear uses both local synthetic ACKs atomically.
effect(mmap) fn ltx_success(t:int)->int =
  let c=ltx_ptr(t,1),w=ltx_ptr(t,2),a=ltx_ptr(t,6),p=ltx_ptr(t,7),b=ltx_ptr(t,8),
    aa=ltx_ptr(t,9),ap=ltx_ptr(t,10),ab=ltx_ptr(t,11),prev=ltx_ptr(t,14),
    s3=ltx_ptr(t,15),s4=ltx_ptr(t,16),s5=ltx_ptr(t,17),tmp=ltx_ptr(t,20),
    ack0=ltx_ptr(t,24),ack1=ltx_ptr(t,25),oldack=ltx_ptr(t,23) in
  ltx_build(c,a,p,b,w)!=1 || ltx_ctx_save(t,c)!=1 || ltx_save(t,prev)!=1 || ltx_offer(c,a,p,b,2002,prev,s3,w)!=17 ||
    ltx_same(t,prev)!=1 || ldp_get(s3,7)!=2 || ldp_get(s3,9)!=2001 ||
    lsc_equal(ldtx_committed(s3),ldtx_committed(prev),2048)!=1 ||
    ltx_active(c,a,p,b,s3,w)!=0 || ldtx_ack_make(s3,0,ack0,w)!=0 || ldtx_ack_make(s3,1,ack1,w)!=0 ? 59 :
  ltx_save(t,s3)!=1 || ltx_receive(c,a,p,b,ack1,s3,s4,w)!=21 || ltx_same(t,s3)!=1 ||
    ldp_get(s4,6)!=1 || ldp_get(s4,8)!=2 || ldp_get(s4,9)!=2001 ||
    lsc_equal(ldtx_committed(s4),ldtx_committed(prev),2048)!=1 || ltx_active(c,a,p,b,s4,w)!=0 ? 60 :
  ltx_save(t,s4)!=1 || ltx_receive(c,a,p,b,ack1,s4,tmp,w)!=18 || lsc_equal(tmp,s4,65536)!=1 ||
    ltx_receive(c,a,p,b,oldack,s4,tmp,w)!=19 || ltx_zero(tmp)!=1 || ltx_same(t,s4)!=1 ? 61 :
  ltx_alt(c,1004,aa,ap,ab,w)!=1 || lsc_equal(p,ap,8192)!=1 || lsc_equal(b,ab,1024)!=0 ? 62 :
  let z=ltx_set_id(c,1004) in
  ltx_receive(c+(z&0),aa,ap,ab,ack0,s4,tmp,w)!=20 || ltx_zero(tmp)!=1 || ltx_same(t,s4)!=1 ? 63 :
  let restore=ltx_set_id(c,1002) in
  ltx_receive(c+(restore&0),a,p,b,ack0,s4,s5,w)!=22 || ltx_same(t,s4)!=1 ||
    ldp_get(s5,6)!=2 || ldp_get(s5,8)!=3 || ldp_get(s5,9)!=2002 || ldp_get(s5,10)!=1002 ||
    ltx_active(c,a,p,b,s5,w)<=0 || ltx_ctx_same(t,c)!=1 ? 64 : 0;
/// Bind new synthetic local compile/attempt IDs to exact captured bytes, not an actual new invocation.
effect(mmap) fn ltx_rebind(c:int,cid:int,aid:int,a:int,p:int,b:int,w:int)->int =
  let mi=lpg_ctx(c,8),m=lpg_ctx(c,3),z=buf_set_u64(mi,24,cid)+ltx_set_id(c,aid) in
  ldm_bind(lpg_ctx(c,2),lpg_ctx(c,0),mi+(z&0),m,w)!=0 ? 0 : ltx_build(c,a,p,b,w);
/// Unlocated synthetic failure creates no groups and retains prior committed bytes.
effect(mmap) fn ltx_nogroups(t:int)->int =
  let c=ltx_ptr(t,0),w=ltx_ptr(t,2),a=ltx_ptr(t,9),p=ltx_ptr(t,10),b=ltx_ptr(t,11),
    old=ltx_ptr(t,17),out=ltx_ptr(t,18),tmp=ltx_ptr(t,20),ack=ltx_ptr(t,26),input=lpg_ctx(c,5) in
  let err=ldp_get(input,10),n=ldp_get(input,11),line=ldat_find(err,0,n,10)+1 in
  line<=0 || line>=n ? 65 :
  let z=buf_set_u64(input,80,err+line)+buf_set_u64(input,88,n-line) in
  ltx_rebind(c+(z&0),103,1003,a,p,b,w)!=1 || lab_unlocated(a,p,b,18)!=1 ||
    ltx_save(t,old)!=1 || ltx_offer(c,a,p,b,2003,old,out,w)!=23 ||
    ltx_same(t,old)!=1 || ldp_get(out,6)!=4 || ldp_get(out,7)!=0 || ldp_get(out,9)!=2002 ||
    lsc_equal(ldtx_committed(out),ldtx_committed(old),2048)!=1 || ldtx_ack_make(out,0,ack,w)!=20 ||
    iterate(ldm_zero_byte_step,1024,1,ack)!=1 || ltx_active(c,a,p,b,out,w)!=0 ? 66 :
  ltx_offer(c,a,p,b,2003,out,tmp,w)!=18 || lsc_equal(out,tmp,65536)!=1 ? 67 :
  0+((buf_set_u64(input,80,err)+buf_set_u64(input,88,n))&0);
/// Close and reopen exact same local snapshot bytes/version; epoch invalidates attempt.
effect(mmap) fn ltx_reopen(c:int)->int =
  let mi=lpg_ctx(c,8)+256,uri=ldp_get(mi,0),u=ldp_get(mi,1),cache=lpg_ctx(c,0),bar=lpg_ctx(c,2),
    tok=lpg_ctx(c,9)+2048,tn=lat_token(tok,2,0) in
  lsc_close(cache,uri,u)!=0 || lsc_open(cache,uri,u,1,tok,tn,lpg_ctx(c,1))!=0 ||
    lsb_mark(bar,cache,uri,u)!=1 ? 0 : 1;
/// Recompute outer integrity seal in a synthetic mutated state, not authority.
effect(mmap) fn ltx_reseal(s:int,w:int)->int =
  ldtx_digest(s,65536,192,w,w+965536)!=1 ? 0 : 1+(buf_copy(s+192,w+965536,32)&0);
/// Even resealed outer state must reject mismatched actual embedded plan/batch identity.
effect(mmap) fn ltx_invariant_mut(s:int,tmp:int,w:int)->int =
  let cp=buf_copy(tmp,s,65536),pl=ldtx_planner(tmp),a=ldq_state_slot(pl,ldp_get(pl,4)) in
  let z=buf_set_byte(a,513,buf_byte(a,513)^1) in
  ltx_reseal(tmp+((cp+z)&0),w)!=1 || ldtx_state_shape(tmp,w)!=0 ? 0 :
  let cp=buf_copy(tmp,s,65536),t=ldtx_pending(tmp),z=buf_set_byte(t,416,buf_byte(t,416)^1) in
  ldtx_digest(t+((cp+z)&0),2048,384,w,w+965536)!=1 ? 0 :
  let q=buf_copy(t+384,w+965536,32)+buf_copy(tmp+128,w+965536,32) in
  ltx_reseal(tmp+(q&0),w)==1 && ldtx_state_shape(tmp,w)==0 ? 1 : 0;
/// Explicit abort and stale exact pending ACK preserve prior committed bytes.
effect(mmap) fn ltx_abort_stale(t:int)->int =
  let c=ltx_ptr(t,1),w=ltx_ptr(t,2),a=ltx_ptr(t,9),p=ltx_ptr(t,10),b=ltx_ptr(t,11),
    old=ltx_ptr(t,18),pending=ltx_ptr(t,19),partial=ltx_ptr(t,21),aborted=ltx_ptr(t,22),tmp=ltx_ptr(t,20),
    ack0=ltx_ptr(t,24),ack1=ltx_ptr(t,25) in
  ltx_rebind(c,104,1004,a,p,b,w)!=1 || ltx_offer(c,a,p,b,2004,old,pending,w)!=17 ||
    ldtx_ack_make(pending,0,ack0,w)!=0 || ldtx_ack_make(pending,1,ack1,w)!=0 ||
    ltx_receive(c,a,p,b,ack0,pending,partial,w)!=21 || ldp_get(partial,8)!=1 ? 68 :
  ltx_save(t,partial)!=1 || ldtx_abort(partial,2004,aborted,w)!=24 || ltx_same(t,partial)!=1 ||
    ldp_get(aborted,6)!=3 || ldp_get(aborted,9)!=2002 ||
    lsc_equal(ldtx_committed(aborted),ldtx_committed(old),2048)!=1 ||
    ldtx_abort(aborted,2004,tmp,w)!=18 || lsc_equal(tmp,aborted,65536)!=1 ? 69 :
  ltx_reopen(c)!=1 || ltx_receive(c,a,p,b,ack1,partial,tmp,w)!=19 ||
    ltx_same(t,partial)!=1 || ldtx_state_shape(tmp,w)!=1 || ldp_get(tmp,6)!=3 ||
    ldp_get(tmp,9)!=2002 || lsc_equal(ldtx_committed(tmp),ldtx_committed(old),2048)!=1 ||
    ltx_active(c,a,p,b,tmp,w)!=0 || lsc_equal(tmp,aborted,65536)!=1 ? 70 :
  let v=buf_byte(tmp,193),z=buf_set_byte(tmp,193,v^1) in
  ldtx_state_shape(tmp+(z&0),w)!=0 || ldtx_state_shape(aborted,w)!=1 ||
    ltx_invariant_mut(aborted,tmp,w)!=1 ? 71 :
  let cp=buf_copy(tmp,aborted,65536) in ldtx_init(tmp+(cp&0),77,w)!=20 ||
    lsc_equal(tmp,aborted,65536)!=1 || ldtx_init(tmp,78,w)!=0 ||
    ldp_get(tmp,1)!=78 || ldp_get(tmp,6)!=0 || ldtx_state_shape(tmp,w)!=1 ? 72 : 0;
/// Emit exact actual-case state snapshots and ACK wrappers for independent local oracle.
effect(write) fn ltx_emit_step(ok:int,i:int,t:int)->int =
  ok!=1 ? 0 : let ptr=i<5 ? ltx_ptr(t,13+i) : i<8 ? ltx_ptr(t,23+i-5) : ltx_ptr(t,3+i-8),
    size=i<5 ? 65536 : i<8 ? 1024 : (i==10 || i==13 ? 1024 : 8192) in
  sys_write(1,ptr,size)==size ? 1 : 0;
/// Replay exact actual capture and synthetic immutable transaction state corpus.
effect(openat,read,close,mmap,write,exit_group) fn transaction_main()->int =
  cli_argc()!=4 && cli_argc()!=5 ? sys_exit(201) :
  let t=sys_mmap_rw(4096),exe=cli_argv_ptr(3),emit=cli_argc()==5 ? buf_byte(cli_argv_ptr(4),0)-48 : 0 in
  emit!=0 && emit!=1 ? sys_exit(201) :
  t<=0 || iterate(ltx_alloc,29,1,t)!=1 ||
    lat_prepare(ltx_ptr(t,0),cli_argv_ptr(1),exe,1)!=1 ||
    lat_prepare(ltx_ptr(t,1),cli_argv_ptr(2),exe,2)!=1 ? sys_exit(50) :
  let f=ltx_failure(t) in f!=0 ? sys_exit(f) :
  let s=ltx_success(t) in s!=0 ? sys_exit(s) :
  emit==1 ? sys_exit(iterate(ltx_emit_step,14,1,t)==1 ? 0 : 201) :
  let u=ltx_nogroups(t) in u!=0 ? sys_exit(u) :
  let a=ltx_abort_stale(t) in a!=0 ? sys_exit(a) :
  let q=sys_write(1,"GS_LSP_ATTEMPT_LOCAL_TX=PASS_ATOMIC_ALLGROUP_ALTERNATE_STALE_NO_AUTHORITY\n",74) in sys_exit(q==74 ? 0 : 201);
