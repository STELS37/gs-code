import "std/slice.gs"

/// Independent nonuniform byte pattern for a caller-owned synthetic buffer.
fn mv_pattern(i:int)->int = (i*37+(i/7)*13+(i/64)*19+11)&255;
/// Initialize one byte from the independent snapshot pattern and return the same base.
effect(mmap) fn mv_init(p:int,i:int)->int =
  let z=buf_set_byte(p,i,mv_pattern(i)) in p+(z&0);

/// Expected post-memmove byte from the ORIGINAL snapshot, not incrementally copied data.
effect(mmap) fn mv_check(ok:int,i:int,p:int,dsn:int)->int =
  ok!=1 ? 0 :
  let d=dsn&65535 in let s=(dsn>>16)&65535 in let n=(dsn>>32)&65535 in
  let want=i>=d && i-d<n ? mv_pattern(s+i-d) : mv_pattern(i) in
  buf_byte(p,i)==want ? 1 : 0;

/// Represent the same effective ranges through four distinct valid base/offset decompositions.
/// The return must always be original dst base, not its effective dst+doff.
effect(mmap) fn mv_run(p:int,size:int,d:int,s:int,n:int,mode:int)->bool =
  let a=buf_set_u64(p-8,0,1234567) in let b=buf_set_u64(p,size,7654321) in
  let z=iterate(mv_init,size,p+(a&0)+(b&0)) in
  let db=mode==0 ? 0 : mode==1 ? d : mode==2 ? d/2 : (d>0 ? d-1 : 0) in
  let sb=mode==0 ? 0 : mode==1 ? s : mode==2 ? s/3 : (s>1 ? s-2 : 0) in
  let ret=bslice_move_n(z+db,d-db,z+sb,s-sb,n) in
  ret==p+db && iterate(mv_check,size,1,p,(d&65535)|((s&65535)<<16)|((n&65535)<<32))==1 &&
  buf_u64(p-8,0)==1234567 && buf_u64(p,size)==7654321;

/// All 16x16 relative starts, lengths 0..16, all four alias/base representations.
/// Every source/destination range stays inside the same valid 32B mapped buffer.
effect(mmap) fn mv_case(ok:int,i:int,p:int)->int =
  ok!=1 ? 0 :
  let mode=i/4352 in let t=i%4352 in let n=t%17 in
  let src=(t/17)%16 in let dst=t/272 in
  mv_run(p,32,dst,src,n,mode) ? 1 : 0;

/// One dense layout through all four ways of representing its effective ranges.
effect(mmap) fn mv_dense4(p:int,d:int,s:int,n:int)->bool =
  mv_run(p,1536,d,s,n,0) && mv_run(p,1536,d,s,n,1) &&
  mv_run(p,1536,d,s,n,2) && mv_run(p,1536,d,s,n,3);

/// Dense overlaps around the byte/word boundaries, both directions, adjacency,
/// non-overlap, exact alias and effective ranges ending exactly at capacity.
effect(mmap) fn mv_dense(p:int)->bool =
  mv_dense4(p,101,100,600) && mv_dense4(p,100,101,600) &&
  mv_dense4(p,107,100,8) && mv_dense4(p,100,107,8) &&
  mv_dense4(p,108,100,9) && mv_dense4(p,100,108,9) &&
  mv_dense4(p,163,100,64) && mv_dense4(p,100,163,64) &&
  mv_dense4(p,164,100,65) && mv_dense4(p,100,164,65) &&
  mv_dense4(p,511,0,512) && mv_dense4(p,0,511,512) &&
  mv_dense4(p,512,0,513) && mv_dense4(p,0,512,513) &&
  mv_dense4(p,512,0,512) && mv_dense4(p,0,512,512) &&
  mv_dense4(p,700,17,257) && mv_dense4(p,17,700,257) &&
  mv_dense4(p,512,512,1024) && mv_dense4(p,512,0,1024);

/// Prepare a different destination snapshot for independent nonalias byte regions.
effect(mmap) fn mv_init_other(p:int,i:int)->int =
  let z=buf_set_byte(p,i,(mv_pattern(i)+7)&255) in p+(z&0);
/// Compare an independent destination byte against source snapshot or original destination pattern.
effect(mmap) fn mv_check_other(ok:int,i:int,p:int,dsn:int)->int =
  ok!=1 ? 0 :
  let d=dsn&65535 in let s=(dsn>>16)&65535 in let n=(dsn>>32)&65535 in
  let want=i>=d && i-d<n ? mv_pattern(s+i-d) : ((mv_pattern(i)+7)&255) in
  buf_byte(p,i)==want ? 1 : 0;

/// Source unchanged and destination snapshot correct for disjoint caller ranges,
/// distinct nonzero offsets and different effective absolute-address order.
effect(mmap) fn mv_disjoint(p:int,q:int)->bool =
  let a=buf_set_u64(p-8,0,111111) in let b=buf_set_u64(p,512,222222) in
  let c=buf_set_u64(q-8,0,333333) in let d=buf_set_u64(q,512,444444) in
  let z=iterate(mv_init,512,p+(a&0)+(b&0)+(c&0)+(d&0)) in
  let w=iterate(mv_init_other,512,q) in
  let ret=bslice_move_n(w+3,5,z+7,1,257) in
  ret==q+3 && iterate(mv_check_other,512,1,q,8|(8<<16)|(257<<32))==1 &&
  iterate(mv_check,512,1,p,0)==1 &&
  buf_u64(p-8,0)==111111 && buf_u64(p,512)==222222 &&
  buf_u64(q-8,0)==333333 && buf_u64(q,512)==444444;

/// Nonpositive counts preserve valid caller bytes and return original base.
effect(mmap) fn mv_nonpositive(p:int)->bool =
  let a=iterate(mv_init,32,p) in
  bslice_move_n(a+3,2,p+5,1,0)==p+3 &&
  bslice_move_n(p+3,2,p+5,1,-1)==p+3 &&
  bslice_move_n(p+3,2,p+5,1,-9223372036854775807-1)==p+3 &&
  iterate(mv_check,32,1,p,0)==1;

/// Deterministic independent memmove snapshot oracle over valid caller buffers only.
effect(mmap,exit) fn main()->int =
  let base=sys_mmap_rw(8192) in base<=0 ? sys_exit(9) :
  let p=base+16 in let q=base+4096 in
  iterate(mv_case,17408,1,p)!=1 ? sys_exit(1) :
  mv_dense(p)==false ? sys_exit(2) :
  mv_disjoint(p,q)==false || mv_disjoint(q,p)==false ? sys_exit(3) :
  mv_nonpositive(p)==false ? sys_exit(4) : sys_exit(0);
