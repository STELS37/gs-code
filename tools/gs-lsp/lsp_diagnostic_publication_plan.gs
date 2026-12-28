import "tools/gs-lsp/lsp_compile_diagnostic_manifest.gs"

// Local atomic versioned diagnostic PUBLICATION PLAN, never an LSP send.
// Mode1 partial failure: bounded declared receipt batch (1..8), mapped point
// groups only, complete:false preview operation; unknown/unmapped separate,
// no clear of undiagnosed modules and no invented complete-failure proof.
// Mode2 successful local compiler receipt: zero diagnostics, strict exact
// native det-compile PASS stdout + exit0 + raw artifact size/SHA/ELF magic;
// only then clear every declared current member. Caller-certified invocation,
// not actual hosted compiler proof or executable artifact run.
// Plan8192 fixed: schema/mode/count/group mask/unlocated/cid/session/gen/
// member count/artifact bytes; manifest seal+128, plan seal+160,
// success artifact/stdout SHA+192/+224. Records+512 stride256, sorted by
// status,module,raw offset,full log SHA. Exact duplicates dedup only if raw
// log bytes equal. Record status/module/raw/line/col/stage/code len; SHA+64,
// code+96. Unknown records carry NO URI/range.
// Commit state20480 double slot, sealed header; explicit session, monotonic compile id and
// generation, exact duplicate idempotent, conflict/stale rejects. Only local
// synchronous publication receipt, no concurrency/transport/editor effect.
// Work780000 bytes, all caller buffers distinct. Stale any declared source
// rejects entire plan/export. No actual diagnostic publish or action apply.

/// Return required fixed plan storage bytes.
fn ldq_plan_bytes()->int = 8192;
/// Return required local planner state bytes.
fn ldq_state_bytes()->int = 20480;
/// Return required caller scratch extending manifest work and strict parser.
fn ldq_work_bytes()->int = 780000;
/// Return fixed plan record pointer.
fn ldq_record(p:int,i:int)->int = p+512+i*256;
/// Map exact decoded native compiler success report field keys.
fn ldq_success_key_kind(b:int,n:int)->int =
  n==4 && (buf_byte(b,0)&255)==109 && (buf_byte(b,1)&255)==111 && (buf_byte(b,2)&255)==100 && (buf_byte(b,3)&255)==101 ? 1 :
  n==6 && (buf_byte(b,0)&255)==115 && (buf_byte(b,1)&255)==116 && (buf_byte(b,2)&255)==97 && (buf_byte(b,3)&255)==116 && (buf_byte(b,4)&255)==117 && (buf_byte(b,5)&255)==115 ? 2 :
  n==5 && (buf_byte(b,0)&255)==98 && (buf_byte(b,1)&255)==121 && (buf_byte(b,2)&255)==116 && (buf_byte(b,3)&255)==101 && (buf_byte(b,4)&255)==115 ? 3 :
  n==3 && (buf_byte(b,0)&255)==100 && (buf_byte(b,1)&255)==101 && (buf_byte(b,2)&255)==116 ? 4 :
  n==9 && (buf_byte(b,0)&255)==122 && (buf_byte(b,1)&255)==101 && (buf_byte(b,2)&255)==114 && (buf_byte(b,3)&255)==111 && (buf_byte(b,4)&255)==95 && (buf_byte(b,5)&255)==108 && (buf_byte(b,6)&255)==105 && (buf_byte(b,7)&255)==98 && (buf_byte(b,8)&255)==99 ? 5 :
  n==6 && (buf_byte(b,0)&255)==115 && (buf_byte(b,1)&255)==104 && (buf_byte(b,2)&255)==97 && (buf_byte(b,3)&255)==50 && (buf_byte(b,4)&255)==53 && (buf_byte(b,5)&255)==54 ? 6 :
  0;
/// Decode one exact known native success report key.
effect(mmap) fn ldq_success_key(c:int)->int =
  let n=lrp_string(c,c+16384,128,770) in n<0 ? 0 :
  let k=ldq_success_key_kind(c+16384,n) in k==0 ? lrp_bad(c,4) : k;
/// Parse next strict native report object member or complete close.
effect(mmap) fn ldq_success_next(c:int,m:int)->int =
  lrp_get(c,3)!=0 ? -2 : lrp_peek(c)==125 ? -1+(lrp_take(c,125)&0) :
  let sep=m==0 ? 1 : lrp_take(c,44) in sep!=1 || lrp_peek(c)==125 ? -2+(lrp_bad(c,3)&0) :
  let k=ldq_success_key(c) in k<=0 || lrp_take(c,58)!=1 ? -2 : k;
/// Require exact native det-compile mode or PASS status string.
fn ldq_success_literal(b:int,n:int,k:int)->int =
  k==1 && n==11 && (buf_byte(b,0)&255)==100 && (buf_byte(b,1)&255)==101 && (buf_byte(b,2)&255)==116 && (buf_byte(b,3)&255)==45 && (buf_byte(b,4)&255)==99 && (buf_byte(b,5)&255)==111 && (buf_byte(b,6)&255)==109 && (buf_byte(b,7)&255)==112 && (buf_byte(b,8)&255)==105 && (buf_byte(b,9)&255)==108 && (buf_byte(b,10)&255)==101 ? 1 :
  k==2 && n==4 && (buf_byte(b,0)&255)==80 && (buf_byte(b,1)&255)==65 && (buf_byte(b,2)&255)==83 && (buf_byte(b,3)&255)==83 ? 1 : 0;
/// Process one complete success report field with exact duplicate-key refusal.
effect(mmap) fn ldq_success_step(mask:int,i:int,c:int,r:int)->int =
  mask<0 || lrp_get(c,3)!=0 ? mask :
  let k=ldq_success_next(c,mask) in k== -1 ? 0-mask-1 :
  k<=0 || lrp_seen(mask,k)!=0 ? mask+(lrp_bad(c,4)&0) :
  let z=k==1 || k==2 ? (let n=lrp_string(c,c+16384,32,194) in
      ldq_success_literal(c+16384,n,k)==1 ? 1 : lrp_bad(c,4)) :
    k==3 || k==4 || k==5 ? buf_set_u64(r,(k-2)*8,lrp_integer(c,1)) :
    law_read_hash(c,r+128) in (mask|(1<<k))+(z&0);
/// Verify exact local native success report and artifact identity, no execution.
/// Success input: stdout ptr/len, artifact ptr/len, actual exit code.
effect(mmap) fn ldq_success(m:int,input:int,r:int,w:int)->int =
  input<=0 || r<=0 ? 0 :
  let clear=iterate(ldp_zero_step,64,0,r) in
  let log=ldp_get(input,0),n=ldp_get(input,1),artifact=ldp_get(input,2),size=ldp_get(input,3) in
  log<=0 || n<=0 || n>4096 || artifact<=0 || size<64 || size>1048576 || ldp_get(input,4)!=0 ||
  buf_byte(artifact,0)!=127 || buf_byte(artifact,1)!=69 || buf_byte(artifact,2)!=76 || buf_byte(artifact,3)!=70 ? 0+(clear&0) :
  let c=w+640000,reset=iterate(lrp_reset_step,16,0,c+(clear&0)) in
  let q=lrp_put(lrp_put(c+(reset&0),0,log),1,n) in lrp_take(q,123)!=1 ? 0 :
  let mask=lrp_finish(q,iterate(ldq_success_step,7,0,q,r)) in
  mask!=126 || lrp_get(q,3)!=0 || ldp_get(r,1)!=size || ldp_get(r,2)!=1 || ldp_get(r,3)!=1 ? 0 :
  let tail=lrp_peek(q) in tail!= -1 || lrp_get(q,3)!=0 || lrp_get(q,2)!=n ? 0 :
  s256f_digest_buf(artifact,size,w+757224)!=0 || lsc_equal(r+128,w+757224,32)!=1 ||
  s256f_digest_buf(log,n,r+160)!=0 ? 0 :
  1+((buf_copy(r+192,m+160,32)+buf_set_u64(r,0,1))&0);
/// Compare one previous exact log identity and raw bytes for safe duplicate dedup.
fn ldq_dup_step(rc:int,i:int,input:int,r:int,log:int,n:int)->int =
  rc!=0 ? rc : let row=input+256+i*32,prev=ldp_get(row,0) in
  prev<=0 || lsc_equal(prev+160,r+160,32)!=1 ? 0 :
  ldp_get(row,2)==n && lsc_equal(ldp_get(row,1),log,n)==1 ? 1 : 2;
/// Record one complete exact projected diagnostic or explicit unlocated receipt.
effect(mmap) fn ldq_entry_step(rc:int,i:int,bar:int,cache:int,m:int,input:int,p:int,w:int)->int =
  rc!=0 ? rc :
  let row=input+256+i*32,r=ldp_get(row,0),log=ldp_get(row,1),n=ldp_get(row,2),out=w+758000 in
  r<=0 || log<=0 || n<=0 || n>65536 ? 20 :
  let status=ldm_project(bar,cache,m,r,log,n,w,out) in
  status!=17 && status!=18 && status!=21 ? status :
  let dup=iterate(ldq_dup_step,i,0,input,r,log,n) in dup==2 ? 20 : dup==1 ? 0 :
  let count=ldp_get(p,2),rec=ldq_record(p,count),module=ldp_get(out,7),mapped=status==17 in
  count>=8 || (mapped && (module<0 || module>=ldp_get(m,1))) ? 20 :
  let stage=mapped ? ldp_get(r+512,2) : 0,cn=mapped ? ldp_get(r+512,9) : 0 in
  cn<0 || cn>64 ? 20 :
  let z=buf_set_u64(rec,0,status)+buf_set_u64(rec,8,mapped ? module : -1)+
    buf_set_u64(rec,16,ldp_get(out,2))+buf_set_u64(rec,24,ldp_get(out,3))+
    buf_set_u64(rec,32,ldp_get(out,4))+buf_set_u64(rec,40,stage)+buf_set_u64(rec,48,cn)+buf_copy(rec+64,r+160,32) in
  let code=cn>0 ? buf_copy(rec+96,r+768,cn) : 0 in
  let h=buf_set_u64(p,16,count+1)+buf_set_u64(p,24,mapped ? ldp_get(p,3)|(1<<module) : ldp_get(p,3))+
    buf_set_u64(p,32,ldp_get(p,4)+(mapped ? 0 : 1)) in (z+code+h)&0;
/// Compare one pair of canonical diagnostic record keys.
fn ldq_compare(a:int,b:int)->int =
  let x=ldp_get(a,0),y=ldp_get(b,0) in x<y ? -1 : x>y ? 1 :
  let x=ldp_get(a,1),y=ldp_get(b,1) in x<y ? -1 : x>y ? 1 :
  let x=ldp_get(a,2),y=ldp_get(b,2) in x<y ? -1 : x>y ? 1 :
  iterate(ldm_cmp_step,32,0,a+64,b+64);
/// Swap adjacent fixed record bytes only while canonical key order decreases.
fn ldq_sort_inner(pos:int,i:int,p:int,tmp:int)->int =
  pos<=0 ? pos : let a=ldq_record(p,pos-1),b=ldq_record(p,pos) in
  ldq_compare(a,b)<=0 ? pos :
  let z=buf_copy(tmp,a,256) in let q=buf_copy(a,b,256) in
  pos-1+(buf_copy(b,tmp,256+(z&0)+(q&0))&0);
/// Insert one record into the bounded canonical prefix.
fn ldq_sort_step(acc:int,i:int,p:int,w:int)->int =
  acc+(iterate(ldq_sort_inner,i,i,p,w+762000)&0);
/// Recompute canonical fixed plan seal with seal field zero.
effect(mmap) fn ldq_digest(p:int,w:int,out:int)->int =
  let tmp=w+749000,z=buf_copy(tmp,p,8192) in
  let q=iterate(ldp_zero_step,4,0,tmp+160+(z&0)) in s256f_digest_buf(tmp+(q&0),8192,out)==0 ? 1 : 0;
/// Validate one canonical mapped or unlocated plan record shape.
fn ldq_shape_record(ok:int,i:int,p:int,m:int)->int =
  ok==0 ? 0 : let r=ldq_record(p,i),status=ldp_get(r,0),module=ldp_get(r,1) in
  iterate(ldp_nonzero_step,32,0,r+64)!=1 || ldp_get(r,7)!=0 ||
    (i>0 && ldq_compare(ldq_record(p,i-1),r)>=0) ? 0 :
  status==17 ? (module<0 || module>=ldp_get(m,1) || ldp_get(r,2)<0 || ldp_get(r,3)<0 || ldp_get(r,4)<0 ||
    (ldp_get(r,5)!=1 && ldp_get(r,5)!=2) || ldp_get(r,6)<=0 || ldp_get(r,6)>64 ||
    iterate(ldp_code_step,ldp_get(r,6),1,r+96)!=1 ||
    iterate(ldm_zero_byte_step,160-ldp_get(r,6),1,r+96+ldp_get(r,6))!=1 ? 0 : 1) :
  (status==18 || status==21) && module== -1 && ldp_get(r,2)== -1 && ldp_get(r,3)== -1 &&
    ldp_get(r,4)== -1 && ldp_get(r,5)==0 && ldp_get(r,6)==0 && iterate(ldm_zero_byte_step,160,1,r+96)==1 ? 1 : 0;
/// Fold exact mapped group mask and unlocated count into one bounded scalar.
fn ldq_group_fold(v:int,i:int,p:int)->int =
  let r=ldq_record(p,i) in ldp_get(r,0)==17 ? v|(1<<ldp_get(r,1)) : v+256;
/// Validate complete local plan shape and identity against the declared manifest.
effect(mmap) fn ldq_shape(p:int,m:int,w:int)->int =
  p<=0 || ldm_shape(m,w)!=1 ? 0 :
  let mode=ldp_get(p,1),count=ldp_get(p,2),members=ldp_get(m,1) in
  ldp_get(p,0)!=1 || (mode!=1 && mode!=2) || count<0 || count>8 ||
  ldp_get(p,5)!=ldp_get(m,3) || ldp_get(p,6)!=ldp_get(m,4) || ldp_get(p,7)!=ldp_get(m,5) ||
  ldp_get(p,8)!=members || lsc_equal(p+128,m+160,32)!=1 ? 0 :
  iterate(ldm_zero_byte_step,48,1,p+80)!=1 || iterate(ldm_zero_byte_step,256,1,p+256)!=1 ||
  iterate(ldm_zero_byte_step,8192-512-count*256,1,ldq_record(p,count))!=1 ? 0 :
  mode==1 && (count<=0 || ldp_get(p,9)!=0 || iterate(ldm_zero_byte_step,64,1,p+192)!=1 || iterate(ldq_shape_record,count,1,p,m)!=1 ||
    iterate(ldq_group_fold,count,0,p)!=ldp_get(p,3)+256*ldp_get(p,4)) ? 0 :
  mode==2 && (count!=0 || ldp_get(p,4)!=0 || ldp_get(p,3)!=(1<<members)-1 ||
    ldp_get(p,9)<64 || ldp_get(p,9)>1048576 || iterate(ldp_nonzero_step,32,0,p+192)!=1 ||
    iterate(ldp_nonzero_step,32,0,p+224)!=1) ? 0 :
  ldq_digest(p,w,w+757192)==1 && lsc_equal(p+160,w+757192,32)==1 ? 1 : 0;
/// Build explicit successful clear groups only from exact local success receipt.
effect(mmap) fn ldq_build_success(m:int,input:int,p:int,w:int)->int =
  let r=w+768500 in ldq_success(m,input,r,w)!=1 ? 20 :
  (buf_set_u64(p,24,(1<<ldp_get(m,1))-1)+buf_set_u64(p,72,ldp_get(r,1))+
    buf_copy(p+192,r+128,32)+buf_copy(p+224,r+160,32))&0;
/// Build bounded canonical nonmutating publication plan from local compile receipts.
/// Input mode/count/success ctx; diagnostic rows+256 stride32 receipt/log/len.
effect(mmap) fn ldq_plan(bar:int,cache:int,m:int,input:int,p:int,w:int)->int =
  p<=0 || w<=0 ? 201 :
  let clear=iterate(ldp_zero_step,1024,0,p) in input<=0 || ldm_shape(m,w)!=1 ? 20+(clear&0) :
  ldm_current(bar,cache,m,w)!=1 ? 19 :
  let mode=ldp_get(input,0),count=ldp_get(input,1),success=ldp_get(input,2) in
  (mode!=1 && mode!=2) || (mode==1 && (count<=0 || count>8 || success!=0)) ||
    (mode==2 && (count!=0 || success<=0)) ? 20 :
  let z=buf_set_u64(p,8,mode)+buf_set_u64(p,40,ldp_get(m,3))+buf_set_u64(p,48,ldp_get(m,4))+
    buf_set_u64(p,56,ldp_get(m,5))+buf_set_u64(p,64,ldp_get(m,1))+buf_copy(p+128,m+160,32) in
  let rc=mode==1 ? iterate(ldq_entry_step,count,0,bar,cache,m,input,p+(z&0),w) :
    ldq_build_success(m,success,p+(z&0),w) in rc!=0 ? rc :
  let order=iterate(ldq_sort_step,ldp_get(p,2),0,p,w) in
  let ready=buf_set_u64(p,0,1+(order&0)) in
  ldq_digest(p+(ready&0),w,w+757192)!=1 ? 201+(buf_set_u64(p,0,0)&0) :
  let seal=buf_copy(p+160,w+757192,32) in
  ldq_shape(p+(seal&0),m,w)!=1 ? 20+(buf_set_u64(p,0,0)&0) :
  ldm_current(bar,cache,m,w)!=1 ? 19+(buf_set_u64(p,0,0)&0) : 0;
/// Return fixed committed plan slot in double-buffered local state.
fn ldq_state_slot(s:int,i:int)->int = s+4096+i*8192;
/// Recompute exact local state header seal with its seal field zeroed.
effect(mmap) fn ldq_state_digest(s:int,w:int,out:int)->int =
  let tmp=w+770000,z=buf_copy(tmp,s,4096) in
  let q=iterate(ldp_zero_step,4,0,tmp+192+(z&0)) in s256f_digest_buf(tmp+(q&0),4096,out)==0 ? 1 : 0;
/// Validate local double-buffer state metadata and sealed generation before lookup.
effect(mmap) fn ldq_state_shape(s:int,w:int)->int =
  s<=0 || w<=0 || ldp_get(s,0)!=1 || ldp_get(s,1)<=0 || ldp_get(s,2)<0 || ldp_get(s,3)<0 ? 0 :
  let shape=ldp_get(s,2)==0 ? (ldp_get(s,3)==0 && ldp_get(s,4)== -1 ? 1 : 0) :
    (ldp_get(s,3)>0 && ldp_get(s,4)>=0 && ldp_get(s,4)<=1 ? 1 : 0) in
  shape!=1 || ldq_state_digest(s,w,w+774096)!=1 || lsc_equal(s+192,w+774096,32)!=1 ? 0 : 1;
/// Initialize only explicit new monotonic local publication session.
effect(mmap) fn ldq_init(s:int,session:int,w:int)->int =
  s<=0 || w<=0 || session<=0 ||
  (ldp_get(s,0)==1 && (ldq_state_shape(s,w)!=1 || session<=ldp_get(s,1))) ? 1 :
  let z=iterate(ldp_zero_step,2560,0,s) in
  let q=buf_set_u64(s,0,1)+buf_set_u64(s,8,session)+buf_set_u64(s,32,-1) in
  ldq_state_digest(s+((q+z)&0),w,w+774096)!=1 ? 1+(buf_set_u64(s,0,0)&0) :
  0+(buf_copy(s+192,w+774096,32)&0);
/// Validate exact current committed active plan and state identity.
effect(mmap) fn ldq_active(s:int,m:int,w:int)->int =
  ldq_state_shape(s,w)!=1 || ldp_get(s,1)!=ldp_get(m,4) || ldp_get(s,2)!=ldp_get(m,3) || ldp_get(s,3)<=0 ? 0 :
  let i=ldp_get(s,4) in i<0 || i>1 ? 0 :
  let p=ldq_state_slot(s,i) in ldq_shape(p,m,w)!=1 ||
    lsc_equal(s+128,m+160,32)!=1 || lsc_equal(s+160,p+160,32)!=1 ? 0 : p;
/// Commit exact local plan once; duplicate idempotent, stale/conflict no active mutation.
effect(mmap) fn ldq_commit(bar:int,cache:int,m:int,input:int,p:int,s:int,w:int)->int =
  w<=0 || ldq_state_shape(s,w)!=1 || ldp_get(s,1)!=ldp_get(m,4) || ldq_shape(p,m,w)!=1 ? 20 :
  ldm_current(bar,cache,m,w)!=1 ? 19 :
  let rebuilt=w+740000,rc=ldq_plan(bar,cache,m,input,rebuilt,w) in
  rc!=0 ? rc : lsc_equal(p,rebuilt,8192)!=1 ? 20 :
  let cid=ldp_get(p,5),last=ldp_get(s,2),gen=ldp_get(s,3) in
  cid<last ? 19 : cid==last ?
    (let active=ldq_active(s,m,w) in active>0 && lsc_equal(active,p,8192)==1 ? 18 : 20) :
  gen>=9223372036854775806 ? 201 :
  let old=ldp_get(s,4),i=old==0 ? 1 : 0,dst=ldq_state_slot(s,i) in
  let z=buf_copy(dst,p,8192) in lsc_equal(dst+(z&0),p,8192)!=1 || ldm_current(bar,cache,m,w)!=1 ? 19 :
  let header=w+770000,copied=buf_copy(header,s,4096) in
  let h=buf_set_u64(header,16,cid)+buf_set_u64(header,24,gen+1)+buf_set_u64(header,32,i)+
    buf_copy(header+128,m+160,32)+buf_copy(header+160,p+160,32) in
  let clear=iterate(ldp_zero_step,4,0,header+192+((h+copied)&0)) in
  s256f_digest_buf(header+(clear&0),4096,w+774096)!=0 ? 201 :
  let seal=buf_copy(header+192,w+774096,32) in
  ldm_current(bar,cache,m,w)!=1 ? 19 :
  17+(buf_copy(s,header,4096+(seal&0))&0);
/// Append fixed canonical local publication-plan JSON literal.
fn ldq_lit(w:int,id:int)->int =
  id==1 ? (let z=buf_set_u64(w+512,0,7020378893159965307)+buf_set_u64(w+512,8,8317072585521248802)+buf_set_u64(w+512,16,8029468853725834608)+buf_set_u64(w+512,24,7094700128235779187)+buf_set_u64(w+512,32,7957695015157983596)+buf_set_u64(w+512,40,3564088306237730861)+buf_set_u64(w+512,48,8463496752511724578)+buf_set_u64(w+512,56,8390876189983122035)+buf_set_u64(w+512,64,7811882120966332777)+buf_set_u64(w+512,72,7306846493382898293)+buf_set_u64(w+512,80,7957695015158965614)+buf_set_u64(w+512,88,14882) in law_append(w+(z&0),w+512,90)) :
  id==2 ? (let z=buf_set_u64(w+512,0,7020378893159965307)+buf_set_u64(w+512,8,8317072585521248802)+buf_set_u64(w+512,16,8029468853725834608)+buf_set_u64(w+512,24,7094700128235779187)+buf_set_u64(w+512,32,7957695015157983596)+buf_set_u64(w+512,40,3564088306237730861)+buf_set_u64(w+512,48,8463496752511724578)+buf_set_u64(w+512,56,7161696969805144691)+buf_set_u64(w+512,64,7018134768385749861)+buf_set_u64(w+512,72,7308890738898248306)+buf_set_u64(w+512,80,4189032028197642610) in law_append(w+(z&0),w+512,88)) :
  id==3 ? (let z=buf_set_u64(w+512,0,7811898643973349932)+buf_set_u64(w+512,8,63919387926373) in law_append(w+(z&0),w+512,14)) :
  id==4 ? (let z=buf_set_u64(w+512,0,7306643368257069612)+buf_set_u64(w+512,8,3833233334085842035)+buf_set_u64(w+512,16,3809846) in law_append(w+(z&0),w+512,19)) :
  id==5 ? (let z=buf_set_u64(w+512,0,8318277633274487340)+buf_set_u64(w+512,8,5978658) in law_append(w+(z&0),w+512,11)) :
  id==6 ? (let z=buf_set_u64(w+512,0,16363384936407675) in law_append(w+(z&0),w+512,7)) :
  id==7 ? (let z=buf_set_u64(w+512,0,8028074745930326572)+buf_set_u64(w+512,8,3809902) in law_append(w+(z&0),w+512,11)) :
  id==8 ? (let z=buf_set_u64(w+512,0,7308339910637986348)+buf_set_u64(w+512,8,8317129703536354676)+buf_set_u64(w+512,16,7021786302599277669)+buf_set_u64(w+512,24,8080084601012185460)+buf_set_u64(w+512,32,3180235564321760626)+buf_set_u64(w+512,40,8317988427071579170)+buf_set_u64(w+512,48,25678142519863668) in law_append(w+(z&0),w+512,55)) :
  id==9 ? (let z=buf_set_u64(w+512,0,7308339910637986348)+buf_set_u64(w+512,8,7310875413622973812)+buf_set_u64(w+512,16,8386109761144169004)+buf_set_u64(w+512,24,7810123811871682409)+buf_set_u64(w+512,32,7594232444605325669)+buf_set_u64(w+512,40,7163384721449052001)+buf_set_u64(w+512,48,1530536563) in law_append(w+(z&0),w+512,52)) :
  id==10 ? (let z=buf_set_u64(w+512,0,2478500893716259451)+buf_set_u64(w+512,8,8390876208520395578)+buf_set_u64(w+512,16,7308895158424779298)+buf_set_u64(w+512,24,14882) in law_append(w+(z&0),w+512,26)) :
  id==11 ? (let z=buf_set_u64(w+512,0,7161130645184520748)+buf_set_u64(w+512,8,249686025588) in law_append(w+(z&0),w+512,13)) :
  id==12 ? (let z=buf_set_u64(w+512,0,4189021028713901181)+buf_set_u64(w+512,8,4189022128297484923) in law_append(w+(z&0),w+512,16)) :
  id==13 ? (let z=buf_set_u64(w+512,0,7306086967067573629)+buf_set_u64(w+512,8,14882) in law_append(w+(z&0),w+512,10)) :
  id==14 ? (let z=buf_set_u64(w+512,0,2478500838200517164)+buf_set_u64(w+512,8,58) in law_append(w+(z&0),w+512,9)) :
  id==15 ? (let z=buf_set_u64(w+512,0,8746658392647541292)+buf_set_u64(w+512,8,975332724) in law_append(w+(z&0),w+512,12)) :
  id==16 ? (let z=buf_set_u64(w+512,0,8029468853725831724)+buf_set_u64(w+512,8,7018986872783860851)+buf_set_u64(w+512,16,249682081074) in law_append(w+(z&0),w+512,21)) :
  id==17 ? (let z=buf_set_u64(w+512,0,32093) in law_append(w+(z&0),w+512,2)) :
  id==18 ? (let z=buf_set_u64(w+512,0,7165064753837124701)+buf_set_u64(w+512,8,25678142268339297) in law_append(w+(z&0),w+512,15)) :
  id==19 ? (let z=buf_set_u64(w+512,0,8319683848551211643)+buf_set_u64(w+512,8,8097873926167869986)+buf_set_u64(w+512,16,7021712341974934896)+buf_set_u64(w+512,24,7815273924335593326)+buf_set_u64(w+512,32,7955434372052692076)+buf_set_u64(w+512,40,7526464282841871215)+buf_set_u64(w+512,48,63918612755041) in law_append(w+(z&0),w+512,54)) :
  id==20 ? (let z=buf_set_u64(w+512,0,8319683848551211643)+buf_set_u64(w+512,8,6874872793023003170)+buf_set_u64(w+512,16,7521983764435790189)+buf_set_u64(w+512,24,7306930285237644322)+buf_set_u64(w+512,32,2462462309347244578)+buf_set_u64(w+512,40,8391173050692888932)+buf_set_u64(w+512,48,3833233334085837673)+buf_set_u64(w+512,56,3809846) in law_append(w+(z&0),w+512,59)) :
  id==21 ? (let z=buf_set_u64(w+512,0,7379557499027991645)+buf_set_u64(w+512,8,3630297619369321313)+buf_set_u64(w+512,16,975320629) in law_append(w+(z&0),w+512,20)) :
  id==22 ? (let z=buf_set_u64(w+512,0,7811898643973349932)+buf_set_u64(w+512,8,8462092676167070309)+buf_set_u64(w+512,16,3906083645759381364)+buf_set_u64(w+512,24,14882) in law_append(w+(z&0),w+512,26)) :
  id==23 ? (let z=buf_set_u64(w+512,0,32093) in law_append(w+(z&0),w+512,2)) :
  law_fail(w);
/// Append one exact mapped diagnostic POINT entry, no executable action.
fn ldq_diag_json(w:int,r:int)->int =
  let a=law_decimal(ldq_lit(w,10),ldp_get(r,3)) in
  let b=law_decimal(ldq_lit(a,11),ldp_get(r,4)) in
  let c=law_decimal(ldq_lit(b,12),ldp_get(r,3)) in
  let d=law_decimal(ldq_lit(c,11),ldp_get(r,4)) in
  let e=law_string(ldq_lit(d,13),r+96,ldp_get(r,6)) in
  let f=law_decimal(ldq_lit(e,14),ldp_get(r,5)) in
  let g=law_decimal(ldq_lit(f,15),ldp_get(r,2)) in
  law_byte(law_hash(ldq_lit(g,16),r+64),125);
/// Emit one mapped record only for its exact selected module group.
fn ldq_diag_step(w:int,i:int,p:int,module:int)->int =
  let r=ldq_record(p,i) in ldp_get(r,0)!=17 || ldp_get(r,1)!=module ? w :
  let count=buf_u64(w+2048,0),a=count>0 ? law_byte(w,44) : w in
  let z=buf_set_u64(a+2048,0,count+1) in ldq_diag_json(a+(z&0),r);
/// Serialize one exact current versioned module group, preview or explicit clear.
fn ldq_group_json(w:int,m:int,p:int,module:int)->int =
  let t=ldm_ticket(m,module),a=law_string(ldq_lit(w,6),t+256,ldp_get(t,6)) in
  let b=law_decimal(ldq_lit(a,7),ldp_get(t,4)) in
  let c=ldq_lit(b,ldp_get(p,1)==1 ? 8 : 9) in
  let z=buf_set_u64(c+2048,0,0) in
  ldq_lit(iterate(ldq_diag_step,ldp_get(p,2),c+(z&0),p,module),17);
/// Emit bounded groups in canonical manifest module order.
fn ldq_group_step(w:int,i:int,m:int,p:int)->int =
  (ldp_get(p,3)&(1<<i))==0 ? w :
  let count=buf_u64(w+2056,0),a=count>0 ? law_byte(w,44) : w in
  let z=buf_set_u64(a+2056,0,count+1) in ldq_group_json(a+(z&0),m,p,i);
/// Emit one explicitly unlocated diagnostic with null range and raw log hash.
fn ldq_unlocated_step(w:int,i:int,p:int)->int =
  let r=ldq_record(p,i),status=ldp_get(r,0) in status==17 ? w :
  let count=buf_u64(w+2048,0),a=count>0 ? law_byte(w,44) : w in
  let z=buf_set_u64(a+2048,0,count+1) in
  law_byte(law_hash(ldq_lit(a+(z&0),status==18 ? 19 : 20),r+64),125);
/// Serialize exact local committed plan with partial/clear distinction.
fn ldq_render_body(w:int,m:int,p:int,generation:int)->int =
  let a=law_identity_number(ldq_lit(w,ldp_get(p,1)==1 ? 1 : 2),generation) in
  let b=law_identity_number(ldq_lit(a,3),ldp_get(p,5)) in
  let c=law_hash(ldq_lit(b,4),m+160) in let d=ldq_lit(c,5) in
  let z=buf_set_u64(d+2056,0,0) in let e=iterate(ldq_group_step,ldp_get(m,1),d+(z&0),m,p) in
  let f=ldq_lit(e,18) in let q=buf_set_u64(f+2048,0,0) in
  let g=iterate(ldq_unlocated_step,ldp_get(p,2),f+(q&0),p) in
  ldp_get(p,1)==1 ? ldq_lit(g,23) :
  let h=law_hash(ldq_lit(g,21),p+192) in law_byte(law_hash(ldq_lit(h,22),p+224),125);
/// Render only a current committed local plan; stale suppresses entire publication.
/// Negative length means no authoritative plan bytes (no actual LSP publish).
effect(mmap) fn ldq_render(bar:int,cache:int,m:int,s:int,w:int,out:int,cap:int)->int =
  w<=0 ? -1 : let writer=w+764000,q=law_init(writer,out,cap) in
  let p=ldq_active(s,m,w) in p<=0 || ldm_current(bar,cache,m,w)!=1 ? -2+(law_fail(q)&0) :
  let gen=ldp_get(s,3),a=ldq_render_body(q,m,p,gen) in let n=law_finish(a) in n<0 ? -1 :
  ldm_current(bar,cache,m,w)!=1 || ldq_active(s,m,w)!=p || ldp_get(s,3)!=gen ? -2+(law_fail(a)&0) : n;
