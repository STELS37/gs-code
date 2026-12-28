import "tools/gs-lsp/lsp_compiler_attempt_receipt.gs"

// Nonmutating local attempt→diagnostic plan bridge. The exact caller-certified
// sampled attempt receipt must verify against the same current declared
// source manifest and raw capture. Success produces only a DECLARED local
// clear plan; one recorded failure diagnostic produces partial preview or
// unlocated-only plan. Unsupported/malformed/no diagnostic yields no plan.
// Actual compiler-consumed graph remains UNKNOWN; no editor/host publication,
// autoapply, action execution, or semantic_validation authority.
//
// Binding1024: schema,plan mode,attempt outcome,attempt ID,compile ID,session,
// barrier generation,declared members,mapped group mask,unlocated count,
// local sampled scope(1),actual_consumed_graph(0),compiler action semantic
// validation(0/not_run),reserved zero. Digests: +128 manifest seal,+160
// attempt seal,+192 plan seal,+224 full attempt receipt SHA,+256 compiler
// seed,+288 exact stage manifest,+320 argv,+352 stdout,+384 stderr,
// +416 artifact,+448 binding seal. Both plan and binding immutable local
// previews; no commit/state mutation. 0 bound,19 stale,20 invalid/conflict,
// 21 exact attempt unsupported for a diagnostic plan. Work860000, distinct.

/// Return fixed local attempt-plan binding bytes.
fn ldab_binding_bytes()->int = 1024;
/// Return required bounded nonaliasing bridge work.
fn ldab_work_bytes()->int = 860000;
/// Clear all incomplete plan and binding bytes, never return partial plan.
fn ldab_drop(p:int,b:int,code:int)->int =
  code+((iterate(ldp_zero_step,1024,0,p)+iterate(ldp_zero_step,128,0,b))&0);
/// Form planner input only from exactly verified attempt outcome and raw capture.
fn ldab_input(a:int,input:int,x:int,s:int)->int =
  let z=iterate(ldp_zero_step,64,0,x),outcome=ldp_get(a,1),status=ldp_get(a,13) in
  outcome==1 ? (
    let q=buf_set_u64(s,0,ldp_get(input,8))+buf_set_u64(s,8,ldp_get(input,9))+
      buf_set_u64(s,16,ldp_get(input,12))+buf_set_u64(s,24,ldp_get(input,13))+buf_set_u64(s,32,0) in
    2+((buf_set_u64(x,0,2)+buf_set_u64(x,16,s)+z+q)&0)) :
  (outcome==2 || outcome==3) && (status==17 || status==18 || status==21) &&
    ldp_get(a+4096,0)==1 && ldp_get(input,11)>0 ? (
    1+((buf_set_u64(x,0,1)+buf_set_u64(x,8,1)+buf_set_u64(x+256,0,a+4096)+
      buf_set_u64(x+256,8,ldp_get(input,10))+buf_set_u64(x+256,16,ldp_get(input,11))+z)&0)) : 0;
/// Seal exact local binding with seal bytes zeroed.
effect(mmap) fn ldab_digest(b:int,w:int,out:int)->int =
  let t=w+842000,z=buf_copy(t,b,1024),q=iterate(ldp_zero_step,4,0,t+448+(z&0)) in
  ldat_sha(t+(q&0),1024,w,out);
/// Bind exact current attempt to one canonical local plan without committing.
effect(mmap) fn ldab_bind(bar:int,cache:int,m:int,input:int,a:int,p:int,b:int,w:int)->int =
  p<=0 || b<=0 || w<=0 ? 201 :
  let clear=ldab_drop(p,b,0),rc=ldat_verify(bar,cache,m,input,a,w) in
  rc!=0 ? rc+(clear&0) :
  let x=w+840000,s=w+841000,mode=ldab_input(a,input,x+(clear&0),s) in
  mode==0 ? 21 :
  let make=ldq_plan(bar,cache,m,x,p,w) in make!=0 ? ldab_drop(p,b,make) :
  ldq_shape(p,m,w)!=1 || ldp_get(p,1)!=mode || ldp_get(p,5)!=ldp_get(a,5) ||
    (mode==1 && (ldp_get(p,2)!=1 || ldp_get(p,9)!=0)) ||
    (mode==2 && (ldp_get(p,2)!=0 || ldp_get(p,3)!=(1<<ldp_get(m,1))-1)) ? ldab_drop(p,b,20) :
  let z=buf_set_u64(b,0,1)+buf_set_u64(b,8,mode)+buf_set_u64(b,16,ldp_get(a,1))+
    buf_set_u64(b,24,ldp_get(a,2))+buf_set_u64(b,32,ldp_get(a,5))+buf_set_u64(b,40,ldp_get(a,3))+
    buf_set_u64(b,48,ldp_get(a,4))+buf_set_u64(b,56,ldp_get(a,6))+buf_set_u64(b,64,ldp_get(p,3))+
    buf_set_u64(b,72,ldp_get(p,4))+buf_set_u64(b,80,1)+
    buf_copy(b+128,m+160,32)+buf_copy(b+160,a+512,32)+buf_copy(b+192,p+160,32)+
    buf_copy(b+256,a+288,64)+buf_copy(b+320,a+352,32)+buf_copy(b+352,a+416,96) in
  ldat_sha(a,8192,w,b+224+(z&0))!=1 || ldab_digest(b,w,w+843024)!=1 ? ldab_drop(p,b,20) :
  ldm_current(bar,cache,m,w)!=1 ? ldab_drop(p,b,19) : buf_copy(b+448,w+843024,32)&0;
/// Rebuild both exact local plan and attempt binding, refusing stale/replayed mismatches.
effect(mmap) fn ldab_verify(bar:int,cache:int,m:int,input:int,a:int,p:int,b:int,w:int)->int =
  p<=0 || b<=0 || w<=0 || ldp_get(p,0)!=1 || ldp_get(b,0)!=1 ||
    ldp_get(b,11)!=0 || ldp_get(b,12)!=0 ? 20 :
  let p2=w+845000,b2=w+853192,rc=ldab_bind(bar,cache,m,input,a,p2,b2,w) in
  rc!=0 ? rc : lsc_equal(p,p2,8192)==1 && lsc_equal(b,b2,1024)==1 ? 0 : 20;
