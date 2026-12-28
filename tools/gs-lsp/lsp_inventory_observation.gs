import "tools/gs-lsp/lsp_compile_diagnostic_manifest.gs"

// OPEN compiler inventory trust boundary. Test-only private native driver
// observation format (META/MODULE/MAP/BUNDLE) records path table and exact
// merged bytes, NOT actual source graph edges or per-member consumed raw
// SHA256, and NOT actual compiler invocation binding. This API can compare
// only exact local path sets. It never returns actual inventory equality,
// even if all paths/root agree. Raw S1/S2/GSEP alone is unsupported.
// Externally supplied text is not authenticated. No filesystem reads/writes,
// compiler execution, editor/server operations, or publication authority.
//
// Result256: status, actual_equal(always0), observed member count, root match,
// scope(1 local test observation), paths match, missing proof mask(7: edges,
// consumed raw hashes, invocation binding). observation/bundle SHA+128/+160.
// 18 local observed path/root match only; 19 stale declared snapshot;
// 20 invalid/unsupported; 21 local observed mismatch; 22 no observation.
// Status17 reserved for future actual authorized producer; NEVER emitted.
// Work660000 bytes, distinct caller-owned buffers; fixed ≤4 members,
// ≤16384 mapped rows, ≤262144 bytes merged, ≤524288-byte text fixture.

/// Return required distinct caller-owned work arena bytes.
fn lio_work_bytes()->int = 660000;
/// Return exact bounded local comparison receipt bytes.
fn lio_out_bytes()->int = 256;
/// Find first delimiter within checked half-open bounds.
fn lio_find_step(pos:int,i:int,b:int,hi:int,d:int)->int = pos<hi && buf_byte(b,pos)!=d ? pos+1 : pos;
/// Find delimiter or end, never read after the supplied buffer.
fn lio_find(b:int,lo:int,hi:int,d:int)->int = lo<0 || lo>hi ? hi : iterate(lio_find_step,hi-lo,lo,b,hi,d);
/// Capture exact field spans for one row and known field count.
fn lio_field_step(pos:int,i:int,b:int,hi:int,f:int,c:int)->int =
  pos<0 ? -1 : let e=lio_find(b,pos,hi,9) in
  (i<c-1 && e>=hi) || (i==c-1 && e!=hi) || e==pos ? -1 :
  e+1+((buf_set_u64(f,i*16,pos)+buf_set_u64(f,i*16+8,e))&0);
/// Parse bounded nonnegative canonical decimal; reject leading zero and overflow.
fn lio_num_step(v:int,i:int,b:int)->int =
  v<0 || v>524288 ? -1 : let c=buf_byte(b,i) in c<48 || c>57 ? -1 : v*10+c-48;
/// Decode one strict bounded numeric field, not an arbitrary native value.
fn lio_num(b:int,f:int,i:int)->int =
  let lo=ldp_get(f,i*2),hi=ldp_get(f,i*2+1) in
  hi<=lo || hi-lo>6 || (hi-lo>1 && buf_byte(b,lo)==48) ? -1 :
  let v=iterate(lio_num_step,hi-lo,0,b+lo) in v>524288 ? -1 : v;
/// Validate exact known ASCII tag using length-limited bytes.
fn lio_tag_step(ok:int,i:int,b:int,word:int)->int =
  ok!=0 && buf_byte(b,i)==((word>>(i*8))&255) ? 1 : 0;
/// Compare one tag field to the exact expected literal.
fn lio_tag(b:int,f:int,len:int,word:int)->int =
  ldp_get(f,1)-ldp_get(f,0)!=len ? 0 : iterate(lio_tag_step,len,1,b+ldp_get(f,0),word);
/// Require normalized absolute path segments; no implicit alias conversion.
fn lio_path_step(ok:int,i:int,p:int,n:int)->int =
  ok==0 ? 0 : let c=buf_byte(p,i),prev=i==0 ? 0 : buf_byte(p,i-1) in
  (c==47 && i>0 && prev==47) ||
  (c==46 && i>0 && prev==47 && (i+1==n || buf_byte(p,i+1)==47 ||
    (buf_byte(p,i+1)==46 && (i+2==n || buf_byte(p,i+2)==47)))) ? 0 : 1;
/// Validate bounded normalized absolute UTF8 path; no filesystem authority claimed.
effect(mmap) fn lio_path(p:int,n:int,w:int)->int =
  n<=1 || n>511 || buf_byte(p,0)!=47 || buf_byte(p,n-1)==47 ||
  iterate(lio_path_step,n,1,p,n)!=1 ? 0 : ldp_text_valid(p,n,w+524320);
/// Locate one transient parsed observation member without storing raw pointers.
fn lio_member(t:int,i:int)->int = t+512+i*640;
/// Reject duplicate physical path strings in bounded registration table.
fn lio_dup_step(v:int,i:int,t:int,p:int,n:int)->int =
  v!=0 ? v : let r=lio_member(t,i) in ldp_get(r,0)==n && lsc_equal(r+64,p,n)==1 ? 1 : 0;
/// Verify one exact emitted module row, consecutive registration IDs only.
effect(mmap) fn lio_module_step(pos:int,i:int,b:int,n:int,t:int,w:int)->int =
  pos<0 || pos>=n ? -1 : let hi=lio_find(b,pos,n,10),f=w+644096 in
  hi>=n || iterate(lio_field_step,4,pos,b,hi,f,4)!=hi+1 || lio_tag(b,f,6,76194150371149)!=1 ||
    lio_num(b,f,1)!=i || lio_num(b,f,3)!=1 ? -1 :
  let lo=ldp_get(f,4),len=ldp_get(f,5)-lo,r=lio_member(t,i) in
  lio_path(b+lo,len,w)!=1 || iterate(lio_dup_step,i,0,t,b+lo,len)!=0 ? -1 :
  hi+1+((buf_set_u64(r,0,len)+buf_copy(r+64,b+lo,len))&0);
/// Validate one private source map interval and its bounded authored module.
fn lio_map_step(pos:int,i:int,b:int,n:int,t:int,w:int)->int =
  pos<0 || pos>=n ? -1 : let hi=lio_find(b,pos,n,10),f=w+644096 in
  hi>=n || iterate(lio_field_step,6,pos,b,hi,f,6)!=hi+1 || lio_tag(b,f,3,5259597)!=1 ? -1 :
  let s=lio_num(b,f,1),len=lio_num(b,f,2),idx=lio_num(b,f,3),line=lio_num(b,f,4),col=lio_num(b,f,5) in
  s<ldp_get(t,8) || len<=0 || s+len>ldp_get(t,5) || idx<0 || idx>=ldp_get(t,1) ||
    line<=0 || line>65535 || col<=0 ||
    (idx==ldp_get(t,2) && s<ldp_get(t,4)) ||
    (idx!=ldp_get(t,2) && s+len>ldp_get(t,4)) ? -1 :
  hi+1+(buf_set_u64(t,64,s+len)&0);
/// Parse only the explicit test-only observation format, rejecting S1/S2/raw alternate schemas.
effect(mmap) fn lio_parse(b:int,n:int,t:int,w:int)->int =
  b<=0 || n<=0 || n>524288 ? 0 :
  let z=iterate(ldp_zero_step,512,0,t),hi=lio_find(b,0,n,10),f=w+644096 in
  hi>=n || iterate(lio_field_step,7,0,b,hi,f+(z&0),7)!=hi+1 || lio_tag(b,f,4,1096041805)!=1 ? 0 :
  let count=lio_num(b,f,1),root=lio_num(b,f,2),initial=lio_num(b,f,3),floor=lio_num(b,f,4),
    extent=lio_num(b,f,5),maps=lio_num(b,f,6) in
  count<=0 || count>4 || root<0 || root>=count || initial<=0 || initial>count || root>=initial ||
    floor<0 || floor>=extent || extent>262144 || maps<0 || maps>16384 ? 0 :
  let h=buf_set_u64(t,0,1)+buf_set_u64(t,8,count)+buf_set_u64(t,16,root)+buf_set_u64(t,24,initial)+
    buf_set_u64(t,32,floor)+buf_set_u64(t,40,extent)+buf_set_u64(t,48,maps) in
  let p=iterate(lio_module_step,count,hi+1,b,n,t+(h&0),w) in
  p<0 ? 0 : let q=iterate(lio_map_step,maps,p,b,n,t,w) in
  q<0 || q+7>n || n-q-7!=extent || iterate(lio_tag_step,6,1,b+q,76193865815362)!=1 ||
    buf_byte(b,q+6)!=10 ? 0 :
  let z=buf_set_u64(t,72,q+7),arena=s256f_arena_init(w+648000) in
  s256f_digest_buf_arena(arena+(z&0),b,n,t+128)!=0 || s256f_digest_buf_arena(arena,b+q+7,extent,t+160)!=0 ? 0 : 1;
/// Verify all declared paths are already normalized absolute identities.
effect(mmap) fn lio_declared_step(ok:int,i:int,m:int,w:int)->int =
  ok!=1 ? 0 : let r=ldm_ticket(m,i) in lio_path(r+1280,ldp_get(r,7),w);
/// Match observed path exactly to one declared manifest member.
fn lio_match_step(v:int,i:int,m:int,r:int)->int =
  v!=0 ? v : let t=ldm_ticket(m,i),n=ldp_get(r,0) in
  ldp_get(t,7)==n && lsc_equal(t+1280,r+64,n)==1 ? 1 : 0;
/// Require each observed member path occurs in the exact declared path set.
fn lio_set_step(ok:int,i:int,t:int,m:int)->int =
  ok!=1 ? 0 : iterate(lio_match_step,ldp_get(m,1),0,m,lio_member(t,i));
/// Set explicit result status while leaving actual equality false.
fn lio_status(out:int,status:int)->int = status+(buf_set_u64(out,0,status)&0);
/// Compare only test-observed path/root set; unavailable actual proof always remains false.
effect(mmap) fn lio_compare(bar:int,cache:int,m:int,b:int,n:int,w:int,out:int)->int =
  out<=0 || w<=0 ? 201 : let z=iterate(ldp_zero_step,32,0,out) in
  ldm_shape(m,w)!=1 || iterate(lio_declared_step,ldp_get(m,1),1,m,w)!=1 ? lio_status(out+(z&0),20) :
  ldm_current(bar,cache,m,w)!=1 ? lio_status(out,19) :
  b==0 && n==0 ? lio_status(out,22) :
  let t=w+640000 in lio_parse(b,n,t,w)!=1 ? lio_status(out,20) :
  let root=ldm_ticket(m,ldp_get(m,2)),r=lio_member(t,ldp_get(t,2)),count=ldp_get(t,1) in
  let rootmatch=ldp_get(root,7)==ldp_get(r,0) && lsc_equal(root+1280,r+64,ldp_get(r,0))==1 in
  let setmatch=count==ldp_get(m,1) && iterate(lio_set_step,count,1,t,m)==1 in
  let h=buf_set_u64(out,16,count)+buf_set_u64(out,24,rootmatch ? 1 : 0)+buf_set_u64(out,32,1)+
    buf_set_u64(out,40,setmatch ? 1 : 0)+buf_set_u64(out,48,7)+buf_copy(out+128,t+128,32)+buf_copy(out+160,t+160,32) in
  lio_status(out+(h&0),rootmatch && setmatch ? 18 : 21);
