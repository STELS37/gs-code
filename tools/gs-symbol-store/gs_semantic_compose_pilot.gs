// Native bounded benign scalar semantic composition pilot. No filesystem,
// repo refs, lease service, sockets, process launch or publication.
// 6 symbols, 5 exact scalar fields each: body, doc, signature, effect, contract.
// Field identity = (symbol index, field kind), values are exact toy scalars.
// Immutable base/current comparison, stage output only on READY/REVERIFY.
// An actual source-tree digest and authenticated receipt belong to the prior
// snapshot-intent phase; this model does not claim production read closure.
/// Copy one exact word of a toy semantic snapshot.
effect(mmap) fn scp_copy_step(a:int,i:int,b:int) -> int =
  a+(buf_set_u64(a,i*8,buf_u64(b,i*8))&0);
/// Copy all 30 fields and their generation.
effect(mmap) fn scp_copy(a:int,b:int) -> int=iterate(scp_copy_step,31,a,b);
/// Compare one exact semantic field or generation.
effect(mmap) fn scp_eq_step(ok:int,i:int,a:int,b:int) -> int =
  ok==1&&buf_u64(a,i*8)==buf_u64(b,i*8)?1:0;
/// Equality of full bounded snapshots, not path or truncated hash.
effect(mmap) fn scp_eq(a:int,b:int) -> int=iterate(scp_eq_step,31,1,a,b);
/// Validate typed scalar and contract bounds of one benign function.
effect(mmap) fn scp_valid_step(ok:int,i:int,p:int) -> int =
  ok!=1?0:
  let off=40*i in
  let body=buf_u64(p,off) in let doc=buf_u64(p,off+8) in
  let cap=buf_u64(p,off+32) in
  body>=0&&body<=255&&doc>=0&&doc<=255&&buf_u64(p,off+16)==1&&
  buf_u64(p,off+24)==0&&cap>=0&&cap<=255&&body<=cap?1:0;
/// Require every toy symbol to satisfy its current contract.
effect(mmap) fn scp_valid(p:int) -> int =
  buf_u64(p,240)>0&&iterate(scp_valid_step,6,1,p)==1?1:0;
/// Exact read footprint preimage, strict order and unique slot.
effect(mmap) fn scp_read_shape(mask:int,i:int,base:int,q:int) -> int =
  mask<0?mask:
  let r=q+32+16*i in let k=buf_u64(r,0) in
  k<0||k>=30||(i>0&&k<=buf_u64(r-16,0))||buf_u64(r,8)!=buf_u64(base,k*8)?-1:
  mask|(1<<k);
/// Exact write footprint preimage, no unsupported field mutations or no-op write.
/// Body edits require all three pinned signature/effect/contract read identities.
effect(mmap) fn scp_write_shape(mask:int,i:int,base:int,q:int,reads:int) -> int =
  mask<0?mask:
  let r=q+544+24*i in let k=buf_u64(r,0) in
  k<0||k>=30||(i>0&&k<=buf_u64(r-24,0))?-1:
  let old=buf_u64(r,8) in let new=buf_u64(r,16) in let kind=k%5 in
  (kind!=0&&kind!=1)||old!=buf_u64(base,k*8)||old==new||new<0||new>255?-1:
  kind==0&&(((reads&(28<<k))!=(28<<k))||new>buf_u64(base,(k+4)*8))?-1:
  mask|(1<<k);
/// Write/write collision if current contains neither exact preimage nor proposed value.
effect(mmap) fn scp_ww_step(ok:int,i:int,cur:int,q:int) -> int =
  ok!=1?0:
  let r=q+544+24*i in let v=buf_u64(cur,buf_u64(r,0)*8) in
  v==buf_u64(r,8)||v==buf_u64(r,16)?1:0;
/// Read/write staleness requires revalidation; no silent overwrite.
effect(mmap) fn scp_rw_step(ok:int,i:int,cur:int,q:int) -> int =
  ok!=1?0:
  let r=q+32+16*i in
  buf_u64(cur,buf_u64(r,0)*8)==buf_u64(r,8)?1:0;
/// Every proposed write already identical (idempotent, only after read check).
effect(mmap) fn scp_same_step(ok:int,i:int,cur:int,q:int) -> int =
  ok!=1?0:
  let r=q+544+24*i in
  buf_u64(cur,buf_u64(r,0)*8)==buf_u64(r,16)?1:0;
/// Materialize one validated write into the private staged snapshot.
effect(mmap) fn scp_write_step(p:int,i:int,q:int) -> int =
  let r=q+544+24*i in p+(buf_set_u64(p,buf_u64(r,0)*8,buf_u64(r,16))&0);
/// Validate and stage one toy intent atomically; never publishes.
/// 0 READY, 1 RECOMPOSE_REVERIFY, 2 IDEMPOTENT, 3 WW, 4 RW, 7 INVALID.
effect(mmap) fn scp_apply(base:int,cur:int,q:int,out:int) -> int =
  let nr=buf_u64(q,16) in let nw=buf_u64(q,24) in
  let bg=buf_u64(base,240) in let cg=buf_u64(cur,240) in
  scp_valid(base)!=1||scp_valid(cur)!=1||buf_u64(q,0)<=0||buf_u64(q,8)!=bg||
  nr<0||nr>32||nw<1||nw>8||cg<bg||cg>=9223372036854775807||
  (cg==bg&&scp_eq(base,cur)!=1)?7:
  let reads=iterate(scp_read_shape,nr,0,base,q) in
  reads<0?7:
  let writes=iterate(scp_write_shape,nw,0,base,q,reads) in
  writes<0?7:
  iterate(scp_ww_step,nw,1,cur,q)!=1?3:
  iterate(scp_rw_step,nr,1,cur,q)!=1?4:
  iterate(scp_same_step,nw,1,cur,q)==1?2:
  let p=scp_copy(out,cur) in
  let st=iterate(scp_write_step,nw,p,q) in
  let z=buf_set_u64(st,240,cg+1) in (cg==bg?0:1)+(z&0);
/// Initialize one toy function's source fields.
effect(mmap) fn scp_init_step(p:int,i:int) -> int =
  let o=i*40 in
  p+((buf_set_u64(p,o,i)+buf_set_u64(p,o+8,0)+buf_set_u64(p,o+16,1)+
  buf_set_u64(p,o+24,0)+buf_set_u64(p,o+32,255))&0);
/// Reconstruct the known immutable fixture base.
effect(mmap) fn scp_init(p:int) -> int =
  let a=iterate(scp_init_step,6,p) in a+(buf_set_u64(a,240,1)&0);
/// Construct one bounded intent header in scratch.
effect(mmap) fn scp_header(q:int,task:int,gen:int,nr:int,nw:int) -> int =
  q+((buf_set_u64(q,0,task)+buf_set_u64(q,8,gen)+buf_set_u64(q,16,nr)+buf_set_u64(q,24,nw))&0);
/// Write one exact read row.
effect(mmap) fn scp_read_row(q:int,i:int,k:int,v:int) -> int =
  q+((buf_set_u64(q,32+16*i,k)+buf_set_u64(q,40+16*i,v))&0);
/// Write one exact write row.
effect(mmap) fn scp_write_row(q:int,i:int,k:int,old:int,new:int) -> int =
  q+((buf_set_u64(q,544+24*i,k)+buf_set_u64(q,552+24*i,old)+buf_set_u64(q,560+24*i,new))&0);
/// Construct one of six independent body-improvement intents.
effect(mmap) fn scp_worker(q:int,k:int) -> int =
  let h=scp_header(q,k+1,1,3,1) in
  let a=scp_read_row(h,0,k*5+2,1) in
  let b=scp_read_row(a,1,k*5+3,0) in
  let c=scp_read_row(b,2,k*5+4,255) in
  scp_write_row(c,0,k*5,k,k+10);
/// Select the nth available symbol in ascending order using a bounded mask.
fn scp_pick_step(state:int,i:int,mask:int) -> int =
  state<0?state: (mask&(1<<i))==0?state:state==0?-i-1:state-1;
/// Decode selected symbol or invalid result.
fn scp_pick(mask:int,nth:int) -> int =
  let s=iterate(scp_pick_step,6,nth,mask) in s>=0?-1:-s-1;
/// Small fixed factorial table for all six-worker permutations.
fn scp_fact(n:int) -> int =
  n==0||n==1?1:n==2?2:n==3?6:n==4?24:n==5?120:720;
/// Verify each materialized toy function before fixture acceptance.
effect(mmap) fn scp_sem_step(ok:int,i:int,p:int,remaining:int) -> int =
  ok!=1?0:
  let o=i*40 in
  buf_u64(p,o)==((remaining&(1<<i))!=0?i:i+10)&&
  buf_u64(p,o+8)==0&&buf_u64(p,o+16)==1&&buf_u64(p,o+24)==0&&buf_u64(p,o+32)==255?1:0;
/// Replay one deterministic schedule. Each staged result is independently checked.
effect(mmap) fn scp_perm_step(mask:int,i:int,p:int) -> int =
  mask<0?mask:
  let perm=buf_u64(p,2000) in let rem=6-i in
  let k=scp_pick(mask,(perm/scp_fact(rem-1))%rem) in
  k<0?-1:
  let q=scp_worker(p+1024,k) in
  let code=scp_apply(p,p+256,q,p+512) in
  let next=mask^(1<<k) in
  code!=(i==0?0:1)||scp_valid(p+512)!=1||
  buf_u64(p+512,240)!=i+2||iterate(scp_sem_step,6,1,p+512,next)!=1?-1:
  let cp=scp_copy(p+256,p+512) in
  let c=buf_set_u64(p+(cp&0),2008,buf_u64(p,2008)*6+k) in
  next+(c&0);
/// Exhaustive schedule case; same final fields and generation are required.
effect(mmap) fn scp_perm_case(ok:int,i:int,p:int) -> int =
  ok!=1?0:
  let b=scp_init(p) in let a=scp_copy(p+256,b) in
  let w=buf_set_u64(p+(a&0),2000,i)+buf_set_u64(p,2008,0) in
  let end=iterate(scp_perm_step,6,63,p+(w&0)) in
  end!=0||buf_u64(p+256,240)!=7||iterate(scp_sem_step,6,1,p+256,0)!=1?0:
  let code=buf_u64(p,2008) in
  code<0||code>=46656||buf_byte(p+8192,code)!=0?0:
  1+(buf_set_byte(p+8192,code,1)&0);
/// Fill scratch stage with a sentinel so rejection cannot silently mutate it.
effect(mmap) fn scp_fill_step(p:int,i:int) -> int =
  p+(buf_set_u64(p,i*8,987654321)&0);
/// Verify a rejection or idempotent result leaves every output byte unchanged.
effect(mmap) fn scp_reject(p:int,q:int,want:int) -> int =
  let a=iterate(scp_fill_step,31,p+512) in
  let b=scp_copy(p+768,a) in
  scp_apply(p,p+256,q,p+512)==want&&scp_eq(p+512,b)==1?1:0;
/// Build an independent doc-only edit for symbol zero.
effect(mmap) fn scp_doc(q:int) -> int =
  scp_write_row(scp_header(q,9,1,0,1),0,1,0,1);
/// Test commuting body/documentation edits in one symbol in either order.
effect(mmap) fn scp_doc_order(p:int,order:int) -> int =
  let a=scp_init(p) in let b=scp_copy(p+256,a) in
  let q=order==0?scp_worker(p+1024+(b&0),0):scp_doc(p+1024+(b&0)) in
  scp_apply(p,p+256,q,p+512)!=0?0:
  let c=scp_copy(p+256,p+512) in
  let q2=order==0?scp_doc(p+1024+(c&0)):scp_worker(p+1024+(c&0),0) in
  scp_apply(p,p+256,q2,p+512)!=1?0:
  let a2=scp_copy(p+256,p+512) in
  buf_u64(a2,0)==10&&buf_u64(a2,8)==1&&buf_u64(a2,240)==3?1:0;
/// Exercise exact rejection classifications and atomic stage on benign operands.
effect(mmap) fn scp_negative(p:int) -> int =
  let a=scp_init(p) in let cur=scp_copy(p+256,a) in let q=scp_worker(p+1024+(cur&0),0) in
  scp_apply(p,p+256,q,p+512)!=0?0:
  let c=scp_copy(p+256,p+512) in
  scp_reject(p,q+(c&0),2)!=1?0:
  let w=scp_write_row(q,0,0,0,20) in
  scp_reject(p,w,3)!=1?0:
  let r=scp_header(q,2,1,4,1) in
  let r0=scp_read_row(r,0,0,0) in let r1=scp_read_row(r0,1,7,1) in
  let r2=scp_read_row(r1,2,8,0) in let r3=scp_read_row(r2,3,9,255) in
  let d=scp_write_row(r3,0,5,1,11) in
  scp_reject(p,d,4)!=1?0:
  let x=scp_worker(q,1) in let bad=scp_read_row(x,0,7,99) in
  scp_reject(p,bad,7)!=1?0:
  let x1=scp_worker(q,1) in let bad1=scp_header(x1,2,1,2,1) in
  scp_reject(p,bad1,7)!=1?0:
  let y=scp_header(q,10,1,6,2) in
  let y0=scp_read_row(y,0,2,1) in let y1=scp_read_row(y0,1,3,0) in
  let y2=scp_read_row(y1,2,4,255) in let y3=scp_read_row(y2,3,7,1) in
  let y4=scp_read_row(y3,4,8,0) in let y5=scp_read_row(y4,5,9,255) in
  let yw0=scp_write_row(y5,0,0,0,20) in let yw1=scp_write_row(yw0,1,5,1,11) in
  scp_reject(p,yw1,3)!=1?0:
  let z=scp_worker(q,1) in let z1=scp_write_row(z,0,5,1,1) in
  scp_reject(p,z1,7)!=1?0:
  let z2=scp_worker(q,1) in let z3=scp_header(z2,2,99,3,1) in
  scp_reject(p,z3,7);
/// Additional shape, staleness and multi-write composition cases.
effect(mmap) fn scp_more(p:int) -> int =
  let a=scp_init(p) in let cur=scp_copy(p+256,a) in let q=scp_worker(p+1024+(cur&0),0) in
  let dup=scp_read_row(q,1,2,1) in
  scp_reject(p,dup,7)!=1?0:
  let h=scp_worker(q,0) in let bad=scp_write_row(h,0,0,99,10) in
  scp_reject(p,bad,7)!=1?0:
  let h1=scp_worker(q,0) in let bad1=scp_write_row(h1,0,2,1,2) in
  scp_reject(p,bad1,7)!=1?0:
  let h2=scp_worker(q,0) in let x=buf_set_u64(p+256,0,2) in
  scp_reject(p,h2+(x&0),7)!=1?0:
  let reset=scp_copy(p+256,p) in let ver=buf_set_u64(reset,240,2) in
  scp_apply(p,p+256,h2+(ver&0),p+512)!=1?0:
  let cp=scp_copy(p+256,p) in
  let ch=buf_set_u64(cp,240,2)+buf_set_u64(cp,32,200) in
  scp_reject(p,h2+(ch&0),4)!=1?0:
  let reset2=scp_copy(p+256,p) in
  let m=scp_header(p+1024+(reset2&0),11,1,6,2) in
  let m0=scp_read_row(m,0,2,1) in let m1=scp_read_row(m0,1,3,0) in
  let m2=scp_read_row(m1,2,4,255) in let m3=scp_read_row(m2,3,7,1) in
  let m4=scp_read_row(m3,4,8,0) in let m5=scp_read_row(m4,5,9,255) in
  let mw0=scp_write_row(m5,0,0,0,10) in let mw1=scp_write_row(mw0,1,5,1,11) in
  scp_apply(p,p+256,mw1,p+512)!=0||scp_valid(p+512)!=1||
  buf_u64(p+512,0)!=10||buf_u64(p+512,40)!=11||buf_u64(p+512,240)!=2?0:1;

/// Initialize the distinct conversion-interference fixture (factor, divisor, caller argument).
effect(mmap) fn scp_units_base(p:int) -> int =
  let a=scp_init(p) in
  a+((buf_set_u64(a,0,1)+buf_set_u64(a,40,1)+buf_set_u64(a,80,0))&0);
/// Branch A changes conversion factor and existing caller divisor; signature stays intact.
effect(mmap) fn scp_units_a(q:int) -> int =
  let h=scp_header(q,21,1,7,2) in
  let r0=scp_read_row(h,0,0,1) in let r1=scp_read_row(r0,1,2,1) in
  let r2=scp_read_row(r1,2,3,0) in let r3=scp_read_row(r2,3,4,255) in
  let r4=scp_read_row(r3,4,7,1) in let r5=scp_read_row(r4,5,8,0) in
  let r6=scp_read_row(r5,6,9,255) in
  let w0=scp_write_row(r6,0,0,1,100) in scp_write_row(w0,1,5,1,100);
/// Branch B introduces a semantic caller (reserved toy slot); reads old helper behavior.
effect(mmap) fn scp_units_b(q:int) -> int =
  let h=scp_header(q,22,1,4,1) in
  let r0=scp_read_row(h,0,0,1) in let r1=scp_read_row(r0,1,12,1) in
  let r2=scp_read_row(r1,2,13,0) in let r3=scp_read_row(r2,3,14,255) in
  scp_write_row(r3,0,10,0,3);
/// Original base caller must still present two meters.
effect(mmap) fn scp_units_base_check(p:int) -> int =
  buf_u64(p,40)<=0?0:2*buf_u64(p,0)/buf_u64(p,40)==2?1:0;
/// B's original behavior is three meters, not 300 centimeters.
effect(mmap) fn scp_units_new_check(p:int) -> int =
  buf_u64(p,80)>0&&buf_u64(p,80)*buf_u64(p,0)==3?1:0;
/// Both orders of semantically interfering edits refuse automatic acceptance.
effect(mmap) fn scp_interference(p:int) -> int =
  let a=scp_units_base(p) in let c=scp_copy(p+256,a) in let qa=scp_units_a(p+1024+(c&0)) in
  scp_apply(p,p+256,qa,p+512)!=0||scp_units_base_check(p+512)!=1?0:
  let landed_a=scp_copy(p+256,p+512) in let qb=scp_units_b(p+1024+(landed_a&0)) in
  scp_reject(p,qb,4)!=1?0:
  let reset=scp_copy(p+256,p) in
  let qb2=scp_units_b(p+1024+(reset&0)) in
  scp_apply(p,p+256,qb2,p+512)!=0||scp_units_new_check(p+512)!=1||scp_units_base_check(p+512)!=1?0:
  let landed_b=scp_copy(p+256,p+512) in
  let qa2=scp_units_a(p+1024+(landed_b&0)) in
  scp_apply(p,p+256,qa2,p+512)!=1||scp_units_base_check(p+512)!=1||
  scp_units_new_check(p+512)!=0||scp_units_new_check(p+256)!=1?0:1;

/// Emit canonical GS source from checked final semantic field values only.
effect(mmap,write) fn scp_emit_step(ok:int,i:int,p:int) -> int =
  ok!=1?0:
  let v=buf_u64(p+256,i*40) in let tmp=p+2048 in
  let a=buf_set_byte(tmp,0,48+i)+buf_set_byte(tmp,1,48+v/10)+buf_set_byte(tmp,2,48+v%10) in
  let w=sys_write(1,"/// Composed benign fixture.\nfn f",33)+sys_write(1,tmp+(a&0),1)+
  sys_write(1,"()->int = ",10)+sys_write(1,tmp+1,2)+sys_write(1,";\n",2) in
  w==48?1:0;
/// Native selftest over all 720 schedules and actual canonical-source emission.
effect(mmap,write,exit) fn main() -> int =
  cli_argc()!=1?sys_exit(2):
  let p=sys_mmap_rw(65536) in
  p<=0?sys_exit(2):
  iterate(scp_perm_case,720,1,p)!=1?sys_exit(3):
  let final=scp_copy(p+3328,p+256) in
  scp_negative(p+(final&0))!=1||scp_more(p)!=1||scp_interference(p)!=1?sys_exit(4):
  scp_doc_order(p,0)!=1?sys_exit(5):
  let saved=scp_copy(p+3072,p+256) in
  scp_doc_order(p+(saved&0),1)!=1||scp_eq(p+3072,p+256)!=1?sys_exit(5):
  let back=scp_copy(p+256,p+3328) in
  iterate(scp_emit_step,6,1,p+(back&0))!=1?sys_exit(6):
  sys_exit(sys_write(1,"/// Consumer checks all composed functions.\nfn composed_sum()->int=f0()+f1()+f2()+f3()+f4()+f5();\n/// Check the exact composed arithmetic values.\neffect(exit) fn main()->int = sys_exit(f0()==10&&f1()==11&&f2()==12&&f3()==13&&f4()==14&&f5()==15&&composed_sum()==75?0:1);\n",270)==270?0:6);
