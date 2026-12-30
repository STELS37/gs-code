/// Physical order page: prev[128], next[128], descriptor count,
/// followed by up to 128 tuples (start, length, before, after).
/// Each tuple is one maximal ascending run in logical order, stored
/// by physical start. Zero links denote the global chain endpoints.
fn primary_order_live(s:ints,i:int,base:int,head:int)->bool
  = ints_get(s,i,0)!=0 || ints_get(s,128+i,0)!=0 || u32_add(base,i)==head;
/// Pack one element into primary-order table state.
fn primary_order_pack_step(s:ints,i:int,base:int,head:int)->ints
  = !primary_order_live(s,i,base,head)?s:
    let count=ints_get(s,256,0) in
    let prev=ints_get(s,i,0) in let next=ints_get(s,128+i,0) in
    let adjacent=i>0 && count>0 && primary_order_live(s,i-1,base,head) &&
      prev==u32_add(base,i-1) && ints_get(s,127+i,0)==u32_add(base,i) in
    adjacent?
      let at=257+4*(count-1) in
      ints_set(ints_set(s,at+1,ints_get(s,at+1,0)+1),at+3,next):
    count>=128?s:
      let at=257+4*count in
      ints_set(ints_set(ints_set(ints_set(ints_set(s,at,i),at+1,1),at+2,prev),at+3,next),256,count+1);
/// Pack primary-order sequence starting at base with head index.
fn primary_order_pack(s:ints,base:int,head:int)->ints
  = iterate(primary_order_pack_step,128,ints_set(s,256,0),base,head);
/// Unpack one primary-order slot into output region.
fn primary_order_unpack_slot(s:ints,i:int,base:int,r:int)->ints
  = let desc=257+4*r in
    let start=ints_get(s,desc,128) in let n=ints_get(s,desc+1,0) in
    let before=ints_get(s,desc+2,0) in let after=ints_get(s,desc+3,0) in
    let at=start+i in
    let prev=i==0?before:u32_add(base,at-1) in
    let next=i==n-1?after:u32_add(base,at+1) in
    ints_set(ints_set(s,at,prev),128+at,next);
/// Unpack one contiguous run of primary-order entries.
fn primary_order_unpack_run(s:ints,r:int,base:int)->ints
  = let at=257+4*r in
    let start=ints_get(s,at,128) in let n=ints_get(s,at+1,0) in
    let before=ints_get(s,at+2,0) in let after=ints_get(s,at+3,0) in
    start<0 || n<1 || start+n>128?s:
      iterate(primary_order_unpack_slot,n,s,base,r);
/// Unpack n primary-order entries from base offset.
fn primary_order_unpack(s:ints,base:int,n:int)->ints
  = iterate(primary_order_unpack_run,n,iterate(arena_zero,256,s),base);
