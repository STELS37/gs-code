import "tools/gs-lsp/lsp_utf16_snapshot.gs"
import "tools/gs-native-authoring/authoring_doc_contract.gs"
import "std/sha256_fast_stream.gs"

// Nonmutating authoring preview over an exact caller-owned snapshot.
// Context 8192 bytes: src,n,uri,uri_len,version,map,author_ctx,normalized,scratch,
// status,edit_count,diagnostic_count,identity_ready, error_reason; digest at +128;
// 64 rows at +256 (64-byte stride: start/end UTF16 coords, source reason,
// replacement pointer, replacement byte count, reserved).
// Output remains a preview. No semantic equivalence/compile assertion or apply.

/// Read a context value by fixed slot number.
fn lsa_get(c:int,slot:int)->int = buf_u64(c,slot*8);
/// Store a fixed context slot and return context pointer for sequencing.
fn lsa_put(c:int,slot:int,v:int)->int = c+(buf_set_u64(c,slot*8,v)&0);
/// Clear all publishable edits and diagnostics on any failure.
fn lsa_fail(c:int,status:int,reason:int)->int =
  lsa_put(lsa_put(lsa_put(lsa_put(c,9,status),10,0),11,0),13,reason);
/// Compare raw bytes exactly; no URI normalization or hash prefix matching.
fn lsa_equal_step(ok:int,i:int,a:int,b:int)->int = ok!=0 && buf_byte(a,i)==buf_byte(b,i) ? 1 : 0;
/// Return one for exact same-length byte identity.
fn lsa_equal(a:int,b:int,n:int)->int = n>=0 && iterate(lsa_equal_step,n,1,a,b)==1 ? 1 : 0;
/// Establish exact raw snapshot identity before creating any code action.
effect(mmap) fn lsa_identity(c:int)->int =
  let z=lsa_put(lsa_put(lsa_put(lsa_put(c,12,0),10,0),11,0),13,0) in
  let src=lsa_get(z,0),n=lsa_get(z,1),uri=lsa_get(z,2),u=lsa_get(z,3),v=lsa_get(z,4),s=lsa_get(z,8) in
  src<=0 || n<0 || n>65536 || uri<=0 || u<=0 || u>1024 || v<0-2147483648 || v>2147483647 || s<=0 ? lsa_fail(z,201,1) :
  lsm_validate_utf8(uri,u,s)!=1 ? lsa_fail(z,201,2) :
  s256f_digest_buf(src,n,z+128)!=0 ? lsa_fail(z,201,3) : lsa_put(lsa_put(z,12,1),9,0);
/// Compare offered ticket against the exact current URI, revision and full digest.
fn lsa_ticket_matches(c:int,uri:int,u:int,v:int,digest:int)->int =
  lsa_get(c,12)!=1 || uri<=0 || digest<=0 || u!=lsa_get(c,3) || v!=lsa_get(c,4) ? 0 :
  lsa_equal(uri,lsa_get(c,2),u)!=1 ? 0 : lsa_equal(digest,c+128,32);
/// Project one shared authoring edit; validate both byte ranges and replacement text.
effect(mmap) fn lsa_project_step(ok:int,i:int,c:int)->int =
  ok==0 ? 0 :
  let a=lsa_get(c,6),r=a+512+i*48,out=c+256+i*64 in
  let lo=buf_u64(r,0),hi=buf_u64(r,8),ol=buf_u64(r,16),size=buf_u64(r,24) in
  let n=lsa_get(c,1),prev=i>0 ? buf_u64(r-48,8) : 0 in
  lo<prev || hi<=lo || hi>n || ol<0 || size<0 || ol+size>df_get(a,5) || size>16384 ? 0 :
  lsm_range(lsa_get(c,5),n,lo,hi,out)!=1 ? 0 :
  let repl=lsa_get(c,7)+ol in
  lsm_validate_utf8(repl,size,lsa_get(c,8))!=1 ? 0 :
  let w=buf_set_u64(out,32,0)+buf_set_u64(out,40,repl)+buf_set_u64(out,48,size) in 1+(w&0);
/// Project a manual diagnostic, never retaining a partial edit list.
fn lsa_manual(c:int,a:int,error:int)->int =
  let z=lsa_fail(c,ac_doc_diag_exit(error),0) in
  lsm_range(lsa_get(z,5),lsa_get(z,1),df_get(a,20),df_get(a,21),z+256)!=1 ? lsa_fail(z,20,5) :
  let w=buf_set_u64(z+256,32,error) in lsa_put(z+(w&0),11,1);
/// Execute authoring scan from a validated immutable snapshot identity.
effect(mmap) fn lsa_prepare(c:int)->int =
  lsa_get(c,12)!=1 ? lsa_fail(c,201,1) :
  let src=lsa_get(c,0),n=lsa_get(c,1),map=lsa_get(c,5),a=lsa_get(c,6),out=lsa_get(c,7),s=lsa_get(c,8) in
  map<=0 || a<=0 || out<=0 ? lsa_fail(c,201,1) :
  lsm_build(map,src,n,s)!=1 ? lsa_fail(c,20,4) :
  let q=ac_doc_scan(a,src,n,out,1) in let e=df_get(q,15),count=df_get(q,13) in
  e!=0 ? lsa_manual(c,q,e) :
  count<0 || count>64 || df_get(q,23)>16384 || df_get(q,5)>n ? lsa_fail(c,20,5) :
  count==0 ? lsa_fail(c,0,0) :
  iterate(lsa_project_step,count,1,c)!=1 ? lsa_fail(c,20,5) :
  lsa_put(lsa_put(lsa_put(lsa_put(c,9,17),10,count),11,count),13,0);
