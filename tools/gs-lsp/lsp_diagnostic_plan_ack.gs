import "tools/gs-lsp/lsp_diagnostic_publication_plan.gs"

// Inert, caller-owned TWO-PHASE local diagnostic batch acknowledgment.
// This is receipt identity, not authentication, transport, editor delivery,
// authority to apply a preview, or proof of host publication. The caller
// serializes calls; no concurrency/crash persistence claim. No editor writes.
// Batch8192: schema/count/module mask/mode/session/barrier gen/compile id/
// planner gen/local batch id/unlocated count/member count. Seals+128 manifest,
// +160 plan,+192 planner header,+224 batch. Groups+512 stride1536, canonical
// module order; source version/epoch/length/URI length, diagnostic count,
// plan gen/cid/session/barrier gen/ordinal; +128 raw SHA,+160 ticket seal,
// +192 SHA of ordered mapped records,+224 manifest,+256 plan,+288 group seal,
// +320 exact URI. A partial failure remains preview, never clear.
// State28672: sealed 4096 header, last offered receipt8192, two local committed
// receipt8192 slots. Header schema/session/highwater/phase/ack mask/count/
// committed id/commit generation/last planner gen/committed planner gen/slot.
// Session monotonic; one outstanding batch. Any stale member invalidates it.
// Work820000; caller buffers distinct, fixed size, never alias.

/// Return fixed local batch receipt bytes.
fn ldaa_batch_bytes()->int = 8192;
/// Return fixed synthetic group acknowledgment bytes.
fn ldaa_ack_bytes()->int = 512;
/// Return bounded state bytes for one outstanding batch and two commit slots.
fn ldaa_state_bytes()->int = 28672;
/// Return required nonaliasing work storage.
fn ldaa_work_bytes()->int = 820000;
/// Locate canonical group by ordinal within an exact validated batch.
fn ldaa_group(b:int,i:int)->int = b+512+i*1536;
/// Locate one of two committed local receipt slots.
fn ldaa_slot(s:int,i:int)->int = s+12288+i*8192;
/// Count selected module bits among the bounded four manifest members.
fn ldaa_count_step(n:int,i:int,mask:int)->int = n+((mask>>i)&1);
/// Use bounded caller work for ACK-specific SHA256 without extra per-call allocation.
effect(mmap) fn ldaa_sha(w:int,p:int,n:int,out:int)->int =
  s256f_digest_buf_arena(s256f_arena_init(w+805000),p,n,out);
/// Recompute fixed-size receipt digest with the seal field zero.
effect(mmap) fn ldaa_digest(p:int,n:int,seal:int,w:int,out:int)->int =
  let tmp=w+788192,z=buf_copy(tmp,p,n) in
  let q=iterate(ldp_zero_step,4,0,tmp+seal+(z&0)) in ldaa_sha(w,tmp+(q&0),n,out)==0 ? 1 : 0;
/// Collect exact ordered mapped records for one selected module.
fn ldaa_records_step(n:int,i:int,p:int,module:int,tmp:int)->int =
  let r=ldq_record(p,i) in ldp_get(r,0)!=17 || ldp_get(r,1)!=module ? n :
  n+1+(buf_copy(tmp+n*256,r,256)&0);
/// Construct one group from canonical plan and exact declared source ticket.
effect(mmap) fn ldaa_build_group(ord:int,module:int,b:int,p:int,m:int,w:int)->int =
  ord<0 ? ord : (ldp_get(p,3)&(1<<module))==0 ? ord :
  let g=ldaa_group(b,ord),t=ldm_ticket(m,module),mode=ldp_get(p,1),u=ldp_get(t,6),tmp=w+801032 in
  let n=iterate(ldaa_records_step,ldp_get(p,2),0,p,module,tmp) in
  u<=0 || u>1024 || (mode==1 && n<=0) || (mode==2 && n!=0) ? -1 :
  let z=buf_set_u64(g,0,1)+buf_set_u64(g,8,module)+buf_set_u64(g,16,mode)+
    buf_set_u64(g,24,ldp_get(t,4))+buf_set_u64(g,32,ldp_get(t,3))+buf_set_u64(g,40,ldp_get(t,5))+
    buf_set_u64(g,48,u)+buf_set_u64(g,56,n)+buf_set_u64(g,64,ldp_get(b,7))+
    buf_set_u64(g,72,ldp_get(b,6))+buf_set_u64(g,80,ldp_get(b,4))+buf_set_u64(g,88,ldp_get(b,5))+
    buf_set_u64(g,96,ord)+buf_copy(g+128,t+128,32)+buf_copy(g+160,t+192,32)+
    buf_copy(g+224,b+128,32)+buf_copy(g+256,b+160,32)+buf_copy(g+320,t+256,u) in
  ldaa_sha(w,tmp+(z&0),n*256,g+192)!=0 || ldaa_digest(g,1536,288,w,w+801000)!=1 ? -1 :
  ord+1+(buf_copy(g+288,w+801000,32)&0);
/// Build exact immutable local batch from a current manifest and committed planner receipt.
effect(mmap) fn ldaa_build(bar:int,cache:int,m:int,planner:int,bid:int,b:int,w:int)->int =
  b<=0 || w<=0 ? 201 : let z=iterate(ldp_zero_step,1024,0,b) in
  bid<=0 || ldm_shape(m,w)!=1 ? 20+(z&0) : ldm_current(bar,cache,m,w)!=1 ? 19 :
  let p=ldq_active(planner,m,w) in p<=0 ? 19 :
  let count=iterate(ldaa_count_step,ldp_get(m,1),0,ldp_get(p,3)) in
  let h=buf_set_u64(b,0,1)+buf_set_u64(b,8,count)+buf_set_u64(b,16,ldp_get(p,3))+
    buf_set_u64(b,24,ldp_get(p,1))+buf_set_u64(b,32,ldp_get(m,4))+buf_set_u64(b,40,ldp_get(m,5))+
    buf_set_u64(b,48,ldp_get(m,3))+buf_set_u64(b,56,ldp_get(planner,3))+buf_set_u64(b,64,bid)+
    buf_set_u64(b,72,ldp_get(p,4))+buf_set_u64(b,80,ldp_get(m,1))+buf_copy(b+128,m+160,32)+
    buf_copy(b+160,p+160,32)+buf_copy(b+192,planner+192,32) in
  iterate(ldaa_build_group,ldp_get(m,1),0,b+(h&0),p,m,w)!=count ||
    ldaa_digest(b,8192,224,w,w+801000)!=1 ? 20 : 0+(buf_copy(b+224,w+801000,32)&0);
/// Check fixed batch integrity and bounded fields even if its snapshot later becomes stale.
effect(mmap) fn ldaa_shape(b:int,w:int)->int =
  b<=0 || w<=0 || ldp_get(b,0)!=1 || ldp_get(b,1)<0 || ldp_get(b,1)>4 ||
  ldp_get(b,10)<=0 || ldp_get(b,10)>4 || ldp_get(b,4)<=0 || ldp_get(b,5)<=0 ||
  ldp_get(b,6)<=0 || ldp_get(b,7)<=0 || ldp_get(b,8)<=0 || ldp_get(b,9)<0 || ldp_get(b,9)>8 ? 0 :
  let mode=ldp_get(b,3),cnt=ldp_get(b,1),mask=ldp_get(b,2),members=ldp_get(b,10) in
  (mode!=1 && mode!=2) || mask<0 || mask>=(1<<members) || cnt!=iterate(ldaa_count_step,members,0,mask) ||
  (mode==2 && (cnt!=members || ldp_get(b,9)!=0)) ||
  iterate(ldm_zero_byte_step,40,1,b+88)!=1 ||
  iterate(ldm_zero_byte_step,256,1,b+256)!=1 ||
  iterate(ldm_zero_byte_step,8192-512-cnt*1536,1,ldaa_group(b,cnt))!=1 ||
  ldaa_digest(b,8192,224,w,w+801000)!=1 || lsc_equal(b+224,w+801000,32)!=1 ? 0 : 1;
/// Rebuild and compare all exact batch bytes against current plan and all source snapshots.
effect(mmap) fn ldaa_current(bar:int,cache:int,m:int,planner:int,b:int,w:int)->int =
  ldaa_shape(b,w)!=1 ? 20 : let tmp=w+780000 in
  let rc=ldaa_build(bar,cache,m,planner,ldp_get(b,8),tmp,w) in
  rc!=0 ? rc : lsc_equal(b,tmp,8192)==1 ? 0 : 19;
/// Construct canonical local ACK from exact batch group, never claiming transport delivery.
effect(mmap) fn ldaa_ack_make(b:int,ord:int,a:int,w:int)->int =
  a<=0 || ldaa_shape(b,w)!=1 || ord<0 || ord>=ldp_get(b,1) ? 20 :
  let g=ldaa_group(b,ord),z=iterate(ldp_zero_step,64,0,a) in
  let q=buf_set_u64(a,0,1)+buf_set_u64(a,8,ldp_get(b,8))+buf_set_u64(a,16,ord)+buf_set_u64(a,24,ldp_get(g,1))+
    buf_set_u64(a,32,ldp_get(b,4))+buf_set_u64(a,40,ldp_get(b,6))+buf_set_u64(a,48,ldp_get(b,7))+
    buf_set_u64(a,56,ldp_get(g,3))+buf_set_u64(a,64,ldp_get(g,4))+buf_set_u64(a,72,ldp_get(g,2))+
    buf_copy(a+128,g+128,32)+buf_copy(a+160,g+288,32)+buf_copy(a+192,b+224,32)+
    buf_copy(a+224,b+128,32)+buf_copy(a+256,b+160,32) in (z+q)&0;
/// Check exact retained last offered batch and nonaliasing committed receipt slots.
effect(mmap) fn ldaa_state_batches(s:int,w:int)->int =
  let bid=ldp_get(s,2),phase=ldp_get(s,3),cnt=ldp_get(s,5),mask=ldp_get(s,4),cid=ldp_get(s,6),gen=ldp_get(s,7),i=ldp_get(s,10),b=s+4096 in
  (bid==0 && (phase!=0 || cnt!=0 || mask!=0 || ldp_get(s,8)!=0 ||
    iterate(ldm_zero_byte_step,32,1,s+128)!=1)) ||
  (bid>0 && (phase<1 || phase>4 || cnt<0 || cnt>4 || mask<0 || mask>=(1<<cnt) ||
    ldaa_shape(b,w)!=1 || ldp_get(b,8)!=bid || ldp_get(b,4)!=ldp_get(s,1) || ldp_get(b,1)!=cnt ||
    ldp_get(b,7)!=ldp_get(s,8) || lsc_equal(b+224,s+128,32)!=1 ||
    (phase==1 && (cnt==0 || mask==(1<<cnt)-1)) ||
    (phase==2 && (cnt==0 || mask!=(1<<cnt)-1 || cid!=bid)) ||
    (phase==4 && cnt!=0))) ? 0 :
  cid==0 ? (gen==0 && i== -1 && ldp_get(s,9)==0 && iterate(ldm_zero_byte_step,32,1,s+160)==1 ? 1 : 0) :
  cid<0 || cid>bid || gen<=0 || i<0 || i>1 ? 0 :
  let active=ldaa_slot(s,i) in ldaa_shape(active,w)==1 && ldp_get(active,8)==cid &&
    ldp_get(active,4)==ldp_get(s,1) && ldp_get(active,7)==ldp_get(s,9) &&
    lsc_equal(active+224,s+160,32)==1 &&
    (phase!=2 || lsc_equal(active,b,8192)==1) ? 1 : 0;
/// Validate sealed header and retained receipts; hashes are integrity, not authentication.
effect(mmap) fn ldaa_state_shape(s:int,w:int)->int =
  s<=0 || w<=0 || ldp_get(s,0)!=1 || ldp_get(s,1)<=0 || ldp_get(s,2)<0 ||
  iterate(ldm_zero_byte_step,40,1,s+88)!=1 || iterate(ldm_zero_byte_step,4096-224,1,s+224)!=1 ||
  ldaa_digest(s,4096,192,w,w+801000)!=1 || lsc_equal(s+192,w+801000,32)!=1 ? 0 : ldaa_state_batches(s,w);
/// Seal and install prepared local header after bounded in-memory staging.
effect(mmap) fn ldaa_install(s:int,h:int,w:int,rc:int)->int =
  ldaa_digest(h,4096,192,w,w+801000)!=1 ? 201 :
  let q=buf_copy(h+192,w+801000,32) in rc+(buf_copy(s,h,4096+(q&0))&0);
/// Initialize an explicit strictly newer session, discarding prior local receipts.
effect(mmap) fn ldaa_init(s:int,session:int,w:int)->int =
  s<=0 || w<=0 || session<=0 ||
  (ldp_get(s,0)!=0 && (ldaa_state_shape(s,w)!=1 || session<=ldp_get(s,1))) ? 20 :
  let h=w+796384,z=iterate(ldp_zero_step,512,0,h) in
  let q=buf_set_u64(h,0,1)+buf_set_u64(h,8,session)+buf_set_u64(h,80,-1) in
  ldaa_digest(h+((z+q)&0),4096,192,w,w+801000)!=1 ? 201 :
  let seal=buf_copy(h+192,w+801000,32) in
  let clear=iterate(ldp_zero_step,3584,0,s+(seal&0)) in buf_copy(s,h,4096+(clear&0))&0;
/// Offer current batch: 17 pending, 18 exact duplicate, 19 stale, 20 conflict, 23 no groups.
effect(mmap) fn ldaa_offer(bar:int,cache:int,m:int,planner:int,b:int,s:int,w:int)->int =
  ldaa_state_shape(s,w)!=1 || ldaa_shape(b,w)!=1 || ldp_get(b,4)!=ldp_get(s,1) ? 20 :
  let cur=ldaa_current(bar,cache,m,planner,b,w),bid=ldp_get(b,8),last=ldp_get(s,2) in
  cur!=0 ? cur : bid<last ? 19 : bid==last ?
    (lsc_equal(b,s+4096,8192)!=1 ? 20 : ldp_get(s,3)==3 ? 19 : 18) :
  ldp_get(s,3)==1 ? 20 :
  let h=w+796384,copy=buf_copy(h,s,4096),n=ldp_get(b,1) in
  let z=buf_set_u64(h,16,bid)+buf_set_u64(h,24,n==0 ? 4 : 1)+buf_set_u64(h,32,0)+buf_set_u64(h,40,n)+
    buf_set_u64(h,64,ldp_get(b,7))+buf_copy(h+128,b+224,32) in
  ldaa_digest(h+((copy+z)&0),4096,192,w,w+801000)!=1 ? 201 :
  let seal=buf_copy(h+192,w+801000,32) in
  let stage=buf_copy(s+4096,b,8192+(seal&0)) in
  (n==0 ? 23 : 17)+(buf_copy(s,h,4096+(stage&0))&0);
/// Explicitly abort outstanding receipt without changing any local committed receipt.
effect(mmap) fn ldaa_abort(s:int,bid:int,w:int)->int =
  ldaa_state_shape(s,w)!=1 || bid<=0 ? 20 : bid!=ldp_get(s,2) ? 19 :
  ldp_get(s,3)==3 ? 18 : ldp_get(s,3)!=1 ? 20 :
  let h=w+796384,z=buf_copy(h,s,4096) in
  let q=buf_set_u64(h,24,3) in ldaa_install(s,h+((z+q)&0),w,24);
/// Finalize all acknowledged groups into inactive local slot, then seal header.
effect(mmap) fn ldaa_commit(s:int,h:int,w:int)->int =
  let gen=ldp_get(s,7),i=ldp_get(s,10)==0 ? 1 : 0,b=s+4096,dst=ldaa_slot(s,i) in
  gen>=9223372036854775806 ? 201 :
  let copy=buf_copy(dst,b,8192) in
  lsc_equal(dst+(copy&0),b,8192)!=1 ? 201 :
  let q=buf_set_u64(h,24,2)+buf_set_u64(h,48,ldp_get(s,2))+buf_set_u64(h,56,gen+1)+
    buf_set_u64(h,72,ldp_get(b,7))+buf_set_u64(h,80,i)+buf_copy(h+160,b+224,32) in
  ldaa_install(s,h+(q&0),w,22);
/// Record synthetic exact group ACK; all-group gate; stale abort; no real delivery.
effect(mmap) fn ldaa_receive(bar:int,cache:int,m:int,planner:int,a:int,s:int,w:int)->int =
  a<=0 || ldaa_state_shape(s,w)!=1 || ldp_get(a,0)!=1 ? 20 :
  let bid=ldp_get(a,1),last=ldp_get(s,2),phase=ldp_get(s,3),b=s+4096,ord=ldp_get(a,2),tmp=w+800480 in
  bid!=last || phase==0 || phase==3 ? 19 : phase==4 ? 20 :
  ldaa_ack_make(b,ord,tmp,w)!=0 || lsc_equal(a,tmp,512)!=1 ? 20 :
  let cur=ldaa_current(bar,cache,m,planner,b,w) in
  cur!=0 ? (phase==1 ? (let aborted=ldaa_abort(s,bid,w) in aborted==24 ? 19 : aborted) : 19) :
  let mask=ldp_get(s,4),bit=1<<ord in (mask&bit)!=0 ? 18 : phase!=1 ? 20 :
  let h=w+796384,z=buf_copy(h,s,4096) in let q=buf_set_u64(h,32,mask|bit) in
  (mask|bit)==(1<<ldp_get(s,5))-1 ? ldaa_commit(s,h+((z+q)&0),w) : ldaa_install(s,h+((z+q)&0),w,21);
/// Return local committed group batch only while entire declared snapshot and planner remain current.
effect(mmap) fn ldaa_active(bar:int,cache:int,m:int,planner:int,s:int,w:int)->int =
  ldaa_state_shape(s,w)!=1 || ldp_get(s,6)<=0 ? 0 :
  let b=ldaa_slot(s,ldp_get(s,10)) in ldaa_current(bar,cache,m,planner,b,w)==0 ? b : 0;
