import "tools/gs-lsp/lsp_attempt_bound_diagnostic_plan.gs"
import "tools/gs-lsp/gs_lsp_compiler_attempt_gate.gs"

// Local fixture only: actual compiler attempt receipt → nonmutating plan.
// Synthetic unknown/unlocated mutations are explicitly not compiler outcomes.

/// Invoke the exact current capture bridge with separate work and output.
effect(mmap) fn lab_bind(c:int,a:int,p:int,b:int,w:int)->int =
  ldab_bind(lpg_ctx(c,2),lpg_ctx(c,0),lpg_ctx(c,3),lpg_ctx(c,5),a,p,b,w);
/// Verify exact attempt and plan binding without commit or publication.
effect(mmap) fn lab_verify(c:int,a:int,p:int,b:int,w:int)->int =
  ldab_verify(lpg_ctx(c,2),lpg_ctx(c,0),lpg_ctx(c,3),lpg_ctx(c,5),a,p,b,w);
/// Require entire rejected plan/binding output zero.
fn lab_zero(p:int,b:int)->int =
  iterate(ldm_zero_byte_step,8192,1,p)==1 && iterate(ldm_zero_byte_step,1024,1,b)==1 ? 1 : 0;
/// Validate exact actual mapped failure or declared local success plan semantics.
effect(mmap) fn lab_shape(a:int,p:int,b:int,kind:int,w:int)->int =
  let mode=kind==1 ? 1 : 2,rec=ldq_record(p,0) in
  ldp_get(p,0)!=1 || ldp_get(p,1)!=mode || ldp_get(p,2)!=(kind==1 ? 1 : 0) ||
    ldp_get(p,3)!=(kind==1 ? 2 : 3) || ldp_get(p,4)!=0 || ldp_get(p,5)!=100+kind ||
    ldp_get(p,6)!=77 || ldp_get(p,7)!=1 || ldp_get(p,8)!=2 ||
    ldp_get(b,0)!=1 || ldp_get(b,1)!=mode || ldp_get(b,2)!=ldp_get(a,1) ||
    ldp_get(b,3)!=1000+kind || ldp_get(b,4)!=100+kind || ldp_get(b,5)!=77 || ldp_get(b,6)!=1 ||
    ldp_get(b,7)!=2 || ldp_get(b,8)!=ldp_get(p,3) || ldp_get(b,9)!=0 || ldp_get(b,10)!=1 ||
    ldp_get(b,11)!=0 || ldp_get(b,12)!=0 || lsc_equal(b+128,a+256,32)!=1 ||
    lsc_equal(b+160,a+512,32)!=1 || lsc_equal(b+192,p+160,32)!=1 ||
    lsc_equal(b+256,a+288,64)!=1 || lsc_equal(b+320,a+352,32)!=1 || lsc_equal(b+352,a+416,96)!=1 ||
    ldat_sha(a,8192,w,w+844000)!=1 || lsc_equal(b+224,w+844000,32)!=1 ? 0 :
  kind==1 ?
    (ldp_get(p,9)==0 && ldp_get(rec,0)==17 && ldp_get(rec,1)==1 && ldp_get(rec,2)==19 &&
      ldp_get(rec,3)==0 && ldp_get(rec,4)==19 && ldp_get(rec,5)==1 && ldp_get(rec,6)==18 &&
      lsc_equal(rec+64,a+448,32)==1 ? 1 : 0) :
  ldp_get(p,9)==ldp_get(a,12) && lsc_equal(p+192,a+480,32)==1 && lsc_equal(p+224,a+416,32)==1 &&
    iterate(ldm_zero_byte_step,7680,1,p+512)==1 ? 1 : 0;
/// Mutate exact receipt or raw capture byte; all planner outputs must reject.
effect(mmap) fn lab_tamper(ok:int,i:int,c:int,a:int,p:int,b:int,w:int)->int =
  ok!=1 ? 0 : let input=lpg_ctx(c,5),row=ldat_source_row(input,1) in
  let ptr=i==0 ? a+513 : i==1 ? ldp_get(row,2) : i==2 ? ldp_get(input,4) :
    i==3 ? ldp_get(input,20) : i==4 ? ldp_get(input,8) : ldp_get(input,6),
    v=buf_byte(ptr,0),z=buf_set_byte(ptr,0,v^1) in
  let rc=lab_bind(c,a,p,b,w+(z&0)) in let back=buf_set_byte(ptr,0,v) in
  rc==20 && lab_zero(p+(back&0),b)==1 ? 1 : 0;
/// Verify output tampering cannot be reused even under unchanged capture.
effect(mmap) fn lab_output_mut(c:int,a:int,p:int,b:int,w:int)->int =
  let v=buf_byte(p,161),z=buf_set_byte(p,161,v^1) in
  let rc=lab_verify(c,a,p,b,w+(z&0)) in let back=buf_set_byte(p,161,v) in
  rc!=20 || lab_verify(c,a,p,b,w+(back&0))!=0 ? 0 :
  let v=buf_byte(b,449),z=buf_set_byte(b,449,v^1) in
  let rc=lab_verify(c,a,p,b,w+(z&0)) in let back=buf_set_byte(b,449,v) in
  rc==20 && lab_verify(c,a,p,b,w+(back&0))==0 ? 1 : 0;
/// Find exact declared path within benign captured diagnostic, never guess.
fn lab_path_step(found:int,i:int,b:int,n:int,p:int,pn:int)->int =
  found>=0 ? found : i+pn<=n && lsc_equal(b+i,p,pn)==1 ? i : -1;
/// Preserve explicit unlocated-only partial plan; it may not clear anything.
fn lab_unlocated(a:int,p:int,b:int,status:int)->int =
  let rec=ldq_record(p,0) in
  ldp_get(a,1)==3 && ldp_get(a,13)==status && ldp_get(a,14)== -1 &&
    ldp_get(p,1)==1 && ldp_get(p,2)==1 && ldp_get(p,3)==0 && ldp_get(p,4)==1 &&
    ldp_get(p,9)==0 && ldp_get(rec,0)==status && ldp_get(rec,1)== -1 &&
    ldp_get(rec,2)== -1 && ldp_get(rec,3)== -1 && ldp_get(rec,4)== -1 &&
    ldp_get(b,1)==1 && ldp_get(b,2)==3 && ldp_get(b,8)==0 && ldp_get(b,9)==1 &&
    ldp_get(b,11)==0 && ldp_get(b,12)==0 ? 1 : 0;
/// Test synthetic alternate valid unlocated and unsupported logs; no actual compiler claim.
effect(mmap) fn lab_unknown(c:int,a2:int,p:int,b:int,w:int)->int =
  let input=lpg_ctx(c,5),err=ldp_get(input,10),n=ldp_get(input,11),row=ldat_source_row(input,1),
    path=ldp_get(row,4),pn=ldp_get(row,5),tmp=lpg_ctx(c,13),m=lpg_ctx(c,3) in
  let at=iterate(lab_path_step,n,-1,err,n,path,pn) in at<0 || pn<8 ? 0 :
  let cp=buf_copy(tmp,err,n),mut=buf_set_byte(tmp,at+pn-8,120),z=buf_set_u64(input,80,tmp) in
  lat_bind(c+((cp+mut+z)&0),a2)!=0 || lab_bind(c,a2,p,b,w)!=0 || lab_unlocated(a2,p,b,21)!=1 ||
    lab_verify(c,a2,p,b,w)!=0 ? 0 :
  let line=ldat_find(err,0,n,10)+1 in line<=0 || line>=n ? 0 :
  let z=buf_set_u64(input,80,err+line)+buf_set_u64(input,88,n-line) in
  lat_bind(c+(z&0),a2)!=0 || lab_bind(c,a2,p,b,w)!=0 || lab_unlocated(a2,p,b,18)!=1 ||
    lab_verify(c,a2,p,b,w)!=0 ? 0 :
  let z=buf_set_u64(tmp,0,7597137617871990645)+buf_set_u64(tmp,8,8245935278256784756)+
    buf_set_u64(input,80,tmp)+buf_set_u64(input,88,16) in
  lat_bind(c+(z&0),a2)!=0 || ldp_get(a2,1)!=3 || ldp_get(a2,13)!=20 ||
    lab_bind(c,a2,p,b,w)!=21 || lab_zero(p,b)!=1 ? 0 :
  1+((buf_set_u64(input,80,err)+buf_set_u64(input,88,n))&0);
/// Actual failure/success capture binding, local deterministic receipt only.
effect(openat,read,close,mmap,write) fn lab_case(dir:int,exe:int,kind:int,emit:int)->int =
  let c=sys_mmap_rw(4096),w=sys_mmap_rw(860000),p=sys_mmap_rw(8192),b=sys_mmap_rw(1024),
    q=sys_mmap_rw(8192),d=sys_mmap_rw(1024),a2=sys_mmap_rw(8192) in
  c<=0 || w<=0 || p<=0 || b<=0 || q<=0 || d<=0 || a2<=0 || lat_prepare(c,dir,exe,kind)!=1 ? 41 :
  let a=lpg_ctx(c,6),cache=lpg_ctx(c,0),bar=lpg_ctx(c,2),m=lpg_ctx(c,3),t=lpg_ctx(c,12)+512 in
  s256f_digest_buf(cache,lsc_cache_bytes(),t)!=0 || s256f_digest_buf(bar,4096,t+32)!=0 || s256f_digest_buf(m,ldm_manifest_bytes(),t+64)!=0 ? 42 :
  lat_bind(c,a)!=0 || lab_bind(c,a,p,b,w)!=0 || lab_shape(a,p,b,kind,w)!=1 ||
    lab_bind(c,a,q,d,w)!=0 || lsc_equal(p,q,8192)!=1 || lsc_equal(b,d,1024)!=1 ||
    lab_verify(c,a,p,b,w)!=0 ? 43 :
  emit!=0 ? (
    let x=sys_write(1,a,8192) in let y=sys_write(1,p+(x&0),8192) in let z=sys_write(1,b+(y&0),1024) in
    x==8192 && y==8192 && z==1024 ? 0 : 201) :
  iterate(lab_tamper,6,1,c,a,q,d,w)!=1 || lab_output_mut(c,a,p,b,w)!=1 ? 44 :
  kind==1 && lab_unknown(c,a2,q,d,w)!=1 ? 45 :
  s256f_digest_buf(cache,lsc_cache_bytes(),t+96)!=0 || s256f_digest_buf(bar,4096,t+128)!=0 ||
    s256f_digest_buf(m,ldm_manifest_bytes(),t+160)!=0 || lsc_equal(t,t+96,96)!=1 ? 46 :
  lat_stale(c,kind)!=1 || lab_bind(c,a,q,d,w)!=19 || lab_zero(q,d)!=1 || lab_verify(c,a,p,b,w)!=19 ? 47 : 0;
/// Run both exact local attempt-bound plan cases or emit independent oracle bytes.
effect(openat,read,close,mmap,write,exit_group) fn attempt_bound_main()->int =
  cli_argc()!=4 && cli_argc()!=5 ? sys_exit(201) :
  let a=cli_argv_ptr(1),b=cli_argv_ptr(2),exe=cli_argv_ptr(3),em=cli_argc()==5 ? buf_byte(cli_argv_ptr(4),0)-48 : 0 in
  em==1 ? sys_exit(lab_case(a,exe,1,1)) : em==2 ? sys_exit(lab_case(b,exe,2,1)) : em!=0 ? sys_exit(201) :
  let f=lab_case(a,exe,1,0) in f!=0 ? sys_exit(f) :
  let s=lab_case(b,exe,2,0) in s!=0 ? sys_exit(s+40) :
  let q=sys_write(1,"GS_LSP_ATTEMPT_BOUND_PLAN=PASS_ACTUAL_LOCAL_PREVIEW_CLEAR_STALE_NO_INVENTORY\n",77) in sys_exit(q==77 ? 0 : 201);
