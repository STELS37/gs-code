import "tools/gs-lsp/lsp_attempt_bound_diagnostic_plan.gs"
import "tools/gs-lsp/lsp_diagnostic_plan_ack.gs"

// Caller-owned immutable local transaction snapshot. Each operation stages
// an entire distinct output state; input state never mutates. No editor,
// transport, actual publication, automatic commit to caller memory, or
// crash/concurrent persistence. All-group synthetic ACK only. Binds exact
// verified sampled attempt identity even when canonical plan bytes coincide.
// Actual consumed compiler graph unknown; semantic_validation:not_run.
//
// State65536: header4096, planner20480 @4096, ACK28672 @24576,
// pending tx2048 @53248, committed tx2048 @55296, rest zero.
// Header schema/session/generation/last tx/last attempt/last compile/phase/
// group count/ACK mask/committed tx/attempt/compile; pending+128, committed
// +160, full state seal+192. Internal ACK phase:1 pending,2 all-acked,
// 3 aborted,4 no groups; prior committed bytes survive new pending/abort.
// Tx2048: schema,tx,attempt,cid,session,barrier gen,planner gen,count,mask,
// mode,outcome,local scope1,actual graph0,semantic_validation0. Seals at128
// manifest,160 attempt,192 binding,224 plan,256 full attempt SHA,288 full
// binding SHA,320 batch seal,352 planner header,384 tx seal,416 full batch,
// 448 seed,480 stage manifest,512 argv. No authority.
// ACK1024: header schema/tx/attempt/cid/session/ord/count/mode; tx seal+128,
// attempt binding+160, raw ACK SHA+192, wrapper seal+224, plan+256,batch+288,
// underlying exact local ACK512 @512. Exact wrapper and attempt checked.
// Result17 offer pending,18 exact duplicate,19 stale/old,20 invalid,21
// partial ACK,22 all local ACK,23 no groups,24 abort,201 capacity/internal.
// Rejected output all zero except stale exact pending ACK returns a valid
// aborted output snapshot (19); caller must explicitly choose new snapshot.
// Distinct buffers, serial calls. Work1000000.

/// Return fixed immutable state bytes.
fn ldtx_state_bytes()->int = 65536;
/// Return required caller-owned work arena.
fn ldtx_work_bytes()->int = 1000000;
/// Return fixed synthetic wrapper acknowledgment bytes.
fn ldtx_ack_bytes()->int = 1024;
/// Locate embedded local planner state.
fn ldtx_planner(s:int)->int = s+4096;
/// Locate embedded local ACK state.
fn ldtx_ackstate(s:int)->int = s+24576;
/// Locate current offered transaction receipt.
fn ldtx_pending(s:int)->int = s+53248;
/// Locate last wholly acknowledged transaction receipt.
fn ldtx_committed(s:int)->int = s+55296;
/// Clear distinct output state without changing caller's input.
fn ldtx_drop(out:int,code:int)->int = code+(iterate(ldp_zero_step,8192,0,out)&0);
/// Hash exact fixed receipt with selected seal zeroed.
effect(mmap) fn ldtx_digest(p:int,n:int,off:int,w:int,out:int)->int =
  let t=w+900000,z=buf_copy(t,p,n),q=iterate(ldp_zero_step,4,0,t+off+(z&0)) in
  ldat_sha(t+(q&0),n,w,out);
/// Validate immutable transaction receipt shape and integrity, not authentication.
effect(mmap) fn ldtx_receipt_shape(t:int,w:int)->int =
  t<=0 || ldp_get(t,0)!=1 || ldp_get(t,1)<=0 || ldp_get(t,2)<=0 || ldp_get(t,3)<=0 ||
  ldp_get(t,4)<=0 || ldp_get(t,5)<=0 || ldp_get(t,6)<=0 || ldp_get(t,7)<0 || ldp_get(t,7)>4 ||
  ldp_get(t,8)<0 || ldp_get(t,8)>15 || ldp_get(t,7)!=iterate(ldaa_count_step,4,0,ldp_get(t,8)) ||
  (ldp_get(t,9)!=1 && ldp_get(t,9)!=2) || ldp_get(t,10)<1 || ldp_get(t,10)>3 ||
  (ldp_get(t,9)==2 && (ldp_get(t,10)!=1 || ldp_get(t,7)==0)) ||
  (ldp_get(t,9)==1 && ldp_get(t,10)==1) ||
  ldp_get(t,11)!=1 || ldp_get(t,12)!=0 || ldp_get(t,13)!=0 ||
  iterate(ldm_zero_byte_step,16,1,t+112)!=1 || iterate(ldm_zero_byte_step,1504,1,t+544)!=1 ||
  ldtx_digest(t,2048,384,w,w+965536)!=1 || lsc_equal(t+384,w+965536,32)!=1 ? 0 : 1;
/// Verify that embedded exact planner and ACK identities match current transaction.
effect(mmap) fn ldtx_pending_shape(s:int,w:int)->int =
  let a=ldtx_ackstate(s),p=ldtx_planner(s),t=ldtx_pending(s),batch=a+4096 in
  ldtx_receipt_shape(t,w)!=1 || ldp_get(t,1)!=ldp_get(s,3) || ldp_get(t,2)!=ldp_get(s,4) ||
  ldp_get(t,3)!=ldp_get(s,5) || ldp_get(t,4)!=ldp_get(s,1) ||
  ldp_get(t,6)!=ldp_get(p,3) || ldp_get(t,7)!=ldp_get(s,7) ||
  ldp_get(a,2)!=ldp_get(t,1) || ldp_get(a,3)!=ldp_get(s,6) ||
  ldp_get(a,5)!=ldp_get(s,7) || ldp_get(a,4)!=ldp_get(s,8) ||
  ldp_get(t,8)!=ldp_get(batch,2) || ldp_get(t,9)!=ldp_get(batch,3) ||
  ldp_get(t,3)!=ldp_get(p,2) || lsc_equal(t+384,s+128,32)!=1 ||
  lsc_equal(t+320,batch+224,32)!=1 || lsc_equal(t+352,p+192,32)!=1 ||
  lsc_equal(t+224,p+160,32)!=1 || lsc_equal(t+128,p+128,32)!=1 ? 0 :
  let active=ldq_state_slot(p,ldp_get(p,4)) in
  ldq_digest(active,w,w+969000)!=1 || lsc_equal(w+969000,t+224,32)!=1 ||
    lsc_equal(active+160,t+224,32)!=1 || ldat_sha(batch,8192,w,w+969000)!=1 ||
    lsc_equal(w+969000,t+416,32)!=1 ? 0 : 1;
/// Verify retained wholly acknowledged receipt independent of current pending phase.
effect(mmap) fn ldtx_committed_shape(s:int,w:int)->int =
  let a=ldtx_ackstate(s),t=ldtx_committed(s),id=ldp_get(s,9) in
  id==0 ? (ldp_get(a,6)==0 && ldp_get(s,10)==0 && ldp_get(s,11)==0 &&
    iterate(ldm_zero_byte_step,32,1,s+160)==1 && iterate(ldm_zero_byte_step,2048,1,t)==1 ? 1 : 0) :
  id!=ldp_get(a,6) || ldtx_receipt_shape(t,w)!=1 || ldp_get(t,1)!=id ||
    ldp_get(t,2)!=ldp_get(s,10) || ldp_get(t,3)!=ldp_get(s,11) ||
    lsc_equal(t+384,s+160,32)!=1 || lsc_equal(t+320,a+160,32)!=1 ||
    (ldp_get(s,6)==2 && lsc_equal(t,ldtx_pending(s),2048)!=1) ? 0 :
    let batch=ldaa_slot(a,ldp_get(a,10)) in
    ldat_sha(batch,8192,w,w+969000)!=1 || lsc_equal(w+969000,t+416,32)!=1 ? 0 : 1;
/// Validate complete immutable local state and all embedded sealed state.
effect(mmap) fn ldtx_state_shape(s:int,w:int)->int =
  s<=0 || w<=0 || ldp_get(s,0)!=1 || ldp_get(s,1)<=0 || ldp_get(s,2)<0 ||
  ldp_get(s,3)<0 || ldp_get(s,6)<0 || ldp_get(s,6)>4 ||
  iterate(ldm_zero_byte_step,32,1,s+96)!=1 || iterate(ldm_zero_byte_step,3872,1,s+224)!=1 ||
  iterate(ldm_zero_byte_step,8192,1,s+57344)!=1 ||
  ldtx_digest(s,65536,192,w,w+965536)!=1 || lsc_equal(s+192,w+965536,32)!=1 ? 0 :
  let p=ldtx_planner(s),a=ldtx_ackstate(s),phase=ldp_get(s,6) in
  ldq_state_shape(p,w)!=1 || ldaa_state_shape(a,w)!=1 ||
  ldp_get(p,1)!=ldp_get(s,1) || ldp_get(a,1)!=ldp_get(s,1) ? 0 :
  phase==0 ?
    (ldp_get(s,2)==0 && ldp_get(s,3)==0 && ldp_get(s,4)==0 && ldp_get(s,5)==0 &&
     ldp_get(s,7)==0 && ldp_get(s,8)==0 && ldp_get(p,2)==0 && ldp_get(a,2)==0 &&
     iterate(ldm_zero_byte_step,32,1,s+128)==1 && iterate(ldm_zero_byte_step,2048,1,ldtx_pending(s))==1 &&
     ldtx_committed_shape(s,w)==1 ? 1 : 0) :
  ldp_get(s,2)>0 && ldtx_pending_shape(s,w)==1 && ldtx_committed_shape(s,w)==1 ? 1 : 0;
/// Seal a staged complete snapshot, dropping all output on invalid internal shape.
effect(mmap) fn ldtx_finish(out:int,w:int,rc:int)->int =
  ldtx_digest(out,65536,192,w,w+965536)!=1 ? ldtx_drop(out,201) :
  let z=buf_copy(out+192,w+965536,32) in
  ldtx_state_shape(out+(z&0),w)!=1 ? ldtx_drop(out,20) : rc;
/// Initialize fresh isolated session snapshot; no external mutation.
effect(mmap) fn ldtx_init(out:int,session:int,w:int)->int =
  out<=0 || w<=0 || session<=0 ? 201 :
  ldp_get(out,0)==1 && (ldtx_state_shape(out,w)!=1 || session<=ldp_get(out,1)) ? 20 :
  let z=ldtx_drop(out,0) in
  ldq_init(ldtx_planner(out+(z&0)),session,w)!=0 || ldaa_init(ldtx_ackstate(out),session,w)!=0 ? ldtx_drop(out,20) :
  let q=buf_set_u64(out,0,1)+buf_set_u64(out,8,session) in ldtx_finish(out+(q&0),w,0);
/// Build immutable attempt-bound transaction receipt from exact staged local planner/ACK.
effect(mmap) fn ldtx_receipt(a:int,p:int,b:int,planner:int,batch:int,txid:int,t:int,w:int)->int =
  let z=iterate(ldp_zero_step,256,0,t) in
  let q=buf_set_u64(t,0,1)+buf_set_u64(t,8,txid)+buf_set_u64(t,16,ldp_get(a,2))+
    buf_set_u64(t,24,ldp_get(a,5))+buf_set_u64(t,32,ldp_get(a,3))+buf_set_u64(t,40,ldp_get(a,4))+
    buf_set_u64(t,48,ldp_get(planner,3))+buf_set_u64(t,56,ldp_get(batch,1))+buf_set_u64(t,64,ldp_get(batch,2))+
    buf_set_u64(t,72,ldp_get(p,1))+buf_set_u64(t,80,ldp_get(a,1))+buf_set_u64(t,88,1)+
    buf_copy(t+128,a+256,32)+buf_copy(t+160,a+512,32)+buf_copy(t+192,b+448,32)+buf_copy(t+224,p+160,32)+
    buf_copy(t+320,batch+224,32)+buf_copy(t+352,planner+192,32)+buf_copy(t+448,a+288,64)+buf_copy(t+512,a+352,32) in
  ldat_sha(a+(z&0),8192,w,t+256)!=1 || ldat_sha(b+(q&0),1024,w,t+288)!=1 ||
    ldat_sha(batch,8192,w,t+416)!=1 || ldtx_digest(t,2048,384,w,w+965536)!=1 ? 0 :
  1+(buf_copy(t+384,w+965536,32)&0);
/// Match supplied exact attempt and plan binding to retained transaction identity.
effect(mmap) fn ldtx_match(t:int,a:int,p:int,b:int,w:int)->int =
  a<=0 || p<=0 || b<=0 || ldp_get(a,2)!=ldp_get(t,2) || ldp_get(a,5)!=ldp_get(t,3) ||
  ldp_get(a,3)!=ldp_get(t,4) || lsc_equal(a+512,t+160,32)!=1 || lsc_equal(b+448,t+192,32)!=1 ||
  lsc_equal(p+160,t+224,32)!=1 || lsc_equal(a+256,t+128,32)!=1 ? 0 :
  ldat_sha(a,8192,w,w+969000)!=1 || lsc_equal(t+256,w+969000,32)!=1 ||
  ldat_sha(b,1024,w,w+969000)!=1 || lsc_equal(t+288,w+969000,32)!=1 ? 0 : 1;
/// Derive new immutable phase header after exact local ACK state transition.
effect(mmap) fn ldtx_phase(out:int,w:int,rc:int)->int =
  let a=ldtx_ackstate(out),phase=ldp_get(a,3),gen=ldp_get(out,2),t=ldtx_pending(out) in
  gen>=9223372036854775806 ? ldtx_drop(out,201) :
  let z=buf_set_u64(out,16,gen+1)+buf_set_u64(out,48,phase)+buf_set_u64(out,56,ldp_get(a,5))+
    buf_set_u64(out,64,ldp_get(a,4)) in
  let q=phase==2 ? (buf_copy(ldtx_committed(out),t,2048)+buf_set_u64(out,72,ldp_get(t,1))+
    buf_set_u64(out,80,ldp_get(t,2))+buf_set_u64(out,88,ldp_get(t,3))+buf_copy(out+160,t+384,32)) : 0 in
  ldtx_finish(out+((z+q)&0),w,rc);
/// Stage exact attempt-bound planner commit plus synthetic ACK offer; no caller state mutation.
effect(mmap) fn ldtx_offer(bar:int,cache:int,m:int,input:int,a:int,p:int,b:int,txid:int,s:int,out:int,w:int)->int =
  out<=0 || out==s || w<=0 ? 201 : let clear=ldtx_drop(out,0) in
  ldtx_state_shape(s,w)!=1 || txid<=0 ? 20+(clear&0) :
  let verify=ldab_verify(bar,cache,m,input,a,p,b,w) in verify!=0 ? verify :
  let last=ldp_get(s,3),phase=ldp_get(s,6),aid=ldp_get(a,2),cid=ldp_get(a,5) in
  ldp_get(a,3)!=ldp_get(s,1) ? 20 : txid<last || aid<ldp_get(s,4) || cid<ldp_get(s,5) ? 19 :
  txid==last ? (ldtx_match(ldtx_pending(s),a,p,b,w)!=1 ? 20 : phase==3 ? 19 : 18+(buf_copy(out,s,65536)&0)) :
  phase==1 || aid<=ldp_get(s,4) || cid<=ldp_get(s,5) ? 20 :
  let cp=buf_copy(out,s,65536),x=w+840000,y=w+841000,pl=ldtx_planner(out),ast=ldtx_ackstate(out),batch=w+970000 in
  ldab_input(a,input,x+(cp&0),y)==0 || ldq_commit(bar,cache,m,x,p,pl,w)!=17 ||
    ldaa_build(bar,cache,m,pl,txid,batch,w)!=0 ? ldtx_drop(out,20) :
  let offered=ldaa_offer(bar,cache,m,pl,batch,ast,w) in
  offered!=17 && offered!=23 ? ldtx_drop(out,offered) :
  let t=ldtx_pending(out) in ldtx_receipt(a,p,b,pl,batch,txid,t,w)!=1 ? ldtx_drop(out,20) :
  let z=buf_set_u64(out,24,txid)+buf_set_u64(out,32,aid)+buf_set_u64(out,40,cid)+buf_copy(out+128,t+384,32) in
  ldtx_phase(out+(z&0),w,offered);
/// Build exact synthetic ACK wrapper from current retained transaction and ordinal.
effect(mmap) fn ldtx_ack_make(s:int,ord:int,out:int,w:int)->int =
  out<=0 || w<=0 ? 201 : let z=iterate(ldp_zero_step,128,0,out) in
  ldtx_state_shape(s,w)!=1 ? 20+(z&0) :
  let phase=ldp_get(s,6),t=ldtx_pending(s),batch=ldtx_ackstate(s)+4096 in
  (phase!=1 && phase!=2) || ord<0 || ord>=ldp_get(t,7) ? 20 :
  ldaa_ack_make(batch,ord,out+512+(z&0),w)!=0 ? 20 :
  let q=buf_set_u64(out,0,1)+buf_set_u64(out,8,ldp_get(t,1))+buf_set_u64(out,16,ldp_get(t,2))+
    buf_set_u64(out,24,ldp_get(t,3))+buf_set_u64(out,32,ldp_get(t,4))+buf_set_u64(out,40,ord)+
    buf_set_u64(out,48,ldp_get(t,7))+buf_set_u64(out,56,ldp_get(t,9))+buf_copy(out+128,t+384,32)+
    buf_copy(out+160,t+192,32)+buf_copy(out+256,t+224,32)+buf_copy(out+288,t+320,32) in
  ldat_sha(out+512+(q&0),512,w,out+192)!=1 || ldtx_digest(out,1024,224,w,w+965536)!=1 ? 20 :
  buf_copy(out+224,w+965536,32)&0;
/// Stage explicit local abort without changing the input snapshot or retained committed receipt.
effect(mmap) fn ldtx_abort(s:int,txid:int,out:int,w:int)->int =
  out<=0 || out==s || w<=0 ? 201 : let clear=ldtx_drop(out,0) in
  ldtx_state_shape(s,w)!=1 ? 20+(clear&0) : txid!=ldp_get(s,3) ? 19 :
  ldp_get(s,6)==3 ? 18+(buf_copy(out,s,65536)&0) : ldp_get(s,6)!=1 ? 20 :
  let cp=buf_copy(out,s,65536),rc=ldaa_abort(ldtx_ackstate(out+(cp&0)),txid,w) in
  rc!=24 ? ldtx_drop(out,rc) : ldtx_phase(out,w,24);
/// Stage exact synthetic ACK; valid stale pending receipt becomes explicit aborted snapshot.
effect(mmap) fn ldtx_receive(bar:int,cache:int,m:int,input:int,a:int,p:int,b:int,ack:int,s:int,out:int,w:int)->int =
  out<=0 || out==s || w<=0 ? 201 : let clear=ldtx_drop(out,0) in
  ack<=0 || ldtx_state_shape(s,w)!=1 || ldp_get(ack,0)!=1 ? 20+(clear&0) :
  let phase=ldp_get(s,6),txid=ldp_get(s,3),tmp=w+978192 in
  ldp_get(ack,1)!=txid || phase==0 || phase==3 ? 19 : phase==4 ? 20 :
  ldtx_ack_make(s,ldp_get(ack,5),tmp,w)!=0 || lsc_equal(ack,tmp,1024)!=1 ||
    ldtx_match(ldtx_pending(s),a,p,b,w)!=1 ? 20 :
  let verify=ldab_verify(bar,cache,m,input,a,p,b,w) in
  verify==19 && phase==1 ? (let rc=ldtx_abort(s,txid,out,w) in rc==24 ? 19 : rc) :
  verify!=0 ? verify :
  let cp=buf_copy(out,s,65536),pl=ldtx_planner(out),ast=ldtx_ackstate(out) in
  let rc=ldaa_receive(bar,cache,m,pl+(cp&0),ack+512,ast,w) in
  rc==18 ? 18 : rc==21 || rc==22 ? ldtx_phase(out,w,rc) :
  rc==19 && ldp_get(ast,3)==3 ? ldtx_phase(out,w,19) : ldtx_drop(out,rc);
/// Return wholly acknowledged current local transaction receipt, never transport/editor authority.
effect(mmap) fn ldtx_active(bar:int,cache:int,m:int,input:int,a:int,p:int,b:int,s:int,w:int)->int =
  ldtx_state_shape(s,w)!=1 || ldp_get(s,6)!=2 || ldtx_match(ldtx_committed(s),a,p,b,w)!=1 ||
  ldab_verify(bar,cache,m,input,a,p,b,w)!=0 ? 0 :
  let active=ldaa_active(bar,cache,m,ldtx_planner(s),ldtx_ackstate(s),w) in
  active<=0 || lsc_equal(active+224,ldtx_committed(s)+320,32)!=1 ? 0 : ldtx_committed(s);
