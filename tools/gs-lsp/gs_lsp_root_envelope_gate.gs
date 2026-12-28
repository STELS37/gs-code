import "tools/gs-lsp/lsp_root_correlation.gs"

// Pure region gate: first owner802500 words, second immutable packed corpus.
// Every row header22 words, exact decoded ID/method bytes and raw body follow.
// Canonical JSON grammar and typed projection share one verified first owner.
// No filesystem/stdio effects in this region entrypoint.

/// Read bounded gate metadata above classifier and ledger owners.
fn lrg_get(w:ints,i:int)->int = ints_get(w,785000+i,0);
/// Write gate metadata in the same first region owner.
fn lrg_put(w:ints,i:int,v:int)->ints = ints_set(w,785000+i,v);
/// Record exact failed row/reason without publishing a passing scalar.
fn lrg_fail(w:ints,row:int,kind:int)->ints = lrg_put(w,1,1000+row*10+kind);
/// Snapshot authoritative ledger header and all fixed rows before transition.
fn lrg_snapshot_step(w:ints,i:int)->ints = ints_set(w,785200+i,ints_get(w,768000+i,0));
/// Check exact no-op ledger bytes except the explicitly mutable outcome slots.
fn lrg_noop_step(ok:int,i:int,w:ints)->int =
  ok!=0 && ((i>=4 && i<=6) || ints_get(w,768000+i,0)==ints_get(w,785200+i,0)) ? 1 : 0;
/// Identify every correlation outcome that must not change authoritative rows.
fn lrg_noop(rc:int)->int =
  rc==2 || rc==3 || rc==5 || rc==6 || (rc>=10 && rc<=17) ? 1 : 0;
/// Validate one exact typed projection metadata field.
fn lrg_projection_step(ok:int,i:int,w:ints,b:ints,p:int)->int =
  ok!=0 && lre_get(w,i)==ints_get(b,p+3+i,-999) ? 1 : 0;
/// Compare one exact decoded identifier/method byte with independent corpus.
fn lrg_bytes_step(ok:int,i:int,w:ints,b:ints,off:int,p:int)->int =
  ok!=0 && ints_get(w,off+i,-1)==ints_get(b,p+i,-2) ? 1 : 0;
/// Check precise typed classification and decoded ID/method projection.
fn lrg_projection(w:ints,b:ints,p:int)->int =
  let k=ints_get(b,p+6,-1),n=k==2 ? ints_get(b,p+7,-1) : 0,m=ints_get(b,p+8,-1) in
  iterate(lrg_projection_step,13,1,w,b,p)!=1 ? 0 :
  iterate(lrg_bytes_step,n,1,w,b,700128,p+22)!=1 ? 0 :
  iterate(lrg_bytes_step,m,1,w,b,701152,p+22+n)!=1 ? 0 : 1;
/// Validate exact ledger state, last correlation result and no-op invariants.
fn lrg_ledger(w:ints,b:ints,p:int)->int =
  let rc=ints_get(b,p+16,-999),row=ints_get(b,p+19,-999),state=ints_get(b,p+20,-999) in
  lrc_get(w,4)!=rc || lrc_get(w,2)!=ints_get(b,p+17,-999) ||
  lrc_get(w,5)!=ints_get(b,p+18,-999) || lrc_get(w,6)!=row ? 0 :
  row<0 ? (state!=0 ? 0 : lrg_noop(rc)==0 ? 1 : iterate(lrg_noop_step,16672,1,w)) :
  lrc_row_get(w,row,0)!=state ? 0 :
  lrg_noop(rc)==0 ? 1 : iterate(lrg_noop_step,16672,1,w);
/// Verify a processed row without consuming additional corpus words.
fn lrg_verify(w:ints,b:ints,p:int,row:int,next:int,op:int)->ints =
  op==0 && lrg_projection(w,b,p)!=1 ? lrg_fail(w,row,3) :
  lrg_ledger(w,b,p)!=1 ? lrg_fail(w,row,4) :
  lrg_put(w,0,next);
/// Apply one complete typed envelope or explicit local session initialization.
fn lrg_transition(w:ints,b:ints,p:int,row:int,body:int,n:int,next:int,op:int,session:int)->ints =
  let q=iterate(lrg_snapshot_step,16672,w) in
  let a=op==1 ? lrc_init(q,session) : lrc_apply(lre_classify_slice(q,b,body,n),session) in
  lrg_verify(a,b,p,row,next,op);
/// Consume one exact ordered packed fixture row.
fn lrg_step(w:ints,i:int,b:ints)->ints =
  lrg_get(w,1)!=0 ? w :
  let p=lrg_get(w,0) in p<1 || p+22>ints_len(b) || ints_get(b,p,-1)!=i ? lrg_fail(w,i,1) :
  let op=ints_get(b,p+1,-1),session=ints_get(b,p+2,-1),k=ints_get(b,p+6,-1) in
  let n=k==2 ? ints_get(b,p+7,-1) : 0,m=ints_get(b,p+8,-1),size=ints_get(b,p+21,-1) in
  n<0 || n>1024 || m<0 || m>128 || size<0 || size>65536 ||
  (op!=0 && op!=1) || (op==1 && (n!=0 || m!=0 || size!=0)) ||
  p+22+n+m+size>ints_len(b) ? lrg_fail(w,i,2) :
  let body=p+22+n+m,next=body+size in lrg_transition(w,b,p,i,body,size,next,op,session);
/// Prove body and offset capacity plus non-byte word rejection before the corpus.
fn lrg_bounds(w:ints,b:ints)->ints =
  let a=lre_classify_slice(w,b,0,65537) in
  lre_get(a,0)!= -3 || lre_get(a,1)!=0 || lre_get(a,3)!=0 ? lrg_put(a,1,995) :
  let q=lre_classify_slice(a,b,ints_len(b),1) in
  lre_get(q,0)!= -3 || lre_get(q,1)!=0 || lre_get(q,3)!=0 ? lrg_put(q,1,995) :
  let z=lre_classify_slice(q,b,20,1) in
  lre_get(z,0)!= -1 || lre_get(z,1)!=0 || lre_get(z,3)!=0 ? lrg_put(z,1,995) : z;
/// Publish a single gate receipt word in the original first region owner.
fn lrg_finish(w:ints,n:int)->ints =
  let rc=lrg_get(w,1)!=0 ? lrg_get(w,1) : lrg_get(w,0)!=n ? 997 : 1323456789 in
  lrg_put(w,2,rc);
/// Native pure region entry verifies the complete independent root/correlation corpus.
fn main(w:ints,b:ints)->ints =
  ints_len(w)<802500 || ints_len(b)<1 || ints_get(b,0,0)!=93 ? lrg_put(w,2,996) :
  let n=ints_len(b),q=lrg_put(lrg_put(lrg_put(w,0,1),1,0),2,0) in
  let q2=lrg_bounds(q,b) in let result=iterate(lrg_step,93,q2,b) in lrg_finish(result,n);
