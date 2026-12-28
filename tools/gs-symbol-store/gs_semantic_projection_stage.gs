import "src/selfhost/source-inventory-builder.gs"
// Narrow read-only metadata projection over the canonical native Stage1
// compiler. Retain the original 61423 inventory byte-for-byte, append exact
// compiler token/decl metadata; do not implement an independent lexer.
// Stage input is the existing native compiler region ABI (source as u32 bytes).
/// Copy one canonical compiler token's kind and exact original source span.
fn spm_token(s:ints,i:int,base:int,src:ints)->ints=
  let p=base+4*i, k=ib_tk(s,i,0), a=ib_tk(s,i,1), n=ib_tk(s,i,2) in
  ib_s4(s,p,k,a,n,k==1?ib_eff_bit(src,a,n):0);
/// Copy exact compiler parameter type and original identifier span.
fn spm_param(s:ints,i:int,fi:int,base:int)->ints=
  let p=base+3*i in
  ib_s3(s,p,ints_get(s,ib_pf_at(s,fi,i,0),-1),ints_get(s,ib_pf_at(s,fi,i,1),-1),ints_get(s,ib_pf_at(s,fi,i,2),-1));
/// Copy the exact byte units admitted to the compiler, binding metadata to source.
fn spm_source(s:ints,i:int,base:int,src:ints)->ints=
  ints_set(s,base+i,ints_get(src,i,-1));
/// Copy actual declaration metadata and inferred effect state, not text guesses.
fn spm_decl(s:ints,i:int,base:int)->ints=
  let f=ib_fb(s,i), p=base+32*i, ar=ints_get(s,f+2,-1) in
  ar<0||ar>6?ints_set(s,0,-301):
  let a=ib_s4(s,p,ints_get(s,f,-1),ints_get(s,f+1,-1),ar,ints_get(s,f+3,-1)) in
  let b=ib_s4(a,p+4,ints_get(s,f+4,-1),ints_get(s,f+5,-1),ints_get(s,f+7,-1),ints_get(s,ib_fe(s,i),-1)) in
  iterate(spm_param,ar,b,i,p+8);
/// Export exact native compiler inventory and metadata for a bounded source module.
fn gs_semantic_projection_stage(s:ints,src:ints,n:int,ordinal:int)->ints=
  n<1||n>4096||ints_len(s)!=1048576||n!=ints_len(src)?ints_set(s,0,-301):
  // Extended metadata is not the canonical GSIP inventory frame.
  let b=ints_set(gs_source_inventory_build(s,src,n,ordinal),2047,0) in
  let used=ints_get(b,1,-1),fc=ints_get(b,5,-1),tc=ints_get(b,2,-1),p=2048+used in
  ints_get(b,0,-1)!=1?b:
  used<8||used>8192||fc<1||fc>8||tc<1||tc>512||ordinal<0||ordinal>=fc?ints_set(b,0,-301):
  let z=ib_s4(ib_s4(b,p,827608912,1,n,ordinal),p+4,used,fc,tc,0) in
  let d=iterate(spm_decl,fc,z,p+8) in
  let q=iterate(spm_token,tc,d,p+8+32*fc,src) in
  let r=iterate(spm_source,n,q,p+8+32*fc+4*tc,src) in
  ints_get(r,0,-1)!=1?r:ints_set(r,1,used+8+32*fc+4*tc+n);
