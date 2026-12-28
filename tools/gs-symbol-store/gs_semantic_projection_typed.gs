import "src/selfhost/source-inventory-resolver.gs"
// Bind canonical S2 typed records to the exact admitted S1 inventory input.
/// Retain every actual input inventory word in the evidence trailer.
fn spt_copy(s:ints,i:int,base:int,g:ints)->ints=ints_set(s,base+i,ints_get(g,i,-1));
/// Bounded read-only wrapper around the existing native typed resolver.
fn gs_semantic_projection_typed(s:ints,g:ints,owner:int,a:int,b:int,c:int,d:int,e:int,f:int,h:int)->ints=
  ints_len(s)!=1048576||ints_len(g)<34||ints_len(g)>8192||owner!=32||a!=0||b!=0||c!=0||d!=0||e!=0||f!=0||h!=0?ints_set(s,0,-301):
  // The appended binding envelope is not the canonical GSIP typed frame.
  let t=ints_set(gs_source_inventory_typed(s,g,owner,a,b,c,d,e,f,h),2047,0) in
  let n=ints_get(t,1,-1),p=2048+n,gn=ints_len(g) in
  ints_get(t,0,-1)!=1?t:
  n<1||n>12000?ints_set(t,0,-301):
  let u=dc_s4(t,p,827608916,1,n,gn) in
  let r=iterate(spt_copy,gn,u,p+4,g) in
  ints_set(ints_set(r,1,n+4+gn),3,0);
